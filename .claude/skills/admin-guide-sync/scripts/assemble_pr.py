#!/usr/bin/env python3
"""Format Admin guide update records as a concise report.

The report uses full page paths. It does not open a PR, commit, or push. Output
goes to standard output unless an explicit new --out file is requested.
"""

import argparse
import json
import sys
from pathlib import Path


def bucket_lines(pages, key):
    lines = []
    for page in pages:
        if not isinstance(page, dict) or not isinstance(page.get("file"), str):
            raise ValueError("Each page record must contain its full file path")
        items = page.get(key, []) or []
        if not isinstance(items, list) or any(not isinstance(item, str) for item in items):
            raise ValueError(f"Page {page['file']} has invalid {key} entries")
        lines.extend(f"- {page['file']} — {item}" for item in items)
    return lines


def assemble(records):
    if not isinstance(records, dict) or not isinstance(records.get("pages", []), list):
        raise ValueError("Records must be an object with a pages list")
    pages = records.get("pages", [])
    done = bucket_lines(pages, "done")
    recap = bucket_lines(pages, "recapture")
    flags = bucket_lines(pages, "flag")
    release = records.get("release")
    title = "## DIAL Admin guide update" + (f" (DIAL {release})" if release else "")
    pages_updated = sum(1 for page in pages if page.get("done"))
    subtitle = (f"{pages_updated} page{'s' if pages_updated != 1 else ''} updated"
                f" · {len(recap)} need screenshots · {len(flags)} flagged")
    lines = [title, subtitle, ""]
    if not (done or recap or flags):
        lines.append("No page changes recorded." if records.get("complete") is True
                     else "No page changes recorded; review completeness is unverified.")
    else:
        if done:
            lines.extend(["## Done", *done, ""])
        if recap:
            lines.extend([f"## Recapture ({len(recap)})", *recap, ""])
        if flags:
            lines.extend([f"## Flag ({len(flags)})", *flags, ""])
        if records.get("complete") is not True:
            lines.append("Review completeness is unverified.")
    return "\n".join(lines).rstrip() + "\n"


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("records", help="Records JSON file, or - for standard input")
    parser.add_argument("--out", help="Write a new file; never overwrites or creates a parent directory")
    args = parser.parse_args(argv)
    try:
        raw = sys.stdin.read() if args.records == "-" else Path(args.records).read_text(encoding="utf-8")
        body = assemble(json.loads(raw))
        if args.out:
            with Path(args.out).open("x", encoding="utf-8") as output:
                output.write(body)
            print(f"Report written to {args.out}", file=sys.stderr)
        else:
            sys.stdout.write(body)
        return 0
    except (OSError, ValueError, json.JSONDecodeError) as exc:
        print(str(exc), file=sys.stderr)
        return 2


if __name__ == "__main__":
    sys.exit(main())
