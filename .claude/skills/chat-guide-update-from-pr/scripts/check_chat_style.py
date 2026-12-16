"""Scoped, read-only Chat Markdown checks. Standard library only; no MDX rendering.

Usage:
  python -B -I check_chat_style.py [--baseline PRE_EDIT_COMMIT] PAGE.md ...
  python -B -I check_chat_style.py --self-test

Only explicitly named pages under docs_v2/8.chat-user-guide are read. Matching
baseline diagnostics are inherited, not permission for cleanup. Exit 1 for new
errors, 2 for input/baseline failures, 0 otherwise. Warnings require human review.
"""
import argparse
from collections import Counter
from dataclasses import dataclass
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from urllib.parse import unquote, urlsplit
from unittest.mock import patch

REPO_ROOT = Path(__file__).resolve().parents[4]
GUIDE = Path('docs_v2/8.chat-user-guide')
TYPES = {'note', 'tip', 'info', 'warning', 'danger'}
FENCE = re.compile(r'^\s*(`{3,}|~{3,})(.*)$')
HEADING = re.compile(r'^(#{1,6})\s+(.+)$')
OPEN = re.compile(r'^\s*(:{3,})([A-Za-z][\w-]*)(?:\[([^\]]*)\])?\s*$')
CLOSE = re.compile(r'^\s*(:{3,})\s*$')
LINK = re.compile(r'(!?)\[([^\]]*)\]\(([^\s)]+)(?:\s+"[^\"]*")?\)')
IMAGE = re.compile(r'^\s*!\[[^\]]*\]\([^)]+\)\s*$')
ALERT = re.compile(r'^\s*>\s*\[!(?:NOTE|TIP|INFO|WARNING|CAUTION|IMPORTANT|DANGER)\]', re.I)
BAD_CLOSING = {'next steps', 'related tasks', 'related pages', 'related troubleshooting'}
TARGET_CHECKS = {'missing-target', 'outside-repo-link', 'anchor-review'}


@dataclass
class Finding:
    line: int
    severity: str
    code: str
    message: str
    snippet: str

    @property
    def key(self):
        # Text-based identity survives line shifts; counts preserve repeated new violations.
        return self.code, self.snippet


def plain(value):
    return re.sub(r'[*`_]', '', value).strip()


def prior(lines, index):
    for i in range(index - 1, -1, -1):
        if lines[i].strip():
            return lines[i].strip()
    return ''


def is_context(line):
    return bool(line) and not (line.startswith(('#', '|', ':::')) or IMAGE.match(line) or
                               re.fullmatch(r'\*\*[^*]+\*\*:?', line) or line.startswith('<!--'))


def cell_values(line):
    return [v.strip() for v in re.split(r'(?<!\\)\|', line.strip().strip('|'))]


def table_separator(line):
    cells = cell_values(line)
    return len(cells) >= 2 and all(re.fullmatch(r':?-{3,}:?', c) for c in cells)


def markdown_anchors(text):
    """Common heading/explicit IDs only; an absent heuristic match is a warning."""
    anchors, counts, fence = set(), Counter(), None
    for line in text.splitlines():
        match = FENCE.match(line)
        if fence:
            if match and match.group(1)[0] == fence[0] and len(match.group(1)) >= len(fence) and not match.group(2).strip():
                fence = None
            continue
        if match:
            fence = match.group(1)
            continue
        heading = HEADING.match(line)
        if heading:
            value = heading.group(2)
            explicit = re.search(r'\{#([^}]+)\}\s*$', value)
            if explicit:
                anchors.add(explicit.group(1))
            else:
                value = re.sub(r'\[([^\]]+)\]\([^)]+\)', r'\1', value)
                value = re.sub(r'<[^>]+>', '', value)
                slug = re.sub(r'[^\w\s-]', '', value.lower())
                slug = re.sub(r'\s', '-', slug.strip())
                suffix = counts[slug]
                anchors.add(slug + (f'-{suffix}' if suffix else ''))
                counts[slug] += 1
        anchors.update(re.findall(r'\bid=[\"\']([^\"\']+)[\"\']', line))
    return anchors


def analyze(path, text, repo_root, check_targets=True, target_cache=None):
    lines, findings = text.splitlines(), []
    target_cache = {} if target_cache is None else target_cache

    def add(index, code, message, severity='error'):
        snippet = lines[index].strip() if 0 <= index < len(lines) else ''
        findings.append(Finding(index + 1, severity, code, message, snippet))

    start = 0
    if not lines or lines[0] != '---':
        add(0, 'frontmatter', 'Missing frontmatter.')
    else:
        end = next((i for i in range(1, len(lines)) if lines[i] == '---'), None)
        if end is None:
            add(0, 'frontmatter', 'Unclosed frontmatter.')
            return findings
        fields = {}
        for i in range(1, end):
            match = re.match(r'^([\w_]+):\s*(.*?)\s*$', lines[i])
            if match:
                fields[match.group(1)] = match.group(2).strip('\"\'')
        for field, expected in (('type', 'user-guide'), ('persona', 'end-user'), ('component', 'chat')):
            if fields.get(field) != expected:
                add(0, 'frontmatter-' + field, f'{field} must be {expected}; do not change policy silently.')
        for field in ('title', 'owner'):
            if not fields.get(field):
                add(0, 'frontmatter-' + field, f'Missing {field}.')
        if not fields.get('last_verified'):
            add(0, 'verification-date', 'Verification date absent; do not invent it.', 'warning')
        elif not re.fullmatch(r'\d{4}-\d{2}-\d{2}', fields['last_verified']):
            add(0, 'verification-date', 'Verification date must use YYYY-MM-DD.')
        start = end + 1

    fence, fence_start, callouts = None, None, []
    titles, headings, table, after_reading, reading_links = 0, [], None, False, 0
    last_image = False
    for index in range(start, len(lines)):
        line, stripped = lines[index], lines[index].strip()
        match = FENCE.match(line)
        if fence:
            if match and match.group(1)[0] == fence[0] and len(match.group(1)) >= len(fence) and not match.group(2).strip():
                fence = None
            continue
        if match:
            fence, fence_start = match.group(1), index
            if not match.group(2).strip():
                add(index, 'code-language', 'Code fence needs a language, including text for plain examples.')
            last_image = False
            continue
        opening, closing = OPEN.match(line), CLOSE.match(line)
        if opening:
            if opening.group(2) not in TYPES:
                add(index, 'callout-type', 'Use note, tip, info, warning, or danger; Caution is a warning title.')
            if index + 1 >= len(lines) or lines[index + 1].strip():
                add(index, 'callout-body-spacing', 'Add a blank line after the opening directive.')
            if index > start and lines[index - 1].strip():
                add(index, 'callout-boundary-spacing', 'Separate the callout from preceding content with a blank line.')
            callouts.append((opening.group(1), index))
            table, last_image = None, False
            continue
        if closing:
            if not callouts:
                add(index, 'callout-close', 'Closing directive has no opener.')
            else:
                marker, _ = callouts.pop()
                if marker != closing.group(1):
                    add(index, 'callout-close', 'Use matching opening and closing colon counts.')
            if index and lines[index - 1].strip():
                add(index, 'callout-body-spacing', 'Add a blank line before the closing directive.')
            if index + 1 < len(lines) and lines[index + 1].strip():
                add(index, 'callout-boundary-spacing', 'Separate the callout from following content with a blank line.')
            continue
        if stripped.startswith(':::'):
            add(index, 'callout-syntax', 'Malformed Docusaurus directive.')
        if ALERT.match(line) or re.match(r'^\s*\*\*(?:Note|Tip|Info|Warning|Caution|Danger)\*\*:?(?:\s|$)', line):
            add(index, 'callout-format', 'Use a Docusaurus callout, not a GitHub alert or bold-label substitute.')
        heading = HEADING.match(line)
        if heading:
            level, name = len(heading.group(1)), heading.group(2).strip()
            titles += level == 1
            headings = [(lv, h) for lv, h in headings if lv < level] + [(level, name)]
            if level > 4:
                add(index, 'heading-depth', 'H5/H6 are beyond the Chat TOC; propose a bounded reorganization.')
            if level == 2:
                if after_reading:
                    add(index, 'closing-section', 'Further reading must be the final main section.')
                if name.lower() in BAD_CLOSING:
                    add(index, 'closing-name', 'Use one optional Further reading block, not this closing section.')
                if name == 'Further reading':
                    after_reading = True
                    if path.name == '0.index.md':
                        add(index, 'index-reading', 'Index pages have no Further reading block.')
            next_line = next((v.strip() for v in lines[index + 1:] if v.strip()), '')
            if name != 'Further reading' and not is_context(next_line):
                add(index, 'heading-context', 'Add useful context after the heading, not a label restatement.', 'warning')
            table, last_image = None, False
            continue
        if stripped.startswith('|'):
            if index + 1 < len(lines) and table_separator(lines[index + 1]):
                table = [plain(v).lower() for v in cell_values(line)]
                if not is_context(prior(lines, index)):
                    add(index, 'table-introduction', 'Introduce the table with its specific screen/form/menu context.', 'warning')
                if table and table[0] == 'field' and any(re.search(r'\bcreate\b', h, re.I) for _, h in headings) and 'required' not in table:
                    add(index, 'creation-required', 'Creation field table needs Required; unknown states must be flagged.')
                last_image = False
                continue
            if table and not table_separator(line):
                cells = cell_values(line)
                if len(cells) != len(table):
                    add(index, 'table-columns', 'Row column count differs from the header; check escaped pipes.')
                if cells and table[0] in ('field', 'control', 'setting', 'action', 'option', 'column'):
                    if not re.match(r'^(?:\*\*.+\*\*|`.+`)', cells[0]):
                        add(index, 'table-name', 'Bold UI names in the first column, or use code font for identifiers.', 'warning')
                for column in ('required', 'editable'):
                    if column in table and table.index(column) < len(cells):
                        value = plain(cells[table.index(column)]).lower()
                        if value not in ('yes', 'no', 'conditional', 'not applicable'):
                            add(index, 'table-status', f'{column} needs a known status, not a blank, dash, or invented value.')
                if re.search(r'<br\s*/?>', line, re.I):
                    add(index, 'table-list', 'Line breaks are not real lists; review cell states and rendering.', 'warning')
            continue
        if stripped:
            table = None
        if re.match(r'^\s*1\.\s+', line) and not is_context(prior(lines, index)):
            add(index, 'procedure-introduction', 'Introduce this ordered procedure with its task.', 'warning')
        image_line = bool(IMAGE.match(line))
        if image_line and last_image:
            add(index, 'consecutive-images', 'Separate images with meaningful explanation or steps.', 'warning')
        if image_line:
            last_image = True
        elif stripped and not stripped.startswith('<!--'):
            last_image = False
        for link in LINK.finditer(line):
            image, label, target = bool(link.group(1)), link.group(2), link.group(3)
            if after_reading and not image:
                reading_links += 1
            parsed = urlsplit(target)
            if parsed.scheme or parsed.netloc:
                if parsed.netloc == 'docs.dialx.ai' and not image:
                    add(index, 'external-doc-link', 'Use the current relative .md page, not an external docs-site URL.', 'warning')
                continue
            if parsed.path.startswith('/'):
                add(index, 'absolute-link', 'Internal doc links must be relative, not root routes.')
                continue
            if image and not label.strip():
                add(index, 'image-alt', 'Use descriptive alt text for the actual image.', 'warning')
            if not image and parsed.path and not Path(parsed.path).suffix:
                add(index, 'doc-extension', 'Doc links need the .md extension and numeric filename prefix.')
            if not image and parsed.path.endswith('.md'):
                segments = Path(unquote(parsed.path)).parts
                if any(s not in ('.', '..') and not re.match(r'^\d+\.', s) for s in segments):
                    add(index, 'numeric-link', 'Keep the numeric prefixes in relative doc links.', 'warning')
            if check_targets:
                destination = (path.parent / unquote(parsed.path)).resolve() if parsed.path else path.resolve()
                if not destination.is_relative_to(repo_root.resolve()):
                    add(index, 'outside-repo-link', 'Local target escapes the repository; it was not read.')
                elif not destination.is_file():
                    add(index, 'missing-target', f'Local target does not exist: {target}')
                elif parsed.fragment and destination.suffix == '.md':
                    if destination not in target_cache:
                        target_cache[destination] = markdown_anchors(text if destination == path.resolve() else destination.read_text(encoding='utf-8'))
                    if unquote(parsed.fragment) not in target_cache[destination]:
                        add(index, 'anchor-review', f'Anchor not matched by the lightweight scan: {target}; verify Docusaurus rendering.', 'warning')
        prose = re.sub(r'`[^`]*`|\*\*.*?\*\*', '', line)
        # The closing-link separator is formatting, not an em-dash prose aside.
        if after_reading and re.match(r'^\s*-\s+\[[^\]]+\]\([^)]+\)\s+—', line):
            prose = prose.replace('—', '', 1)
        if re.search(r'\b(?:simply|just|easily|cutting-edge|best-in-class)\b|\bin minutes\b', prose, re.I):
            add(index, 'prose-review', 'Review marketing or unnecessary qualifiers; do not alter exact UI text.', 'warning')
        if '—' in prose:
            add(index, 'punctuation-review', 'Avoid em dashes in new prose; preserve exact labels and inherited scope.', 'warning')
    if titles != 1:
        add(start, 'page-title', f'Expected one H1, found {titles}.')
    if fence:
        add(fence_start, 'code-fence', 'Unclosed code fence.')
    for _, index in callouts:
        add(index, 'callout-open', 'Unclosed callout.')
    if after_reading and not 2 <= reading_links <= 6:
        add(start, 'reading-count', f'Further reading needs 2–6 relevant links, found {reading_links}.')
    return findings


def classify(current, baseline):
    remaining = Counter(f.key for f in baseline)
    result = []
    for finding in current:
        inherited = remaining[finding.key] > 0
        if inherited:
            remaining[finding.key] -= 1
        result.append((finding, inherited))
    return result


def baseline_text(repo_root, ref, path):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9_./-]*', ref):
        raise ValueError('Use an explicit pre-edit commit or simple ref, not a revision expression or option.')
    relative = path.resolve().relative_to(repo_root.resolve()).as_posix()
    result = subprocess.run(['git', 'show', f'{ref}:{relative}'], cwd=repo_root, capture_output=True,
                            text=True, encoding='utf-8', errors='replace')
    if result.returncode:
        raise ValueError(f'Cannot read baseline {ref}:{relative}; do not assume it is a new page. Omit --baseline for an approved new page.')
    return result.stdout


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('pages', nargs='*')
    parser.add_argument('--repo-root', type=Path, default=REPO_ROOT)
    parser.add_argument('--baseline')
    parser.add_argument('--max-findings', type=int, default=30)
    parser.add_argument('--self-test', action='store_true')
    args = parser.parse_args()
    if args.self_test:
        if args.pages or args.baseline:
            parser.error('--self-test does not read guide pages or git baselines')
        suite = unittest.defaultTestLoader.loadTestsFromTestCase(StyleTests)
        return 0 if unittest.TextTestRunner(verbosity=2).run(suite).wasSuccessful() else 1
    if not args.pages:
        parser.error('Name only the approved Chat .md pages; there is no automatic whole-guide sweep.')
    if args.max_findings < 1:
        parser.error('--max-findings must be positive; it limits output, not checks')
    root, guide = args.repo_root.resolve(), (args.repo_root / GUIDE).resolve()
    rows, cache = [], {}
    try:
        for name in dict.fromkeys(args.pages):
            path = Path(name)
            path = path.resolve() if path.is_absolute() else (root / path).resolve()
            if not path.is_relative_to(guide) or path.suffix != '.md' or not path.is_file():
                raise ValueError(f'Not an existing approved Chat page: {name}')
            current = analyze(path, path.read_text(encoding='utf-8'), root, target_cache=cache)
            old = analyze(path, baseline_text(root, args.baseline, path), root, check_targets=False) if args.baseline else []
            rows.extend((path.relative_to(root), finding, inherited) for finding, inherited in classify(current, old))
    except (OSError, ValueError) as error:
        print(f'ERROR input: {error}')
        return 2
    for path, finding, inherited in rows[:args.max_findings]:
        state = 'existing' if inherited else 'current' if finding.code in TARGET_CHECKS else 'new'
        print(f'{path}:{finding.line}: {state} {finding.severity} '
              f'[{finding.code}] {finding.message}')
    if len(rows) > args.max_findings:
        print(f'{len(rows) - args.max_findings} additional findings omitted from display; all were checked.')
    errors = sum(f.severity == 'error' and not inherited and f.code not in TARGET_CHECKS for _, f, inherited in rows)
    target_errors = sum(f.severity == 'error' and f.code in TARGET_CHECKS for _, f, _ in rows)
    warnings = sum(f.severity == 'warning' and not inherited for _, f, inherited in rows)
    existing = sum(inherited for _, _, inherited in rows)
    print(f'{len(args.pages)} requested page(s): {errors} new style error(s), {target_errors} current target error(s), '
          f'{warnings} current/new warning(s), {existing} inherited finding(s).')
    print('Read-only scan; MDX rendering, live UI, and the docs build were not verified. '
          'Target checks use the current tree, not the historical baseline tree. Review inherited issues without automatic cleanup.')
    return 1 if errors or target_errors else 0


class StyleTests(unittest.TestCase):
    """Synthetic Markdown tests, not rendered UI or model-quality evaluations."""
    HEADER = ('---\ntitle: "Synthetic page"\ntype: user-guide\npersona: end-user\n'
              'component: chat\nlast_verified: 2026-11-27\nowner: "test"\n---\n\n# Synthetic page\n\nA factual introduction.\n\n')

    def scan(self, body, filename='1.synthetic.md', targets=False):
        root = Path(tempfile.gettempdir()) / 'synthetic-chat-style-tests'
        return analyze(root / GUIDE / filename, self.HEADER + body, root, check_targets=targets)

    def codes(self, body, **kwargs):
        return {f.code for f in self.scan(body, **kwargs)}

    def test_supported_callout_and_spacing(self):
        self.assertEqual(self.scan(':::warning[File changes]\n\nA verified risk and action.\n\n:::\n'), [])

    def test_callout_spacing(self):
        self.assertIn('callout-body-spacing', self.codes(':::note\nMissing spacing.\n:::\n'))

    def test_unsupported_type_and_unclosed_callout(self):
        codes = self.codes(':::caution\n\nSynthetic content.\n')
        self.assertTrue({'callout-type', 'callout-open'} <= codes)

    def test_github_and_bold_callouts(self):
        self.assertIn('callout-format', self.codes('> [!NOTE]\n> Synthetic note.\n'))
        self.assertIn('callout-format', self.codes('**Warning**\n> Synthetic note.\n'))

    def test_examples_inside_fences_are_ignored(self):
        self.assertEqual(self.scan('```markdown\n:::caution\n##### An example\n```\n'), [])

    def test_code_language_and_unclosed_fence(self):
        self.assertTrue({'code-language', 'code-fence'} <= self.codes('```\nSynthetic content\n'))

    def test_heading_depth(self):
        self.assertIn('heading-depth', self.codes('##### Too deep\n\nSynthetic context.\n'))

    def test_introduced_procedure_and_table(self):
        body = ('## Create a project\n\nTo create a project:\n\n1. Select the control.\n2. Save the value.\n\n'
                'The form contains these fields:\n\n| Field | Required | Description |\n|---|---|---|\n'
                '| **Name** | Yes | Identifies the project. |\n')
        self.assertEqual(self.scan(body), [])

    def test_table_required_and_unknown_status(self):
        body = ('## Create a project\n\nThe form has these fields:\n\n| Field | Required | Description |\n|---|---|---|\n'
                '| **Name** | - | Synthetic description. |\n')
        self.assertIn('table-status', self.codes(body))
        self.assertIn('creation-required', self.codes(body.replace(' | Required', '').replace('|---|---|---|', '|---|---|').replace(' | -', '')))

    def test_index_and_closing_links(self):
        body = '## Further reading\n\n- [One](./2.other.md)\n- [Two](./3.other.md)\n'
        self.assertIn('index-reading', self.codes(body, filename='0.index.md'))
        self.assertIn('closing-name', self.codes('## Next steps\n\nSynthetic context.\n'))

    def test_absolute_link_and_missing_extension(self):
        self.assertIn('absolute-link', self.codes('[Page](/chat/thing)\n'))
        self.assertIn('doc-extension', self.codes('[Page](./thing)\n'))

    def test_consecutive_images(self):
        self.assertIn('consecutive-images', self.codes('![One](img/one.png)\n\n![Two](img/two.png)\n'))

    def test_target_and_anchor_checks(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            directory = root / GUIDE
            directory.mkdir(parents=True)
            target = directory / '2.other.md'
            target.write_text('# Other\n\n## Known heading\n', encoding='utf-8')
            page = directory / '1.synthetic.md'
            findings = analyze(page, self.HEADER + '[Known](./2.other.md#known-heading)\n[Missing](./9.absent.md)\n', root)
            self.assertIn('missing-target', {f.code for f in findings})
            self.assertNotIn('anchor-review', {f.code for f in findings})
            unknown = analyze(page, self.HEADER + '[Unknown](./2.other.md#unknown)\n', root)
            self.assertEqual([(f.code, f.severity) for f in unknown], [('anchor-review', 'warning')])

    def test_baseline_diagnostics_survive_line_shifts(self):
        old = self.scan(':::note\nSynthetic note.\n:::\n')
        current = self.scan('\n\n:::note\nSynthetic note.\n:::\n')
        self.assertTrue(all(inherited for _, inherited in classify(current, old)))

    def test_repeated_new_violation_is_not_hidden(self):
        old = self.scan(':::note\nSynthetic note.\n:::\n')
        current = self.scan(':::note\nSynthetic note.\n:::\n\n:::note\nSynthetic note.\n:::\n')
        self.assertTrue(any(not inherited for _, inherited in classify(current, old)))

    def test_closing_link_separator_is_not_a_prose_aside(self):
        body = '## Further reading\n\n- [One](./2.other.md) — relevant detail\n- [Two](./3.other.md) — another detail\n'
        self.assertNotIn('punctuation-review', self.codes(body))

    def test_git_baseline_uses_utf8_not_the_windows_locale(self):
        root = Path(tempfile.gettempdir()).resolve()
        page = root / GUIDE / '1.synthetic.md'
        result = subprocess.CompletedProcess([], 0, 'A unicode separator — and an arrow →', '')
        with patch(__name__ + '.subprocess.run', return_value=result) as run:
            self.assertIn('—', baseline_text(root, 'HEAD', page))
            self.assertEqual(run.call_args.kwargs['encoding'], 'utf-8')

    def test_cli_is_scoped_and_does_not_modify_a_page(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            page = root / GUIDE / '1.synthetic.md'
            page.parent.mkdir(parents=True)
            content = self.HEADER + ':::note\n\nSynthetic note.\n\n:::\n'
            page.write_text(content, encoding='utf-8')
            command = [sys.executable, '-B', '-I', str(Path(__file__).resolve()), '--repo-root', str(root)]
            result = subprocess.run(command + [str(page)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(page.read_text(encoding='utf-8'), content)
            unrelated = root / 'other.md'
            unrelated.write_text(content, encoding='utf-8')
            refused = subprocess.run(command + [str(unrelated)], capture_output=True, text=True)
            self.assertEqual(refused.returncode, 2, refused.stdout + refused.stderr)

    def test_no_implicit_whole_guide_scan(self):
        result = subprocess.run([sys.executable, '-B', '-I', str(Path(__file__).resolve())], capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertIn('no automatic whole-guide sweep', result.stderr)

    def test_unknown_verification_date_is_not_invented(self):
        root = Path(tempfile.gettempdir())
        text = self.HEADER.replace('last_verified: 2026-11-27\n', '')
        findings = analyze(root / '1.synthetic.md', text, root, check_targets=False)
        self.assertEqual([(f.code, f.severity) for f in findings], [('verification-date', 'warning')])


if __name__ == '__main__':
    raise SystemExit(main())
