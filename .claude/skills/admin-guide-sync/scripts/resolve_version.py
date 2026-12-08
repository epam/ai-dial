#!/usr/bin/env python3
"""Discover components in a specified local DIAL upgrade guide.

This script is offline and writes nothing. A component missing from the table is
reported as not listed, not as not shipped. An untracked component needs a human
relevance decision. Local release documents and repository tags may be stale.
"""

import argparse
import json
import os
import re
import shutil
import subprocess
import sys
from pathlib import Path

MANIFEST = Path(__file__).resolve().parent.parent / "manifest.yaml"
REPO_ROOT = Path(__file__).resolve().parents[4]


def parse_manifest_with_ruby(text):
    """Parse YAML safely with an existing Ruby/Psych when PyYAML is unavailable."""
    ruby = shutil.which("ruby")
    if not ruby:
        raise RuntimeError("Cannot parse the manifest: neither PyYAML nor Ruby is available.")
    program = ('STDIN.set_encoding("UTF-8"); STDOUT.set_encoding("UTF-8"); '
               'require "json"; print JSON.generate(Psych.safe_load(STDIN.read))')
    env = os.environ.copy()
    for key in ("RUBYOPT", "RUBYLIB", "BUNDLE_GEMFILE", "BUNDLE_PATH", "RUBYGEMS_GEMDEPS"):
        env.pop(key, None)
    try:
        result = subprocess.run([ruby, "--disable-gems", "-rpsych", "-e", program],
                                input=text, capture_output=True, text=True, encoding="utf-8",
                                errors="replace", cwd=str(Path(ruby).resolve().parent),
                                env=env, check=False, timeout=30)
    except subprocess.TimeoutExpired as exc:
        raise RuntimeError("Ruby manifest parsing timed out.") from exc
    except OSError as exc:
        raise RuntimeError(f"Could not start Ruby manifest parser: {exc}") from exc
    if result.returncode:
        raise ValueError(f"Cannot parse manifest with Ruby Psych: {result.stderr.strip()}")
    try:
        return json.loads(result.stdout)
    except json.JSONDecodeError as exc:
        raise ValueError(f"Invalid JSON from Ruby manifest parser: {exc}") from exc


def load_manifest(path):
    """Read the existing manifest with PyYAML or the installed Ruby fallback."""
    try:
        text = Path(path).read_text(encoding="utf-8")
    except (OSError, UnicodeError) as exc:
        raise ValueError(f"Cannot read manifest: {exc}") from exc
    try:
        import yaml
    except ImportError:
        data = parse_manifest_with_ruby(text)
    else:
        try:
            data = yaml.safe_load(text)
        except yaml.YAMLError as exc:
            raise ValueError(f"Cannot parse manifest with PyYAML: {exc}") from exc
    if not isinstance(data, dict) or not isinstance(data.get("repos"), list):
        raise ValueError("Manifest must contain a repos list")
    keys = [repo.get("key") for repo in data["repos"] if isinstance(repo, dict)]
    if (len(keys) != len(data["repos"]) or any(not isinstance(key, str) or not key for key in keys)
            or len(set(keys)) != len(keys)):
        raise ValueError("Manifest repository keys must be present, strings, and unique")
    return data


def discover_versions(releases_dir, release):
    """Return all main-component entries, not just manifest repository keys."""
    if not re.fullmatch(r"\d+(?:\.\d+)+", release):
        raise ValueError(f"Invalid DIAL release: {release}")
    doc = Path(releases_dir) / release / f"upgrade-to-{release}.md"
    try:
        text = doc.read_text(encoding="utf-8")
    except OSError as exc:
        raise ValueError(f"Cannot read upgrade guide {doc}: {exc}") from exc
    versions = re.search(r"(?ims)^##\s+Versions\s*$\n(.*?)(?=^##\s|\Z)", text)
    if not versions:
        raise ValueError(f"Versions section not found in {doc}")
    main = re.search(r"(?im)^\s*\d+\.\s+Main components versions:\s*$", versions.group(1))
    if not main:
        raise ValueError(f"Main components versions section not found in {doc}")
    body = versions.group(1)[main.end():]
    following_section = re.search(r"(?m)^\d+\.\s+\S", body)
    if following_section:
        body = body[:following_section.start()]
    found = {}
    for line in body.splitlines():
        match = re.match(r"^\s*[-*]\s+([A-Za-z0-9][A-Za-z0-9_.-]*):\s*`([^`]+)`\s*$", line)
        if not match:
            if re.match(r"^\s*[-*]\s+", line):
                raise ValueError(f"Unrecognized component entry in {doc}: {line.strip()}")
            continue
        key, version = match.groups()
        if key in found:
            raise ValueError(f"Duplicate component entry in {doc}: {key}")
        found[key] = version
    if not found:
        raise ValueError(f"No main components found in {doc}")
    return found


def resolve_versions(releases_dir, release, repo_keys):
    """Return tracked versions and tracked keys absent from the guide's table."""
    versions = discover_versions(releases_dir, release)
    return ({key: versions[key] for key in repo_keys if key in versions},
            [key for key in repo_keys if key not in versions])


def version_tuple(name):
    """Order numeric semantic versions, including prereleases before final tags."""
    match = re.fullmatch(r"(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?", name)
    if not match:
        return None
    major, minor, patch = (int(match.group(i)) for i in range(1, 4))
    pre = match.group(4)
    if pre is None:
        return (major, minor, patch, 1, ())
    parts = tuple((0, int(part)) if part.isdigit() else (1, part)
                  for part in pre.split("."))
    return (major, minor, patch, 0, parts)


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--release", required=True, help="Explicit local DIAL release, for example 1.50")
    parser.add_argument("--manifest", default=str(MANIFEST))
    parser.add_argument("--json", action="store_true")
    args = parser.parse_args(argv)
    try:
        manifest = load_manifest(args.manifest)
        releases_dir = REPO_ROOT / manifest.get("dial_releases_path", "docs/releases")
        all_versions = discover_versions(releases_dir, args.release)
        repo_keys = [repo["key"] for repo in manifest["repos"]]
        tracked = {key: all_versions[key] for key in repo_keys if key in all_versions}
        missing = [key for key in repo_keys if key not in all_versions]
        untracked = {key: value for key, value in all_versions.items() if key not in repo_keys}
        result = {"release": args.release, "components": all_versions,
                  "tracked": tracked, "untracked_components": untracked,
                  "tracked_not_listed": missing,
                  "note": "Untracked and missing entries require relevance and shipping verification."}
        if args.json:
            print(json.dumps(result, indent=2, ensure_ascii=False))
        else:
            print(f"DIAL {args.release}: {len(all_versions)} main components listed")
            for key, value in all_versions.items():
                print(f"  {key}: {value}" + (" [not in manifest]" if key in untracked else ""))
            if missing:
                print("Tracked but not listed: " + ", ".join(missing))
            print(result["note"])
        return 0
    except (ValueError, RuntimeError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
