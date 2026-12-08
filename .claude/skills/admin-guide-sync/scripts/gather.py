#!/usr/bin/env python3
"""Gather full, untruncated evidence from an Admin source-scan JSON report.

Reads an existing scan report or standard input and writes to standard output by
default. Optional local Git diffs require --include-diffs. No fetching occurs.
"""

import argparse
import json
import re
import sys
from pathlib import Path, PurePosixPath

from detect import REPO_PATTERN, git

COMMIT_PATTERN = re.compile(r"[0-9a-fA-F]{40,64}")


def valid_changed_path(value):
    if (not isinstance(value, str) or not value or "\\" in value
            or "\x00" in value or ":" in value):
        return False
    path = PurePosixPath(value)
    return not path.is_absolute() and ".." not in path.parts


def gather(scan, page=None, include_diffs=False):
    if not isinstance(scan, dict) or not isinstance(scan.get("worklist"), dict):
        raise ValueError("Input is not an Admin source-scan report")
    worklist = scan["worklist"]
    repos = scan.get("repos")
    root_value = scan.get("repo_root")
    if not isinstance(repos, dict) or not isinstance(root_value, str):
        raise ValueError("Scan report is missing repository metadata")
    root = Path(root_value).resolve()
    if page is not None and page not in worklist:
        raise ValueError(f"Page is not present in the scan worklist: {page}")
    selected = {page: worklist[page]} if page is not None else worklist
    evidence = {"release": scan.get("release"),
                "source_scan_complete": scan.get("automated_scan_complete") is True,
                "inventory": scan.get("inventory"), "unverified_pages": scan.get("unverified_pages", []),
                "untracked_components": scan.get("untracked_components", {}),
                "unmatched": scan.get("unmatched", []), "repos": repos,
                "limitations": list(scan.get("limitations", [])), "pages": {}, "diff_errors": []}
    if not include_diffs:
        evidence["limitations"].append("Diff bodies were not requested; listed paths still require source review.")
    for page_name, page_repos in selected.items():
        if not isinstance(page_name, str) or not isinstance(page_repos, dict):
            raise ValueError("Invalid worklist page")
        evidence["pages"][page_name] = {}
        for key, changes in page_repos.items():
            if not isinstance(key, str) or not REPO_PATTERN.fullmatch(key) or key not in repos:
                raise ValueError(f"Invalid worklist repository: {key}")
            if not isinstance(changes, list):
                raise ValueError(f"Invalid worklist changes for {key}")
            entries = []
            for change in changes:
                if not isinstance(change, dict) or not valid_changed_path(change.get("path")):
                    raise ValueError(f"Invalid changed path for {key}")
                item = {"path": change["path"], "reasons": change.get("reasons", [])}
                if include_diffs:
                    meta = repos[key]
                    baseline = meta.get("baseline_commit") if isinstance(meta, dict) else None
                    target = meta.get("target_commit") if isinstance(meta, dict) else None
                    repo_dir = (root / key).resolve()
                    if (repo_dir.parent != root or not (repo_dir / ".git").exists()
                            or not isinstance(baseline, str) or not COMMIT_PATTERN.fullmatch(baseline)
                            or not isinstance(target, str) or not COMMIT_PATTERN.fullmatch(target)):
                        item["diff_error"] = "Local repository or verified scan commits are unavailable."
                    else:
                        status, out, err = git(repo_dir, "diff", "--no-renames", "--no-ext-diff",
                                               "--no-textconv", baseline, target, "--", item["path"])
                        if status:
                            item["diff_error"] = err.strip() or "Local Git diff failed."
                        else:
                            item["diff"] = out
                    if "diff_error" in item:
                        evidence["diff_errors"].append({"repo": key, "path": item["path"],
                                                        "error": item["diff_error"]})
                entries.append(item)
            evidence["pages"][page_name][key] = entries
    evidence["collection_complete"] = evidence["source_scan_complete"] and not evidence["diff_errors"]
    # Collecting files and diffs cannot establish source or guide review completeness.
    evidence["complete"] = False
    evidence["limitations"].append("Collected evidence is not a completed source or guide review.")
    return evidence


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--scan", required=True, help="Scan JSON file, or - for standard input")
    parser.add_argument("--page", help="Only gather one exact manifest page path")
    parser.add_argument("--include-diffs", action="store_true", help="Include complete local Git diff bodies")
    parser.add_argument("--out", help="Write a new JSON file; never overwrites or creates a parent directory")
    args = parser.parse_args(argv)
    try:
        raw = sys.stdin.read() if args.scan == "-" else Path(args.scan).read_text(encoding="utf-8")
        evidence = gather(json.loads(raw), args.page, args.include_diffs)
        text = json.dumps(evidence, indent=2, ensure_ascii=False) + "\n"
        if args.out:
            with Path(args.out).open("x", encoding="utf-8") as output:
                output.write(text)
            print(f"Evidence written to {args.out}", file=sys.stderr)
        else:
            sys.stdout.write(text)
        return 0 if evidence["collection_complete"] else 1
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
