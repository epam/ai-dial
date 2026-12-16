"""Check a DIAL Chat User Guide update proposal: the work order, the branch, and the PR body.

Usage (from the root of the epam/ai-dial checkout):
  python3 -I plan_checks.py --work-order <FILE> [--title '<TITLE>'] [--body <WORK>/pr-body.md]
      --windows <WORK>/windows.json [--base <BASE> --date YYYY-MM-DD]
      [--inventory <WORK>/guide.json] [--ready]

--ready checks completion of the work order, not the planning branch. It requires all manual
items checked and no required research/decision blockers or date gaps. Original Where/Replace
locations are not checked in this mode because approved edits move or replace them.

--work-order is <WORK>/work-order.md at step 7, and the copy in the branch,
.research/chat-user-guide-<DATE>.md (or -2, -3), at step 9.

Work order checks (always):
  sections   Summary, Manual updates, Changes in the releases, Reviewed, no guide impact,
             Needs review, and Coverage and readiness, in this order
  items      numbered 1..N without gaps, each "- [ ] **<N>. <Type>.** <UI path>" with a known type,
             and "What changed" plus the fields its type needs (work-order skill, sections 2 and 4):
               Where:     `<page>`, section "<heading>", line <N>: the page exists, the line is in
                          it, the heading exists and the line is under it
               Image:     an existing image; New image: a path that doesn't exist yet, in an
                          existing folder
               Replace:   `<old>` → `<new>`: <old> is on the Where line, word for word
               Remove:    lines <A>–<B> inside the page
               Source:    at least one link to a PR, a release, or a file pinned to a stable tag
                          of the three repositories, and the release as X.Y.Z (YYYY-MM-DD)
  links      every github.com/epam/<repo>/blob/ or /tree/ link is pinned to an X.Y.Z tag
  rules      no AI attribution, no label commands; with --title, the title starts with
             "[DIAL Loop]: Chat update proposal" and has no attribution either
  coverage   a JSON record under Coverage and readiness: three source groups, a disposition for
             every expected finding, date gaps matching --windows, and explicit research readiness
  evidence   each manual item has Conditions, Workflow check, Current guide, and tagged implementation
             evidence; screenshot retakes/removals also have a specific Image check
Branch checks (with --base and --date), for the planning commit:
  diff       only one added work order at .research/chat-user-guide-<DATE>.md (or -2, -3), the same
             path as --work-order; no guide edits, including last_verified; nothing in those paths
             changed but not staged; nothing untracked under docs_v2/.
PR body checks (with --body):
  body       the headings Summary and Verification, in this order; at most 65,536 characters,
             GitHub's limit for a PR body; it names the work order's path when that path is under
             .research/; no AI attribution, no label commands. The tag rule of "links" doesn't apply:
             the body links the work order at the branch.

Stdout: one line per check, "ok" or "FAIL" with the reasons; "FAIL files" when a file passed in
--work-order, --body, or --inventory doesn't exist. It only reads: it never edits, stages, commits,
pushes, or writes to GitHub. Exit 0 when every check passes; exit 1 when one fails.
"""
import argparse
import json
import os
import re
import subprocess
import sys

ROOT = 'docs_v2/8.chat-user-guide'
SECTIONS = ['Summary', 'Manual updates', 'Changes in the releases', 'Reviewed, no guide impact',
            'Needs review', 'Coverage and readiness']
BODY_SECTIONS = ['Summary', 'Verification']
TITLE_PREFIX = '[DIAL Loop]: Chat update proposal'
BODY_LIMIT = 65536
TYPES = {
    'Retake a screenshot': {'Where', 'Image', 'Capture', 'Source'},
    'Add a screenshot': {'Where', 'New image', 'Capture', 'Source'},
    'Remove a screenshot': {'Where', 'Image', 'Source'},
    'Replace text': {'Where', 'Replace', 'Source'},
    'Add text': {'Where', 'Text', 'Source'},
    'Remove text': {'Where', 'Remove', 'Source'},
}
REPOS = r'ai-dial-chat|ai-dial-quickapps-backend|ai-dial-quickapps-frontend'
ITEM = re.compile(r'^- \[[ xX]\] \*\*(\d+)\. ([^.*]+)\.\*\* (.+)$')
IMPLEMENTATION_LINK = re.compile(r'https://github\.com/epam/[^/\s]+/blob/\d+\.\d+\.\d+/[^\s)]+#L\d+')
SOURCE_GROUPS = {'component-diffs', 'component-release-notes', 'platform-release-notes'}
DISPOSITIONS = {'update', 'already-covered', 'no-guide-impact', 'decision-required', 'unverified'}
READINESS = {'writer-ready', 'needs-research', 'needs-decision'}
FIELD = re.compile(r'^\s+- \*\*([A-Za-z ]+):\*\* ?(.*)$')
WHERE = re.compile(r'^`([^`]+)`, section "([^"]+)", line (\d+)\b')
REPLACE = re.compile(r'^`(.+?)` → `(.*?)`$')
REMOVE = re.compile(r'^lines? (\d+)(?:[–-](\d+))?\b')
CODE_PATH = re.compile(r'^`([^`]+)`')
SOURCE_LINK = re.compile(rf'https://github\.com/epam/({REPOS})/(pull/\d+|releases/tag/\d+\.\d+\.\d+|'
                         rf'(?:blob|tree)/\d+\.\d+\.\d+/\S+)')
RELEASE = re.compile(r'\b\d+\.\d+\.\d+ \(\d{4}-\d{2}-\d{2}\)')
PINNED = re.compile(rf'https://github\.com/epam/({REPOS}|ai-dial)/(?:blob|tree)/([^/\s)]+)/')
RESEARCH = re.compile(r'^\.research/chat-user-guide-(\d{4}-\d{2}-\d{2})(?:-\d+)?\.md$')
ATTRIBUTION = re.compile(r'Co-Authored-By:|Generated with|noreply@anthropic\.com|🤖|\bClaude\b|\bAI[- ]generated\b', re.I)
LABELS = re.compile(r'--(?:add-|remove-)?label\b|\bgh label\b')


def rel(path):
    """The path relative to the working directory (the checkout root), with / separators."""
    return os.path.relpath(os.path.abspath(path)).replace(os.sep, '/')


def headings(text):
    return [ln[3:].strip() for ln in text.split('\n') if ln.startswith('## ')]


def heading_ranges(lines):
    """[(text, level, start, end)] for the page's headings, skipping code blocks."""
    hs, in_code = [], False
    for n, line in enumerate(lines, 1):
        if re.match(r'^\s*(```|~~~)', line):
            in_code = not in_code
            continue
        m = re.match(r'^(#{1,6})\s+(.+?)\s*(?:\{#[\w-]+\})?\s*$', line)
        if m and not in_code:
            hs.append([m.group(2), len(m.group(1)), n, len(lines)])
    for i, h in enumerate(hs):
        for later in hs[i + 1:]:
            if later[1] <= h[1]:
                h[3] = later[2] - 1
                break
    return hs


def page_path(p):
    p = p.strip()
    return p if p.startswith('docs_v2/') else os.path.normpath(os.path.join(ROOT, p))


def parse_items(text):
    items, cur = [], None
    in_manual = False
    for line in text.split('\n'):
        if line.startswith('## '):
            in_manual = line[3:].strip() == 'Manual updates'
            cur = None
            continue
        if not in_manual:
            continue
        m = ITEM.match(line)
        if m:
            cur = {'n': int(m.group(1)), 'type': m.group(2).strip(), 'path': m.group(3),
                   'checked': bool(re.match(r'^- \[[xX]\]', line)), 'fields': {}}
            items.append(cur)
            continue
        f = FIELD.match(line)
        if f and cur is not None:
            cur['fields'][f.group(1).strip()] = f.group(2).strip()
    return items


def check_items(text, errors, check_targets=True):
    items = parse_items(text)
    nums = [i['n'] for i in items]
    if nums != list(range(1, len(items) + 1)):
        errors.append(f'items are numbered {nums}, expected 1..{len(items)}')
    cache = {}
    for it in items:
        tag = f"item {it['n']}"
        need = TYPES.get(it['type'])
        if need is None:
            errors.append(f"{tag}: unknown type \"{it['type']}\"; use one of: {', '.join(TYPES)}")
            continue
        missing = (need | {'What changed'}) - set(it['fields'])
        if missing:
            errors.append(f"{tag}: missing {', '.join(sorted(missing))}")
        if '→' not in it['path']:
            errors.append(f"{tag}: the UI path after the type has no \"→\" steps")
        where = WHERE.match(it['fields'].get('Where', ''))
        lines = None
        if 'Where' in it['fields'] and not where:
            errors.append(f"{tag}: Where must read `<page>`, section \"<heading>\", line <N>")
        if where and check_targets:
            page, heading, line_no = page_path(where.group(1)), where.group(2), int(where.group(3))
            if not os.path.isfile(page):
                errors.append(f'{tag}: {page} does not exist')
            else:
                lines = cache.setdefault(page, open(page, encoding='utf-8').read().split('\n'))
                if not 1 <= line_no <= len(lines):
                    errors.append(f'{tag}: line {line_no} is outside {page} ({len(lines)} lines)')
                hs = [h for h in heading_ranges(lines) if h[0] == heading]
                if not hs:
                    errors.append(f'{tag}: {page} has no heading "{heading}"')
                elif not any(h[2] <= line_no <= h[3] for h in hs):
                    errors.append(f'{tag}: line {line_no} is not under "{heading}" in {page}')
        for key, must_exist in (('Image', True), ('New image', False)):
            if key in it['fields']:
                m = CODE_PATH.match(it['fields'][key])
                if not m:
                    errors.append(f'{tag}: {key} must start with the path in backticks')
                    continue
                img = page_path(m.group(1))
                if check_targets and must_exist and not os.path.isfile(img):
                    errors.append(f'{tag}: image {img} does not exist')
                if check_targets and not must_exist and (os.path.exists(img) or not os.path.isdir(os.path.dirname(img))):
                    errors.append(f'{tag}: new image {img} exists already, or its folder does not')
        if 'Replace' in it['fields']:
            m = REPLACE.match(it['fields']['Replace'])
            if not m:
                errors.append(f'{tag}: Replace must read `<old>` → `<new>`')
            elif where and lines and 1 <= int(where.group(3)) <= len(lines) and \
                    m.group(1) not in lines[int(where.group(3)) - 1]:
                errors.append(f'{tag}: `{m.group(1)}` is not on line {where.group(3)} of {where.group(1)}')
        if 'Remove' in it['fields']:
            m = REMOVE.match(it['fields']['Remove'])
            if not m:
                errors.append(f'{tag}: Remove must start with "lines <A>–<B>" or "line <A>"')
            elif lines and not (1 <= int(m.group(1)) <= int(m.group(2) or m.group(1)) <= len(lines)):
                errors.append(f'{tag}: Remove range is outside the page')
        src = it['fields'].get('Source', '')
        if 'Source' in it['fields']:
            if not SOURCE_LINK.search(src):
                errors.append(f'{tag}: Source has no PR, release, or tag-pinned file link of the three repositories')
            if not RELEASE.search(src):
                errors.append(f'{tag}: Source does not name the release as X.Y.Z (YYYY-MM-DD)')
    return len(items)


def check_evidence(text, errors):
    """Check recorded evidence, not the truth of prose; semantic review is separate."""
    for item in parse_items(text):
        tag, fields = f'item {item["n"]}', item['fields']
        for field in ('Conditions', 'Workflow check', 'Current guide'):
            if not fields.get(field, '').strip():
                errors.append(f'{tag}: missing or empty {field}')
        implementation = [m.group(0) for m in IMPLEMENTATION_LINK.finditer(fields.get('Source', ''))]
        if not any('/openspec/' not in ref and '/i18n/locales/' not in ref and
                   not ref.split('#', 1)[0].endswith('.md') for ref in implementation):
            errors.append(f'{tag}: Source needs tagged implementation with a line anchor, not only a spec or translation')
        if item['type'] in ('Retake a screenshot', 'Remove a screenshot'):
            observed = fields.get('Image check', '')
            if not observed.startswith('mismatch: ') or not observed[len('mismatch: '):].strip():
                errors.append(f'{tag}: Image check needs "mismatch: <observed difference>"; '
                              'uninspected or already-matching images go to Needs review or no guide impact')


def check_coverage(text, windows, errors, ready=False):
    """Require three-source reconciliation and honest date/readiness status."""
    section = re.search(r'^## Coverage and readiness\s*\n(.*?)(?=^## |\Z)', text, re.M | re.S)
    block = re.search(r'^```json\s*\n(.*?)\n```', section.group(1), re.M | re.S) if section else None
    if not block:
        errors.append('Coverage and readiness needs its JSON record')
        return
    try:
        record = json.loads(block.group(1))
    except json.JSONDecodeError as e:
        errors.append(f'invalid coverage JSON: {e}')
        return
    if not isinstance(record, dict):
        errors.append('coverage record must be an object')
        return
    if not isinstance(windows, dict) or not all(k in windows for k in ('today', 'coverage_status', 'coverage_gaps')):
        errors.append('--windows must be generated by the coverage-aware release_windows.py')
        return
    if record.get('research_cutoff') != windows['today']:
        errors.append('research_cutoff does not match --windows today')
    if record.get('coverage') != windows['coverage_status'] or record.get('gaps') != windows['coverage_gaps']:
        errors.append('coverage and gaps must match --windows; rerun the full baseline review to close gaps')
    sources = record.get('sources')
    if not isinstance(sources, dict) or set(sources) != SOURCE_GROUPS:
        errors.append('sources must include component-diffs, component-release-notes, and platform-release-notes')
    else:
        for group, refs in sources.items():
            if not isinstance(refs, list) or not refs or any(not isinstance(r, str) or not r.strip() for r in refs):
                errors.append(f'{group}: name the material actually reviewed, including no-change comparisons')
    expected, entries = record.get('expected_ids'), record.get('entries')
    if not isinstance(expected, list) or any(not isinstance(i, str) or not i.strip() for i in expected):
        errors.append('expected_ids must list the findings and platform-note IDs inventoried before reconciliation')
        expected = []
    if len(expected) != len(set(expected)):
        errors.append('expected_ids contains duplicate IDs')
    if not isinstance(entries, list) or any(not isinstance(e, dict) for e in entries):
        errors.append('entries must be a list of disposition records')
        entries = []
    ids = [e.get('id') for e in entries]
    if any(not isinstance(i, str) or not i.strip() for i in ids):
        errors.append('each coverage entry needs a nonempty string id')
    valid_ids = [i for i in ids if isinstance(i, str)]
    if len(valid_ids) != len(set(valid_ids)) or set(valid_ids) != set(expected):
        errors.append('each expected finding needs exactly one disposition; IDs are missing, extra, or duplicated')
    manual = {i['n'] for i in parse_items(text)}
    linked, research_blockers, decision_blockers = set(), [], []
    for entry in entries:
        label, disposition = entry.get('id'), entry.get('disposition')
        if not isinstance(disposition, str) or disposition not in DISPOSITIONS:
            errors.append(f'{label}: unknown or missing disposition')
        for field in ('summary', 'reason'):
            if not isinstance(entry.get(field), str) or not entry[field].strip():
                errors.append(f'{label}: needs {field}')
        evidence, groups = entry.get('evidence'), entry.get('sources')
        if not isinstance(evidence, list) or not evidence or any(not isinstance(r, str) or not r.strip() for r in evidence):
            errors.append(f'{label}: needs evidence references')
        if not isinstance(groups, list) or not groups or any(not isinstance(g, str) or g not in SOURCE_GROUPS for g in groups):
            errors.append(f'{label}: needs source groups from the three-source checklist')
        if not isinstance(entry.get('required'), bool):
            errors.append(f'{label}: required must be true or false')
        item_ids = entry.get('items', [])
        if not isinstance(item_ids, list) or any(type(n) is not int or n not in manual for n in item_ids):
            errors.append(f'{label}: items must refer to existing manual item numbers')
            item_ids = []
        if disposition == 'update':
            if not item_ids:
                errors.append(f'{label}: update needs at least one manual item')
            linked.update(item_ids)
        elif item_ids:
            errors.append(f'{label}: only update dispositions link manual items')
        if disposition in ('unverified', 'decision-required'):
            if not isinstance(entry.get('follow_up'), str) or not entry['follow_up'].strip():
                errors.append(f'{label}: state what evidence or owner decision will settle it')
            if entry.get('required') is not False:
                (research_blockers if disposition == 'unverified' else decision_blockers).append(label)
    if linked != manual:
        errors.append('every manual item must link back to an update disposition')
    readiness = record.get('readiness')
    if not isinstance(readiness, str) or readiness not in READINESS:
        errors.append('readiness must be writer-ready, needs-research, or needs-decision')
    if research_blockers and readiness != 'needs-research':
        errors.append('required unverified findings must mark readiness needs-research')
    elif decision_blockers and readiness == 'writer-ready':
        errors.append('required owner decisions prevent writer-ready status')
    if windows['coverage_gaps'] and readiness == 'writer-ready':
        errors.append('date coverage gaps prevent writer-ready status')
    if ready:
        if record.get('coverage') != 'complete' or readiness != 'writer-ready':
            errors.append('not ready: complete coverage and writer-ready research are required')
        unchecked = [str(i['n']) for i in parse_items(text) if not i['checked']]
        if unchecked:
            errors.append('not ready: manual items still unchecked: ' + ', '.join(unchecked))


def check_diff(base, day, inventory, work_order, errors):
    """(pages changed, work order files added); every problem goes to errors."""
    def git(*args):
        r = subprocess.run(['git', *args], capture_output=True, text=True)
        if r.returncode != 0:
            errors.append(f'git {" ".join(args)}: {r.stderr.strip()[:200]}')
        return r.stdout

    status = {}
    for ln in git('diff', '--cached', '--no-renames', '--name-status', base).split('\n'):
        if ln:
            code, path = ln.split('\t', 1)
            status[path] = code[:1]
    pages = [p for p in status if p.startswith(ROOT + '/') and p.endswith('.md')]
    research = [p for p in status if p.startswith('.research/')]
    outside = [p for p in status if p not in research]
    if outside:
        errors.append('planning changes must add only the work order; guide dates stay unchanged: ' + ', '.join(outside))

    if not research:
        errors.append(f'no work order under .research/ is staged; expected {rel(work_order)} '
                      f'(git add -- <RESEARCH>)')
    elif len(research) > 1:
        errors.append('more than one file under .research/ changed: ' + ', '.join(research))
    for p in research:
        m = RESEARCH.match(p)
        if status[p] != 'A':
            errors.append(f'{p}: expected a new file, found git status {status[p]}')
        if not m or m.group(1) != day:
            errors.append(f'{p}: expected .research/chat-user-guide-{day}.md, or the same name with -2 or -3')
        if p != rel(work_order):
            errors.append(f'{p}: is not the --work-order file ({rel(work_order)})')

    # No page edit is permitted in the planning commit, including a date-only edit.
    # Checking the whole staged diff against base also catches already-committed edits.

    unstaged = [p for p in git('diff', '--name-only', '--', ROOT, *research).split('\n') if p]
    if unstaged:
        errors.append('changed but not staged: ' + ', '.join(unstaged))
    untracked = [p for p in git('ls-files', '--others', '--exclude-standard', '--', 'docs_v2').split('\n') if p]
    if untracked:
        errors.append('untracked under docs_v2/: ' + ', '.join(untracked))
    return len(pages), len(research)


def check_body(body, work_order, errors):
    found = headings(body)
    if found != BODY_SECTIONS:
        errors.append(f'found {found}, expected {BODY_SECTIONS}')
    if len(body) > BODY_LIMIT:
        errors.append(f'{len(body)} characters; GitHub allows {BODY_LIMIT:,}')
    path = rel(work_order)
    if path.startswith('.research/') and path not in body:
        errors.append(f'does not name the work order, {path}')
    errors += [f'{m.group(0)!r}' for m in ATTRIBUTION.finditer(body)]
    errors += [f'label command {m.group(0)!r}' for m in LABELS.finditer(body)]


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--work-order', required=True)
    ap.add_argument('--title')
    ap.add_argument('--body')
    ap.add_argument('--base')
    ap.add_argument('--date')
    ap.add_argument('--inventory')
    ap.add_argument('--windows', required=True)
    ap.add_argument('--ready', action='store_true')
    a = ap.parse_args()
    if a.ready and a.base:
        ap.error('--ready checks the completed work order; do not combine it with the planning --base check')
    for flag, path in (('--work-order', a.work_order), ('--body', a.body), ('--inventory', a.inventory),
                       ('--windows', a.windows)):
        if path and not os.path.isfile(path):
            print(f'FAIL files\n     {flag} {path} does not exist')
            sys.exit(1)
    text = open(a.work_order, encoding='utf-8').read()
    failed = False

    def report(name, errors, note=''):
        nonlocal failed
        if errors:
            failed = True
            print(f'FAIL {name}')
            for e in errors:
                print(f'     {e}')
        else:
            print(f'ok   {name}{note}')

    found = headings(text)
    report('sections', [] if found == SECTIONS else [f'found {found}, expected {SECTIONS}'])
    errs = []
    n = check_items(text, errs, check_targets=not a.ready)
    report('items', errs, f' ({n})')
    errs = []
    check_evidence(text, errs)
    report('evidence', errs)
    errs = []
    try:
        windows = json.load(open(a.windows, encoding='utf-8'))
    except json.JSONDecodeError as e:
        windows = None
        errs.append(f'invalid windows JSON: {e}')
    check_coverage(text, windows, errs, ready=a.ready)
    report('coverage', errs)
    bad = sorted({m.group(0) for m in PINNED.finditer(text) if not re.fullmatch(r'\d+\.\d+\.\d+', m.group(2))})
    report('links', [f'not pinned to an X.Y.Z tag: {b}' for b in bad])
    errs = [f'work order: {m.group(0)!r}' for m in ATTRIBUTION.finditer(text)]
    errs += [f'work order: label command {m.group(0)!r}' for m in LABELS.finditer(text)]
    if a.title is not None:
        if not a.title.startswith(TITLE_PREFIX):
            errs.append(f'title does not start with "{TITLE_PREFIX}"')
        errs += [f'title: {m.group(0)!r}' for m in ATTRIBUTION.finditer(a.title)]
    report('rules', errs, f' ({len(text)} characters)')
    if a.base:
        if not a.date:
            print('FAIL diff\n     --base needs --date')
            sys.exit(1)
        errs = []
        pages, added = check_diff(a.base, a.date, a.inventory, a.work_order, errs)
        report('diff', errs, f' ({pages} guide pages changed; {added} work order added)')
    if a.body:
        body = open(a.body, encoding='utf-8').read()
        errs = []
        check_body(body, a.work_order, errs)
        report('body', errs, f' ({len(body)} characters)')
    sys.exit(1 if failed else 0)


if __name__ == '__main__':
    main()
