#!/usr/bin/env python3
"""Map local release-to-release source changes to Admin guide pages.

Offline and read-only: existing local repositories and tags are required. No
repository is initialized or fetched. Results are leads, not a completed review.
"""

import argparse
import fnmatch
import json
import re
import subprocess
import sys
from collections import Counter
from pathlib import Path

from resolve_version import MANIFEST, REPO_ROOT, discover_versions, load_manifest, version_tuple

TAG_PATTERN = re.compile(r"v?\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.-]+)?")
REPO_PATTERN = re.compile(r"[A-Za-z0-9][A-Za-z0-9._-]*")


def git(repo, *args):
    """Run only local Git reads, disabling lazy fetch from promisor remotes."""
    if not args or args[0] not in {"rev-parse", "diff", "tag", "cat-file", "merge-base"}:
        return 2, "", "Git operation is not permitted by this offline tool"
    try:
        result = subprocess.run(["git", "--no-lazy-fetch", "-C", str(repo), *args],
                                stdin=subprocess.DEVNULL, capture_output=True, text=True,
                                encoding="utf-8", errors="replace", check=False, timeout=120)
        return result.returncode, result.stdout, result.stderr
    except subprocess.TimeoutExpired:
        return 124, "", "Local Git command timed out"
    except OSError as exc:
        return 127, "", str(exc)


def glob_match(name, pattern):
    """Git paths are case-sensitive, even when the local filesystem is not."""
    return fnmatch.fnmatchcase(name, pattern)


def repo_path_matches(path, lead):
    """A repository-relative lead may name one file, subtree, or glob."""
    lead = lead.rstrip("/")
    if not lead or lead.startswith("/") or ".." in lead.split("/"):
        return False
    if any(char in lead for char in "*?["):
        return glob_match(path, lead)
    return path == lead or path.startswith(lead + "/")


def match_page(page, repo_key, path, signals):
    """Return every applicable reason for a changed repository-relative path."""
    source = (page.get("sources") or {}).get(repo_key)
    if not isinstance(source, dict):
        return []
    reasons = []
    for lead in source.get("repo_paths", []) or []:
        if repo_path_matches(path, lead):
            reasons.append(f"repo_paths:{lead}")
    specs = signals.get("specs")
    if specs and path.startswith(specs.rstrip("/") + "/"):
        spec_name = path[len(specs.rstrip("/")) + 1:].split("/")[0]
        for pattern in source.get("specs", []) or []:
            if glob_match(spec_name, pattern):
                reasons.append(f"spec:{pattern}")
    labels = signals.get("labels")
    if labels and path == labels and source.get("labels"):
        reasons.append("labels")
    code = signals.get("code")
    if code and path.startswith(code.rstrip("/") + "/"):
        relative = path[len(code.rstrip("/")) + 1:]
        for pattern in source.get("code", []) or []:
            if glob_match(relative, pattern):
                reasons.append(f"code:{pattern}")
    return reasons


def check_inventory(pages, guide_root):
    """Compare manifest page paths with files; sidebar reconciliation remains manual."""
    if not isinstance(pages, list):
        raise ValueError("Manifest must contain a pages list")
    entries = []
    for page in pages:
        if not isinstance(page, dict) or not isinstance(page.get("file"), str):
            raise ValueError("Every page must have a file path")
        value = page["file"].replace("\\", "/")
        if (not value or value.startswith("/") or ".." in value.split("/")
                or ":" in value or not value.endswith((".md", ".mdx"))):
            raise ValueError(f"Invalid manifest page path: {value}")
        entries.append(value)
    if not guide_root.is_dir():
        raise ValueError(f"Guide directory not found: {guide_root}")
    actual = set()
    for path in guide_root.rglob("*"):
        if not path.is_file() or path.suffix.lower() not in (".md", ".mdx"):
            continue
        relative = path.relative_to(guide_root)
        if any(part == "img" or part.startswith(".") for part in relative.parts):
            continue
        actual.add(relative.as_posix())
    counts = Counter(entries)
    return {"unindexed": sorted(actual - set(entries)),
            "missing": sorted(set(entries) - actual),
            "duplicates": sorted(path for path, count in counts.items() if count > 1),
            "sidebar_checked": False}


def validate_sources(repos, pages):
    """Reject malformed or orphaned mappings instead of silently ignoring them."""
    known = {repo["key"] for repo in repos}
    for repo in repos:
        signals = repo.get("signals") or {}
        if not isinstance(signals, dict):
            raise ValueError(f"Invalid signals for {repo['key']}")
        for field in ("code", "specs", "labels"):
            value = signals.get(field)
            if value is not None and (not isinstance(value, str) or not value
                                      or value.startswith("/") or "\\" in value
                                      or ":" in value or ".." in value.split("/")):
                raise ValueError(f"Invalid {field} signal for {repo['key']}")
    for page in pages:
        sources = page.get("sources", {})
        if not isinstance(sources, dict):
            raise ValueError(f"Invalid sources for {page['file']}")
        for key, source in sources.items():
            if key not in known:
                raise ValueError(f"Unregistered source repository {key} for {page['file']}")
            if not isinstance(source, dict):
                raise ValueError(f"Invalid {key} mapping for {page['file']}")
            if "labels" in source and not isinstance(source["labels"], bool):
                raise ValueError(f"Invalid labels flag for {page['file']} / {key}")
            for field in ("code", "specs", "repo_paths"):
                values = source.get(field, [])
                if not isinstance(values, list):
                    raise ValueError(f"Invalid {field} list for {page['file']} / {key}")
                for value in values:
                    if (not isinstance(value, str) or not value or value.startswith("/")
                            or "\\" in value or ":" in value or ".." in value.split("/")):
                        raise ValueError(f"Invalid {field} path for {page['file']} / {key}")


def parse_baselines(values, known_keys):
    result = {}
    for value in values:
        key, separator, version = value.partition("=")
        if not separator or key not in known_keys or not TAG_PATTERN.fullmatch(version) or key in result:
            raise ValueError(f"Invalid or duplicate baseline override: {value}")
        result[key] = version
    return result


def scan(manifest, release, repo_root, baseline_overrides=None, releases_dir=None, guide_root=None):
    """Collect local Git changes and return explicit coverage and failure status."""
    baseline_overrides = baseline_overrides or {}
    repos = manifest.get("repos")
    pages = manifest.get("pages")
    if not isinstance(repos, list) or not isinstance(pages, list):
        raise ValueError("Manifest must contain repos and pages lists")
    keys = [repo.get("key") for repo in repos if isinstance(repo, dict)]
    if (len(keys) != len(repos) or any(not isinstance(key, str) or not REPO_PATTERN.fullmatch(key)
                                        for key in keys) or len(set(keys)) != len(keys)):
        raise ValueError("Repository keys must be safe, present, and unique")
    if any(key not in keys for key in baseline_overrides):
        raise ValueError("Baseline override names an unknown repository")
    releases_dir = Path(releases_dir or (REPO_ROOT / manifest.get("dial_releases_path", "docs/releases")))
    versions = discover_versions(releases_dir, release)
    guide_root = Path(guide_root or (REPO_ROOT / manifest["guide_root"]))
    inventory = check_inventory(pages, guide_root)
    validate_sources(repos, pages)
    unverified_pages = [page["file"] for page in pages if page.get("mapping_status") != "verified"]
    untracked = {key: value for key, value in versions.items() if key not in keys}
    result = {"release": release, "repo_root": str(Path(repo_root).resolve()),
              "untracked_components": untracked, "inventory": inventory,
              "unverified_pages": unverified_pages, "repos": {}, "worklist": {},
              "unmatched": [], "automated_scan_complete": False, "complete": False,
              "limitations": [
                  "Local tags and release documents require upstream verification.",
                  "An endpoint diff can hide intermediate changes or reversions; review the full release interval.",
                  "Untracked components require relevance assessment, and the sidebar was not checked.",
                  "Mapped paths and matching changes are research leads, not proof of page coverage.",
              ]}
    incomplete = bool(untracked or unverified_pages or inventory["unindexed"]
                      or inventory["missing"] or inventory["duplicates"])
    for repo in repos:
        key = repo["key"]
        target = versions.get(key)
        override = baseline_overrides.get(key)
        baseline = override if override is not None else repo.get("baseline")
        entry = {"target": target, "baseline": baseline, "status": "unresolved"}
        result["repos"][key] = entry
        if target is None:
            entry["reason"] = "Component not listed in the upgrade guide; shipping is unknown."
            incomplete = True
            continue
        if not isinstance(target, str) or not TAG_PATTERN.fullmatch(target):
            entry["reason"] = "Target version is not a supported local tag."
            incomplete = True
            continue
        if not baseline:
            entry["reason"] = "Coverage baseline is unknown; this does not prove the component is new."
            incomplete = True
            continue
        if not isinstance(baseline, str) or not TAG_PATTERN.fullmatch(baseline):
            entry["reason"] = "Coverage baseline is not a supported local tag."
            incomplete = True
            continue
        baseline_order = version_tuple(baseline)
        target_order = version_tuple(target)
        if baseline_order is None or target_order is None:
            entry["reason"] = "Cannot compare the baseline and target versions safely."
            incomplete = True
            continue
        if baseline_order > target_order:
            entry["reason"] = "Coverage baseline is newer than the target."
            incomplete = True
            continue
        if override is None and repo.get("baseline_status") != "verified":
            entry["reason"] = "Manifest baseline has not been verified."
            incomplete = True
            continue
        if override is not None:
            entry["baseline_source"] = "caller-supplied; independent verification required"
            incomplete = True
        else:
            entry["baseline_source"] = "manifest marked verified"
        repo_dir = Path(repo_root) / key
        if not repo_dir.is_dir() or not (repo_dir / ".git").exists():
            entry["reason"] = f"Local repository unavailable: {repo_dir}"
            incomplete = True
            continue
        resolved = {}
        for name, version in (("baseline", baseline), ("target", target)):
            status, out, err = git(repo_dir, "rev-parse", "--verify", "--quiet", f"refs/tags/{version}^{{commit}}")
            if status != 0:
                entry["reason"] = f"Local {name} tag unavailable: {version}" + (f" ({err.strip()})" if err.strip() else "")
                incomplete = True
                break
            resolved[name] = out.strip()
        if len(resolved) != 2:
            continue
        entry["baseline_commit"] = resolved["baseline"]
        entry["target_commit"] = resolved["target"]
        if resolved["baseline"] == resolved["target"]:
            entry["status"] = "same_local_commit"
            entry["lineage"] = "same_commit"
            entry["changed_count"] = 0
            continue
        ancestry_status, _, ancestry_error = git(repo_dir, "merge-base", "--is-ancestor",
                                                  resolved["baseline"], resolved["target"])
        if ancestry_status:
            entry["lineage"] = "unverified"
            entry["lineage_reason"] = ("Baseline ancestry cannot be established from local history"
                                       + (f": {ancestry_error.strip()}" if ancestry_error.strip() else ""))
            incomplete = True
        else:
            entry["lineage"] = "local_ancestor"
        status, out, err = git(repo_dir, "diff", "--name-only", "--no-renames", "--no-ext-diff",
                               "--no-textconv", "-z", resolved["baseline"], resolved["target"], "--")
        if status != 0:
            entry["reason"] = f"Local diff failed: {err.strip() or 'unknown error'}"
            incomplete = True
            continue
        changed = [path for path in out.split("\0") if path]
        entry["status"] = "diffed"
        entry["changed_count"] = len(changed)
        for path in changed:
            matched = False
            for page in pages:
                reasons = match_page(page, key, path, repo.get("signals") or {})
                if reasons:
                    result["worklist"].setdefault(page["file"], {}).setdefault(key, []).append(
                        {"path": path, "reasons": reasons})
                    matched = True
            if not matched:
                result["unmatched"].append({"repo": key, "path": path})
    if result["unmatched"]:
        incomplete = True
    # Passing automated checks does not establish sidebar or guide review completion.
    result["automated_scan_complete"] = not incomplete
    result["complete"] = False
    return result


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", required=True, help="Explicit DIAL release")
    parser.add_argument("--manifest", default=str(MANIFEST))
    parser.add_argument("--repo-root", default=str(REPO_ROOT.parent), help="Directory containing local component repos")
    parser.add_argument("--baseline", action="append", default=[], metavar="REPO=TAG",
                        help="Caller-supplied baseline; repeat for multiple repos")
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        manifest = load_manifest(args.manifest)
        overrides = parse_baselines(args.baseline, {repo["key"] for repo in manifest["repos"]})
        result = scan(manifest, args.release, args.repo_root, overrides)
        if args.json:
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            print(f"DIAL {args.release}: {'automated checks passed' if result['automated_scan_complete'] else 'INCOMPLETE'} source scan")
            for key, entry in result["repos"].items():
                print(f"  {key}: {entry['status']}" + (f" — {entry['reason']}" if entry.get("reason") else ""))
                if entry.get("lineage_reason"):
                    print(f"    {entry['lineage_reason']}")
            for page, repos in result["worklist"].items():
                print(f"\n{page}")
                for key, changes in repos.items():
                    for change in changes:
                        print(f"  {key}: {change['path']} ({', '.join(change['reasons'])})")
            for change in result["unmatched"]:
                print(f"Unmatched: {change['repo']}: {change['path']}")
            for label in ("unindexed", "missing", "duplicates"):
                for page in result["inventory"][label]:
                    print(f"Inventory {label}: {page}")
            print(f"Unverified page mappings: {len(result['unverified_pages'])}")
            for key, version in result["untracked_components"].items():
                print(f"Untracked component: {key} {version}")
            for limitation in result["limitations"]:
                print(f"Limit: {limitation}")
        return 0 if result["automated_scan_complete"] else 1
    except (ValueError, RuntimeError, KeyError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
