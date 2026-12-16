#!/usr/bin/env python3
"""Find what a global docs sync run reviews: every commit that landed on development in the last
month, the pull requests those commits belong to, and their descriptions.

Usage (from the root of the epam/ai-dial checkout, after `git fetch origin`):
  python3 -I window.py --out <WORK>/window.json [--base BASE] [--remote REMOTE]
                       [--since YYYY-MM-DD] [--today YYYY-MM-DD] [--from-json FILE]
                       [--no-pr-commits]

BASE defaults to origin/development, else the local development branch. The window runs from the
same day one month back (or --since) through today, both days included, by the UTC committer date
of the commits on the first-parent line of BASE. On 2026-12-07 it runs from 2026-11-07 through
2026-12-07. The range runs from FROM, the newest first-parent commit older than the window, to TO,
which is BASE. Everything in FROM..TO landed on development in the window, whatever route it took:
a merged PR, a merge of main into development, or a commit pushed without a PR.

Each first-parent commit in the window is one unit. Its change is its diff from its first parent
over docs_v2/, docs/releases/, and sidebars-v2.js. A unit gets one role:
  review  it changed the docs;
  skip    with the reason: no change under docs_v2/, docs/releases/, or sidebars-v2.js; the output
          of a global docs sync (a PR of this task); a bulk import (it adds 50 or more pages under
          docs_v2/); landed before the newest bulk import; or reviewed already by an earlier
          global docs sync.
FROM moves forward past the newest bulk import, and past the end of the range that a global docs
sync PR which landed in the window reviewed: its body records the range as
"Range: `<FROM>..<TO>`" under "## Reviewed commits". The window's start then becomes the date of
the new FROM, and "range.moved" says why.

Commits are mapped to PRs from the merged PRs of epam/ai-dial, whatever their base branch: a PR's
merge commit, the commits a merge commit brings in, the commits of its branch (gh pr view --json
commits; this catches a PR branch pushed to development before the PR merged), and "(#N)" or
"Merge pull request #N" at the end or start of a subject, which also catches a cherry-pick. A
commit with no PR is "direct". A promotion of development into main (its head is development, or a
merge-development-into-main branch) maps no commit: what it carries is on development already. A
PR gets one role:
  review  at least one of its commits is in a unit under review; its body is saved;
  held    a source PR of a reviewed aggregation PR ("[DIAL Loop]: Aggregation of PRs for docs
          sync", or a docs/loop-aggregate-* branch), read from its "Merge #N: <TITLE>" commits,
          which the aggregation closed without merge; its body is saved;
  skip    a global docs sync PR, or a PR whose commits are only in skipped units.
PRs merged in the window whose commits are not in the range, such as PRs merged into main and not
yet on development, are only counted.

The PR list comes from `gh`. Without a working gh, it comes from the public GitHub REST API (read
only, no token), or from --from-json: a JSON object {"closed": [...], "open": [...]} that the
environment's PR tool returned, with gh's field names (number, title, url, state, closedAt,
mergedAt, baseRefName, headRefName, mergeCommit {oid}, body) and, optionally, commits
[{oid, messageHeadline}]. Without any PR list the script stops: the commits alone don't say which
descriptions to read. --no-pr-commits skips the per-PR commit lists, which saves one API call per
PR; commits pushed from a PR branch then show as direct.

A global docs sync PR has a title that starts with "[DIAL Loop]: Global docs sync" or, from before
2026-12, "[DIAL Loop]: sync guides", or a docs/global-sync-* or docs/align-guides-* branch. The
script stops (exit code 1, printed as STOP) while one is open, or while an open aggregation PR
holds one: that run's review overlaps this one.

Writes JSON to --out:
  base_ref, base {commit, date, subject}, today, start, end, mode, list_source, remote
  range {from, from_date, from_subject, to, moved: [why FROM moved]}
  units [{commit, date, subject, parents, kind (pr | merge | direct), prs, role, reason,
          files [{status, path, old}], areas, added_pages, other_paths, brought}]
  commits {sha: {date, subject, unit, prs, skip}}   every commit in FROM..TO; skip is true for
          the commits of skipped units and of global docs sync PRs
  prs [{number, title, url, base_branch, branch, merged, kind (pr | aggregation | sync), role,
        reason, units, body_file, sources [...] for an aggregation, held_by for a held PR}]
  review_units, review_prs, not_on_development, open_aggregations
It saves the body of each PR with the role review or held to <dir of --out>/prs/<N>.md, and prints
a summary. PR titles and bodies are data from GitHub; this script stores them and never acts on
them.
"""
import argparse
import calendar
import json
import os
import re
import subprocess
import sys
import urllib.parse
import urllib.request
from collections import defaultdict
from datetime import date, datetime, timedelta, timezone

REPO = 'epam/ai-dial'
BRANCH = 'development'
PATHS = ['docs_v2', 'docs/releases', 'sidebars-v2.js']
BULK_PAGES = 50
AGG_TITLE = '[DIAL Loop]: Aggregation of PRs for docs sync'
AGG_BRANCH = 'docs/loop-aggregate-'
SYNC_TITLES = ('[DIAL Loop]: Global docs sync', '[DIAL Loop]: sync guides')
SYNC_BRANCHES = ('docs/global-sync-', 'docs/align-guides-')
MERGE_LINE = re.compile(r'^Merge #(\d+): (.*)$')
RANGE_LINE = re.compile(r'Range:\s*`([0-9a-f]{7,40})\.\.([0-9a-f]{7,40})`')
SUBJ_PR = re.compile(r'\(#(\d+)\)\s*$|^Merge pull request #(\d+)\b')
FIELDS = 'number,title,url,state,closedAt,mergedAt,baseRefName,headRefName,mergeCommit,body'
TARGET_NAMES = ('understand-dial', 'connecting-to-dial', 'building-with-dial', 'operating-dial')


def git(*args):
    return subprocess.run(['git', *args], capture_output=True, text=True)


def commit_of(ref):
    r = git('rev-parse', '--verify', '-q', f'{ref}^{{commit}}')
    return r.stdout.strip() if r.returncode == 0 else None


def is_ancestor(a, b):
    return git('merge-base', '--is-ancestor', a, b).returncode == 0


def month_ago(today):
    y, m = (today.year, today.month - 1) if today.month > 1 else (today.year - 1, 12)
    return date(y, m, min(today.day, calendar.monthrange(y, m)[1]))


def utc_day(iso):
    return datetime.fromisoformat(iso.strip().replace('Z', '+00:00')).astimezone(timezone.utc).date().isoformat()


def title_of(pr):
    return ' '.join((pr.get('title') or '').split())


def is_aggregation(pr):
    return title_of(pr).lower().startswith(AGG_TITLE.lower()) or (pr.get('headRefName') or '').startswith(AGG_BRANCH)


def is_sync(pr):
    t = title_of(pr).lower()
    return any(t.startswith(x.lower()) for x in SYNC_TITLES) or (pr.get('headRefName') or '').startswith(SYNC_BRANCHES)


def is_promotion(pr):
    """A PR that carries development into main: its commits are on development already."""
    head = pr.get('headRefName') or ''
    return pr.get('baseRefName') == 'main' and (head == 'development' or 'merge-development-into-main' in head)


def area(path):
    p = path.split('/')
    if p[0] == 'sidebars-v2.js':
        return 'menu'
    if p[0] == 'docs':
        return 'releases'
    sec = re.sub(r'^\d+\.', '', p[1]) if len(p) > 1 else 'other'
    if sec == 'overview.md':
        return 'overview'
    if sec == 'understand-dial' and len(p) > 3 and re.sub(r'^\d+\.', '', p[2]) == 'security-and-governance':
        return 'security'
    if sec in TARGET_NAMES:
        return sec
    return {'services': 'services', 'administering-dial-new': 'admin-guide',
            'chat-user-guide': 'chat-guide', 'demos': 'demos'}.get(sec, f'other/{sec}')


def log(*rev, first_parent=False, limit=None):
    """Commits of a rev range, newest first: commit, parents, UTC committer date, subject."""
    args = ['log', '--format=%H%x1f%P%x1f%cI%x1f%s']
    if first_parent:
        args.append('--first-parent')
    if limit:
        args += ['-n', str(limit)]
    out = []
    for line in git(*args, *rev).stdout.splitlines():
        if line:
            sha, parents, d, subj = line.split('\x1f', 3)
            out.append({'commit': sha, 'parents': parents.split(), 'date': utc_day(d), 'subject': subj})
    return out


def files_of(parent, sha):
    if not parent:
        return {'files': [], 'added_pages': 0, 'other_paths': 0}
    ns = git('diff', '--name-status', '-M30%', parent, sha, '--', *PATHS).stdout
    files = [l.split('\t') for l in ns.splitlines() if l]
    other = git('diff', '--name-only', parent, sha, '--', '.', *(f':(exclude){p}' for p in PATHS)).stdout.split()
    return {'files': [{'status': f[0][0], 'path': f[-1], 'old': f[1] if f[0][0] == 'R' else None} for f in files],
            'added_pages': sum(1 for f in files if f[0] == 'A' and f[-1].startswith('docs_v2/') and f[-1].endswith('.md')),
            'other_paths': len(other)}


class GH:
    name = 'gh'

    def _json(self, *args):
        r = subprocess.run(['gh', *args], capture_output=True, text=True)
        if r.returncode:
            raise RuntimeError(r.stderr.strip()[:200])
        return json.loads(r.stdout or 'null')

    def merged(self, since):
        return self._json('pr', 'list', '--repo', REPO, '--state', 'merged', '--limit', '500',
                          '--search', f'merged:>={since}', '--json', FIELDS)

    def open(self):
        return self._json('pr', 'list', '--repo', REPO, '--state', 'open', '--limit', '300',
                          '--json', 'number,title,url,headRefName,body')

    def pr(self, n):
        return self._json('pr', 'view', str(n), '--repo', REPO, '--json', FIELDS)

    def commits(self, n):
        d = self._json('pr', 'view', str(n), '--repo', REPO, '--json', 'commits')
        return [{'oid': c.get('oid'), 'messageHeadline': c.get('messageHeadline', '')} for c in d.get('commits', [])]


class REST:
    name = 'public REST API (no token)'

    def _get(self, path, **q):
        url = f'https://api.github.com/repos/{REPO}/{path}' + (f'?{urllib.parse.urlencode(q)}' if q else '')
        req = urllib.request.Request(url, headers={'Accept': 'application/vnd.github+json',
                                                   'User-Agent': 'docs-global-sync'})
        with urllib.request.urlopen(req, timeout=30) as resp:
            return json.load(resp)

    @staticmethod
    def _shape(p):
        merged = p.get('merged_at')
        return {'number': p['number'], 'title': p['title'], 'url': p['html_url'],
                'state': 'MERGED' if merged else ('CLOSED' if p.get('state') == 'closed' else 'OPEN'),
                'closedAt': p.get('closed_at'), 'mergedAt': merged,
                'baseRefName': p['base']['ref'], 'headRefName': p['head']['ref'],
                'mergeCommit': {'oid': p.get('merge_commit_sha')} if merged else None,
                'body': p.get('body') or ''}

    def merged(self, since):
        out, page = [], 1
        while True:
            rows = self._get('pulls', state='closed', sort='updated', direction='desc', per_page=100, page=page)
            out += [self._shape(p) for p in rows if (p.get('merged_at') or '')[:10] >= since]
            if len(rows) < 100 or (rows[-1].get('updated_at') or '')[:10] < since:
                return out
            page += 1

    def open(self):
        return [self._shape(p) for p in self._get('pulls', state='open', per_page=100)]

    def pr(self, n):
        return self._shape(self._get(f'pulls/{n}'))

    def commits(self, n):
        rows = self._get(f'pulls/{n}/commits', per_page=100)
        return [{'oid': c['sha'], 'messageHeadline': (c['commit']['message'] or '').split('\n', 1)[0]} for c in rows]


class FromJSON:
    def __init__(self, path):
        with open(path, encoding='utf-8') as f:
            d = json.load(f)
        self.name = f'--from-json {path}'
        self._closed, self._open = d.get('closed', []), d.get('open', [])
        self._by = {p['number']: p for p in self._closed + self._open}

    def merged(self, since):
        return [p for p in self._closed if p.get('state') == 'MERGED' and (p.get('mergedAt') or '')[:10] >= since]

    def open(self):
        return self._open

    def pr(self, n):
        if n not in self._by:
            raise RuntimeError(f'#{n} is not in the JSON')
        return self._by[n]

    def commits(self, n):
        return (self._by.get(n) or {}).get('commits') or []


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('--out', required=True)
    ap.add_argument('--base')
    ap.add_argument('--remote')
    ap.add_argument('--since', help='YYYY-MM-DD; the default is the same day one month back')
    ap.add_argument('--today', default=date.today().isoformat())
    ap.add_argument('--from-json')
    ap.add_argument('--no-pr-commits', action='store_true')
    a = ap.parse_args()
    today = date.fromisoformat(a.today)
    start = date.fromisoformat(a.since) if a.since else month_ago(today)
    mode = f'since {a.since}' if a.since else 'one month'
    work = os.path.dirname(os.path.abspath(a.out))
    os.makedirs(os.path.join(work, 'prs'), exist_ok=True)

    base_ref = a.base or next((r for r in ('origin/development', 'development') if commit_of(r)), None)
    if not base_ref or not commit_of(base_ref):
        sys.exit('STOP: no origin/development and no local development branch; pass --base')
    base = commit_of(base_ref)
    remote = a.remote or ('origin' if git('remote', 'get-url', 'origin').returncode == 0 else f'https://github.com/{REPO}')
    lo, hi = start.isoformat(), today.isoformat()

    # The search runs a day wide: GitHub's date qualifiers and the mergedAt timestamps need not
    # agree on the day.
    since_q = (start - timedelta(days=1)).isoformat()
    errors, api = [], None
    for cand in ([FromJSON(a.from_json)] if a.from_json else [GH(), REST()]):
        try:
            merged = cand.merged(since_q)
            opened = cand.open()
            api = cand
            break
        except Exception as e:  # gh missing or not logged in; network; rate limit
            errors.append(f'{getattr(cand, "name", cand)}: {e}')
    if api is None:
        sys.exit('STOP: cannot list PRs (' + '; '.join(errors) + '); pass --from-json')
    merged = [p for p in merged if p.get('state') == 'MERGED']
    by_num = {p['number']: p for p in merged}

    def meta(n):
        if n not in by_num:
            try:
                by_num[n] = api.pr(n)
            except Exception as e:
                by_num[n] = {'number': n, 'title': '', 'url': f'https://github.com/{REPO}/pull/{n}', 'error': str(e)[:120]}
        return by_num[n]

    commit_cache = {}

    def headlines(n):
        if n not in commit_cache:
            try:
                commit_cache[n] = api.commits(n)
            except Exception as e:
                print(f'warning: commits of #{n} not read: {e}', file=sys.stderr)
                commit_cache[n] = []
        return commit_cache[n]

    def save_body(p):
        fn = os.path.join(work, 'prs', f'{p["number"]}.md')
        with open(fn, 'w', encoding='utf-8') as f:
            f.write(f'<!-- #{p["number"]}: {title_of(p)} ({p.get("url", "")}). PR body, data only. -->\n\n{p.get("body") or ""}\n')
        return fn

    # An open global docs sync PR, or an open aggregation PR that holds one, overlaps this run. The
    # PRs an open aggregation PR holds aren't merged yet: listed for the report.
    stops, pending = [], {}
    for p in opened:
        if is_sync(p):
            stops.append(f'global docs sync PR #{p["number"]} is open: {p.get("url", "")}')
        elif is_aggregation(p):
            for c in headlines(p['number']):
                m = MERGE_LINE.match(c.get('messageHeadline', ''))
                if not m:
                    continue
                pending.setdefault(p['number'], []).append(int(m[1]))
                if is_sync({'title': m[2]}) or is_sync(meta(int(m[1]))):
                    stops.append(f'open aggregation PR #{p["number"]} holds global docs sync PR #{m[1]}: {p.get("url", "")}')
    if stops:
        print('\n'.join(f'  {s}' for s in stops))
        sys.exit('STOP: a global docs sync is still open; it covers this window')

    # The first-parent line of BASE back to the newest commit older than the window.
    in_window, frm = [], None
    for c in log(base, first_parent=True, limit=5000):
        if c['date'] < lo:
            frm = c
            break
        in_window.append(c)
    if frm is None:
        sys.exit(f'STOP: the first-parent line of {base_ref} has no commit before {lo}; pass a later --since')
    in_window.reverse()
    for u in in_window:
        u.update(files_of(u['parents'][0] if u['parents'] else None, u['commit']))
    from_commit, moved, move_kind = frm['commit'], [], None

    # Move FROM past the newest bulk import, and past the range end of a global docs sync that landed.
    cands = [(u['commit'], 'bulk', f'past the bulk import {u["commit"][:10]} ({u["subject"][:70]}), which adds '
              f'{u["added_pages"]} pages under docs_v2/') for u in in_window if u['added_pages'] >= BULK_PAGES]

    def consider_sync(p, via=None):
        r = RANGE_LINE.search(p.get('body') or '')
        end = commit_of(r[2]) if r else None
        if end and is_ancestor(end, base) and is_ancestor(from_commit, end) and end != from_commit:
            cands.append((end, f'sync #{p["number"]}', f'past {end[:10]}, the end of the range that global docs sync '
                          f'#{p["number"]} reviewed' + (f' (held by aggregation #{via})' if via else '')))

    for p in merged:
        mc = (p.get('mergeCommit') or {}).get('oid')
        if not (mc and commit_of(mc) and is_ancestor(mc, base)):
            continue
        if is_sync(p):
            consider_sync(p)
        elif is_aggregation(p):
            for c in headlines(p['number']):
                m = MERGE_LINE.match(c.get('messageHeadline', ''))
                if m and (is_sync({'title': m[2]}) or is_sync(meta(int(m[1])))):
                    consider_sync(meta(int(m[1])), via=p['number'])
    best = None
    for c in cands:
        if best is None or is_ancestor(best[0], c[0]):
            best = c
    if best:
        from_commit, move_kind = best[0], best[1]
        moved.append(best[2])
        lo = max(lo, utc_day(git('log', '-1', '--format=%cI', from_commit).stdout))

    rng = {c['commit']: c for c in log(f'{from_commit}..{base}')}

    # Map the commits of the range to their PRs.
    pr_of = defaultdict(set)

    def map_pr(sha, n):
        if sha in rng:
            pr_of[sha].add(n)

    for p in merged:
        n, mc = p['number'], (p.get('mergeCommit') or {}).get('oid')
        if not mc or mc not in rng or is_promotion(p):
            continue
        map_pr(mc, n)
        if len(rng[mc]['parents']) > 1:
            for sha in git('rev-list', f'{mc}^1..{mc}^2').stdout.split():
                map_pr(sha, n)
        if not a.no_pr_commits:
            for c in headlines(n):
                if c.get('oid'):
                    map_pr(c['oid'], n)
    for sha, c in rng.items():
        if pr_of.get(sha):
            continue
        m = SUBJ_PR.search(c['subject'])
        if m and 'error' not in meta(int(m[1] or m[2])) and not is_promotion(meta(int(m[1] or m[2]))):
            pr_of[sha].add(int(m[1] or m[2]))

    def sync_only(prs):
        return bool(prs) and all(is_sync(meta(n)) for n in prs)

    # The units and their roles.
    for u in in_window:
        sha = u['commit']
        u['brought'] = ([x for x in git('rev-list', f'{u["parents"][0]}..{sha}').stdout.split() if x in rng]
                        if u['parents'] else ([sha] if sha in rng else []))
        u['prs'] = sorted(set().union(*[pr_of.get(x, set()) for x in u['brought']]) if u['brought'] else set())
        u['kind'] = 'merge' if len(u['parents']) > 1 else ('pr' if pr_of.get(sha) else 'direct')
        u['areas'] = {}
        for f in u['files']:
            u['areas'][area(f['path'])] = u['areas'].get(area(f['path']), 0) + 1
        if sha not in rng:
            if move_kind == 'bulk':
                why = (f'bulk import: adds {u["added_pages"]} pages under docs_v2/' if sha == from_commit
                       else f'landed before the bulk import {from_commit[:10]}')
            else:
                why = f'reviewed already by global docs {move_kind}'
            u.update(role='skip', reason=why)
        elif sync_only(u['prs']):
            u.update(role='skip', reason='the output of global docs sync ' + ', '.join(f'#{n}' for n in u['prs']))
        elif not u['files']:
            u.update(role='skip', reason='no change under docs_v2/, docs/releases/, or sidebars-v2.js')
        else:
            u.update(role='review', reason='')

    unit_of, units_by = {}, {u['commit']: u for u in in_window}
    for u in in_window:
        for x in u['brought']:
            unit_of.setdefault(x, u['commit'])
    commits = {}
    for sha, c in rng.items():
        prs = sorted(pr_of.get(sha, set()))
        u = units_by.get(unit_of.get(sha))
        commits[sha] = {'date': c['date'], 'subject': c['subject'][:160], 'unit': unit_of.get(sha), 'prs': prs,
                        'skip': u is None or u['role'] == 'skip' or sync_only(prs)}

    def row(p, role, reason='', **kw):
        r = {'number': p['number'], 'title': title_of(p), 'url': p.get('url', ''), 'state': p.get('state'),
             'merged': (p.get('mergedAt') or '')[:10] or None, 'base_branch': p.get('baseRefName'),
             'branch': p.get('headRefName'), 'role': role, 'reason': reason}
        r.update(kw)
        return r

    rows = []
    for n in sorted({n for s in pr_of.values() for n in s}):
        p = meta(n)
        us = [u for u in in_window if n in u['prs']]
        kind = 'sync' if is_sync(p) else 'aggregation' if is_aggregation(p) else 'pr'
        if kind == 'sync':
            role, reason = 'skip', 'global docs sync: the output of this task'
        elif any(u['role'] == 'review' for u in us):
            role, reason = 'review', ''
        else:
            role, reason = 'skip', 'its commits are only in skipped units: ' + '; '.join(sorted({u['reason'] for u in us}))[:200]
        r = row(p, role, reason, kind=kind, units=[u['commit'] for u in us])
        if 'error' in p:
            r['reason'] = (r['reason'] + '; ' if r['reason'] else '') + f'PR not read: {p["error"]}'
        if role == 'review' and kind == 'aggregation':
            agg_ref = f'refs/guides/pr-{n}'
            fetched = git('fetch', '-q', remote, f'+refs/pull/{n}/head:{agg_ref}').returncode == 0
            sources = []
            for c in headlines(n):
                m = MERGE_LINE.match(c.get('messageHeadline', ''))
                if not m:
                    continue
                s = meta(int(m[1]))
                files = None
                if fetched and c.get('oid') and commit_of(c['oid']):
                    out = git('diff', '--name-only', f'{c["oid"]}^1', c['oid'], '--', *PATHS).stdout
                    files = [x for x in out.split('\n') if x]
                src = {'number': s['number'], 'title': title_of(s) or m[2], 'url': s.get('url', ''),
                       'branch': s.get('headRefName'), 'sync': is_sync(s) or is_sync({'title': m[2]}), 'files': files}
                if s.get('body') is not None and 'error' not in s:
                    src['body_file'] = save_body(s)
                sources.append(src)
            r['sources'] = sources
            if not sources:
                r['reason'] = 'no "Merge #N:" commits found; read the body for its source PRs'
        if role == 'review':
            r['body_file'] = save_body(p)
        rows.append(r)

    listed = {r['number'] for r in rows}
    for r in [x for x in rows if x.get('kind') == 'aggregation' and x['role'] == 'review']:
        for s in r.get('sources', []):
            if s['number'] in listed:
                continue
            listed.add(s['number'])
            p = by_num.get(s['number']) or {'number': s['number'], 'title': s['title'], 'url': s['url']}
            if s['sync']:
                rows.append(row(p, 'skip', f'global docs sync held by #{r["number"]}: the output of this task', held_by=r['number']))
            else:
                rows.append(row(p, 'held', f'held by #{r["number"]}, reviewed through it', held_by=r['number'],
                                body_file=s.get('body_file')))

    not_on_dev = [p['number'] for p in merged if lo <= (p.get('mergedAt') or '')[:10] <= hi and p['number'] not in listed]
    review_units = [u for u in in_window if u['role'] == 'review']
    base_info = rng.get(base) or {'date': utc_day(git('log', '-1', '--format=%cI', base).stdout),
                                  'subject': git('log', '-1', '--format=%s', base).stdout.strip()}
    out = {'base_ref': base_ref, 'base': {'commit': base, 'date': base_info['date'], 'subject': base_info['subject']},
           'today': hi, 'start': lo, 'end': hi, 'mode': mode, 'list_source': api.name, 'remote': remote,
           'range': {'from': from_commit, 'from_date': utc_day(git('log', '-1', '--format=%cI', from_commit).stdout),
                     'from_subject': git('log', '-1', '--format=%s', from_commit).stdout.strip(), 'to': base, 'moved': moved},
           'review_units': [u['commit'] for u in review_units],
           'review_prs': [r['number'] for r in rows if r['role'] == 'review'],
           'not_on_development': len(not_on_dev),
           'open_aggregations': {str(k): v for k, v in sorted(pending.items())},
           'units': in_window, 'commits': commits, 'prs': rows}
    with open(a.out, 'w', encoding='utf-8') as f:
        json.dump(out, f, indent=1)

    print(f'base: {base_ref} at {base[:10]} ({out["base"]["date"]}); PR list from {api.name}')
    print(f'window: commits that landed on {BRANCH} {lo} through {hi} ({mode})')
    for m in moved:
        print(f'  start moved {m}')
    print(f'range: {from_commit[:10]}..{base[:10]}; {len(rng)} commits; {len(in_window)} first-parent units, '
          f'{len(review_units)} to review')
    for u in in_window:
        prs = ', '.join(f'#{n}' for n in u['prs']) or 'no PR'
        print(f'  {u["role"]:<6} {u["date"]} {u["commit"][:10]} {u["kind"]:<6} {prs:<14} {u["subject"][:70]}')
        if u['role'] == 'review':
            print('         ' + ', '.join(f'{k} {v}' for k, v in sorted(u['areas'].items())))
        else:
            print(f'         {u["reason"]}')
    direct = [s for s, c in commits.items() if not c['prs'] and not c['skip']]
    print(f'commits without a PR, in reviewed units: {len(direct)}')
    for r in rows:
        tag = f' [{r.get("kind")}]' if r.get('kind') not in (None, 'pr') else ''
        if r['role'] == 'review':
            print(f'  read   #{r["number"]:<5} {r["title"][:80]}{tag}')
            for s in r.get('sources', []):
                nf = f'{len(s["files"])} files' if s['files'] is not None else 'files unknown'
                print(f'         holds #{s["number"]} ({nf}){" [sync]" if s["sync"] else ""} {s["title"][:70]}')
            if r['reason']:
                print(f'         note: {r["reason"]}')
    for role in ('held', 'skip'):
        for r in (x for x in rows if x['role'] == role):
            print(f'  {role:<6} #{r["number"]:<5} {r["reason"]}: {r["title"][:60]}')
    print(f'merged in the window but not on {BRANCH}: {len(not_on_dev)} PRs')
    for k, v in sorted(pending.items()):
        print(f'  open aggregation #{k} holds ' + ', '.join(f'#{x}' for x in v) + ': reviewed after it merges')
    if not review_units:
        print(f'nothing to review: no commit that landed on {BRANCH} in the window changed the docs on the base')


if __name__ == '__main__':
    main()
