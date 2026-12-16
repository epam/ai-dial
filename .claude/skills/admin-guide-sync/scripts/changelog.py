#!/usr/bin/env python3
"""Read locally available component tag annotations for an explicit release.

Offline and read-only. Local tags are discovery leads, not proof that every
intermediate release is present or was shipped in the selected DIAL assembly.
"""

import argparse
import json
import sys
from pathlib import Path

from detect import REPO_PATTERN, TAG_PATTERN, git, parse_baselines
from resolve_version import MANIFEST, REPO_ROOT, discover_versions, load_manifest, version_tuple


def annotation(repo_dir, tag):
    """Read an annotated tag's message without fetching or treating commits as notes."""
    status, kind, err = git(repo_dir, "cat-file", "-t", f"refs/tags/{tag}")
    if status:
        return {"status": "unavailable", "error": err.strip() or "Tag object unavailable"}
    if kind.strip() != "tag":
        return {"status": "not_annotated", "message": ""}
    status, out, err = git(repo_dir, "tag", "--list", "--format=%(contents)", "--", tag)
    if status:
        return {"status": "unavailable", "error": err.strip() or "Cannot read annotation"}
    return {"status": "available" if out.strip() else "empty", "message": out.strip()}


def read_changelogs(manifest, release, repo_root, baselines=None, selected=None, releases_dir=None):
    baselines = baselines or {}
    repos = manifest.get("repos")
    if not isinstance(repos, list):
        raise ValueError("Manifest must contain a repos list")
    keys = [repo.get("key") for repo in repos if isinstance(repo, dict)]
    if (len(keys) != len(repos) or any(not isinstance(key, str) or not REPO_PATTERN.fullmatch(key)
                                        for key in keys) or len(set(keys)) != len(keys)):
        raise ValueError("Repository keys must be safe, present, and unique")
    if selected is not None and selected not in keys:
        raise ValueError(f"Unknown repository: {selected}")
    if any(key not in keys for key in baselines):
        raise ValueError("Baseline override names an unknown repository")
    releases_dir = Path(releases_dir or (REPO_ROOT / manifest.get("dial_releases_path", "docs/releases")))
    versions = discover_versions(releases_dir, release)
    result = {"release": release, "repositories": {},
              "untracked_components": {key: value for key, value in versions.items() if key not in keys},
              "complete": False,
              "limitations": [
                  "Only locally available tags are listed; missing intermediate tags remain unresolved.",
                  "Tag annotations are discovery leads; verify shipping, source behavior, and the full interval.",
                  "Local tags and release documents require upstream verification.",
              ]}
    for repo in repos:
        key = repo["key"]
        if selected is not None and key != selected:
            continue
        target = versions.get(key)
        baseline = baselines.get(key, repo.get("baseline"))
        entry = {"target": target, "baseline": baseline, "status": "unresolved", "tags": []}
        result["repositories"][key] = entry
        if target is None:
            entry["reason"] = "Component not listed in the upgrade guide; shipping is unknown."
            continue
        if not isinstance(target, str) or not TAG_PATTERN.fullmatch(target) or version_tuple(target) is None:
            entry["reason"] = "Target version is not a supported local tag."
            continue
        repo_dir = Path(repo_root) / key
        if not repo_dir.is_dir() or not (repo_dir / ".git").exists():
            entry["reason"] = f"Local repository unavailable: {repo_dir}"
            continue
        status, out, err = git(repo_dir, "tag", "--list")
        if status:
            entry["reason"] = f"Local tag listing failed: {err.strip() or 'unknown error'}"
            continue
        local_tags = {line.strip() for line in out.splitlines() if version_tuple(line.strip()) is not None}
        if target not in local_tags:
            entry["reason"] = f"Target tag not available locally: {target}"
            continue
        baseline_key = version_tuple(baseline) if isinstance(baseline, str) else None
        target_key = version_tuple(target)
        baseline_valid = bool(baseline_key and
                              (key in baselines or repo.get("baseline_status") == "verified"))
        if baseline_valid and baseline_key > target_key:
            entry["reason"] = "Baseline is newer than the target."
            continue
        if baseline_valid and baseline not in local_tags:
            entry["reason"] = f"Baseline tag not available locally: {baseline}"
            continue
        if baseline_valid:
            candidates = {tag for tag in local_tags if baseline_key < version_tuple(tag) <= target_key}
            if baseline == target:
                candidates.add(target)
            entry["baseline_source"] = ("caller-supplied; independent verification required"
                                        if key in baselines else "manifest marked verified")
        else:
            candidates = {target}
            entry["reason"] = "Coverage baseline is unknown or unverified; only target context is available."
        major, minor, patch = target_key[:3]
        initial = f"{major}.{minor}.0"
        if patch > 0:
            if initial in local_tags:
                candidates.add(initial)
            else:
                entry["patch_context"] = f"Initial release {initial} is not available locally."
        for tag in sorted(candidates, key=version_tuple):
            note = annotation(repo_dir, tag)
            note["tag"] = tag
            note["role"] = ("patch-series context" if tag == initial and patch > 0
                            and (not baseline_valid or version_tuple(tag) <= baseline_key)
                            else "candidate")
            entry["tags"].append(note)
        entry["status"] = "partial_local_notes"
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", required=True, help="Explicit DIAL release")
    parser.add_argument("--manifest", default=str(MANIFEST))
    parser.add_argument("--repo-root", default=str(REPO_ROOT.parent))
    parser.add_argument("--repo", help="Restrict output to one tracked repository")
    parser.add_argument("--baseline", action="append", default=[], metavar="REPO=TAG")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        manifest = load_manifest(args.manifest)
        baselines = parse_baselines(args.baseline, {repo["key"] for repo in manifest["repos"]})
        result = read_changelogs(manifest, args.release, args.repo_root, baselines, args.repo)
        if args.json:
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            for key, entry in result["repositories"].items():
                print(f"\n{key}: {entry['status']}")
                if entry.get("reason"):
                    print(f"  {entry['reason']}")
                if entry.get("patch_context"):
                    print(f"  {entry['patch_context']}")
                for tag in entry["tags"]:
                    print(f"  {tag['tag']} ({tag['role']}): {tag['status']}")
                    if tag.get("message"):
                        print(tag["message"])
                    if tag.get("error"):
                        print(f"  {tag['error']}")
            for limitation in result["limitations"]:
                print(f"Limit: {limitation}")
        # The local-only tool cannot prove complete tag history or actual shipping.
        return 1
    except (ValueError, RuntimeError, KeyError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
