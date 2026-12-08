"""Synthetic regression tests for the guide planner's records and gates.

Run: python3 -B -I path/to/test_plan_checks.py
No network, real git commits, staging, package installation, or builds.
These tests validate recorded evidence/readiness, not natural-language factual truth.
"""
import copy
import importlib.util
import json
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch

HERE = Path(__file__).resolve().parent
SKILLS = HERE.parents[1]


def load(name, path):
    spec = importlib.util.spec_from_file_location(name, path)
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


checks = load('plan_checks', HERE / 'plan_checks.py')
windows = load('release_windows', SKILLS / 'releases/scripts/release_windows.py')
DATE = '2026-11-27'
SOURCE = ('https://github.com/epam/ai-dial-chat/blob/1.3.7/apps/chat/src/SyntheticFixture.tsx#L1 '
          '· 1.3.0 (2026-11-12)')


def window_record(gaps=None):
    return {'today': DATE, 'coverage_status': 'partial' if gaps else 'complete',
            'coverage_gaps': gaps or []}


def coverage_record():
    return {
        'research_cutoff': DATE, 'coverage': 'complete', 'readiness': 'writer-ready', 'gaps': [],
        'sources': {group: ['synthetic reviewed source'] for group in checks.SOURCE_GROUPS},
        'expected_ids': [], 'entries': [],
    }


def entry(identifier='chat:F1', disposition='update', required=True, items=None):
    return {'id': identifier, 'summary': 'Synthetic feature', 'sources': ['component-diffs'],
            'disposition': disposition, 'reason': 'Synthetic comparison was recorded',
            'evidence': [SOURCE], 'required': required, 'items': [1] if items is None else items}


def item(kind='Add text', checked=False, conditions='create: no version choice; owned edit: version choice',
         image_check=None):
    fields = [
        '  - **What changed:** Synthetic feature changed',
        '  - **Where:** `0.index.md`, section "Usage", line 6',
        f'  - **Conditions:** {conditions}',
        '  - **Workflow check:** Synthetic host, create/owned/shared edit paths, and consequence checked',
        '  - **Current guide:** Synthetic existing text differs from the target',
        f'  - **Source:** {SOURCE}',
    ]
    if kind in ('Retake a screenshot', 'Remove a screenshot'):
        fields += ['  - **Image:** `img/synthetic.png`']
        if image_check is not None:
            fields += [f'  - **Image check:** {image_check}']
    if kind in ('Retake a screenshot', 'Add a screenshot'):
        fields += ['  - **Capture:** Synthetic owned-edit state; alt text: "Synthetic dialog"']
    if kind == 'Add a screenshot':
        fields += ['  - **New image:** `img/new-synthetic.png`']
    if kind == 'Add text':
        fields += ['  - **Text:** Synthetic proposed text']
    return f'- [{"x" if checked else " "}] **1. {kind}.** Sidebar → Usage\n' + '\n'.join(fields)


def work_order(record, manual=''):
    content = {
        'Summary': 'Synthetic test work order', 'Manual updates': manual or 'None.',
        'Changes in the releases': 'Synthetic changes', 'Reviewed, no guide impact': 'None.',
        'Needs review': 'None.',
        'Coverage and readiness': '```json\n' + json.dumps(record) + '\n```',
    }
    return '# Synthetic proposal\n\n' + '\n\n'.join(f'## {h}\n\n{content[h]}' for h in checks.SECTIONS)


class ReleaseWindowTests(unittest.TestCase):
    def test_since_preserves_and_reports_each_excluded_baseline(self):
        dates = {'2026-10-29': ['conversations.md'], '2026-09-21': ['models.md']}
        before = copy.deepcopy(dates)
        gaps = windows.coverage_gaps(dates, '2026-11-05')
        self.assertEqual(dates, before)
        self.assertEqual({g['page'] for g in gaps}, {'conversations.md', 'models.md'})
        self.assertTrue(all(g['to_exclusive'] == '2026-11-05' for g in gaps))

    def test_earlier_or_equal_since_has_no_excluded_interval(self):
        dates = {'2026-10-29': ['page.md']}
        self.assertEqual(windows.coverage_gaps(dates, '2026-10-01'), [])
        self.assertEqual(windows.coverage_gaps(dates, '2026-10-29'), [])
        self.assertEqual(windows.coverage_gaps(dates, None), [])

    def test_unknown_baseline_is_not_complete(self):
        self.assertIsNone(windows.coverage_gaps({'missing': ['projects.md']}, '2026-11-05')[0]['from'])
        self.assertTrue(windows.coverage_gaps({}, '2026-11-05'))

    def test_same_day_release_is_included(self):
        releases = [
            {'tag_name': '1.2.17', 'published_at': '2026-10-28T12:00:00Z'},
            {'tag_name': '1.2.18', 'published_at': '2026-10-29T12:00:00Z'},
        ]
        result = windows.window('epam/ai-dial-chat', releases, ['2026-10-29'], DATE)
        self.assertEqual(result['baselines']['2026-10-29']['tag'], '1.2.17')
        self.assertEqual([r['tag'] for r in result['review']], ['1.2.18'])

    def test_cli_reports_partial_without_network(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            inventory = root / 'inventory.json'
            releases = root / 'releases.json'
            output = root / 'windows.json'
            inventory.write_text(json.dumps({'pages': [{'file': 'models.md', 'last_verified': '2026-09-21'}]}), encoding='utf-8')
            releases.write_text(json.dumps([
                {'tag_name': '1.0.0', 'published_at': '2026-09-01T00:00:00Z'},
                {'tag_name': '1.3.0', 'published_at': '2026-11-12T00:00:00Z'},
            ]), encoding='utf-8')
            result = subprocess.run([sys.executable, '-B', '-I', str(SKILLS / 'releases/scripts/release_windows.py'),
                                     '--inventory', str(inventory), '--since', '2026-11-05', '--today', DATE,
                                     '--repo', 'epam/ai-dial-chat', '--from-json', f'epam/ai-dial-chat={releases}',
                                     '--out', str(output)], capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            data = json.loads(output.read_text(encoding='utf-8'))
            self.assertEqual(data['coverage_status'], 'partial')
            self.assertEqual(data['pages_by_date'], {'2026-09-21': ['models.md']})
            self.assertIn('GAP', result.stdout)


class CoverageTests(unittest.TestCase):
    def errors(self, record, manual='', win=None, ready=False):
        errors = []
        checks.check_coverage(work_order(record, manual), win or window_record(), errors, ready=ready)
        return errors

    def with_update(self):
        record = coverage_record()
        record['expected_ids'] = ['chat:F1']
        record['entries'] = [entry()]
        return record

    def test_complete_reconciled_plan_passes(self):
        self.assertEqual(self.errors(self.with_update(), item()), [])

    def test_missing_catalog_permission_disposition_fails(self):
        record = self.with_update()
        record['expected_ids'].append('platform:catalog-creation-permissions')
        self.assertTrue(any('expected finding' in e for e in self.errors(record, item())))

    def test_platform_source_cannot_be_omitted(self):
        record = coverage_record()
        del record['sources']['platform-release-notes']
        self.assertTrue(any('platform-release-notes' in e for e in self.errors(record)))

    def test_partial_window_cannot_claim_complete_or_writer_ready(self):
        gaps = windows.coverage_gaps({'2026-10-29': ['page.md']}, '2026-11-05')
        self.assertTrue(self.errors(coverage_record(), win=window_record(gaps)))
        record = coverage_record()
        record.update(coverage='partial', gaps=gaps, readiness='needs-research')
        self.assertEqual(self.errors(record, win=window_record(gaps)), [])
        self.assertTrue(self.errors(record, win=window_record(gaps), ready=True))

    def test_required_projects_decision_blocks_readiness(self):
        record = coverage_record()
        record['expected_ids'] = ['chat:projects']
        record['entries'] = [entry('chat:projects', 'decision-required', items=[])]
        record['entries'][0]['follow_up'] = 'Owner approves the researched outline and screenshot requirements'
        self.assertTrue(self.errors(record))
        record['readiness'] = 'needs-decision'
        self.assertEqual(self.errors(record), [])
        self.assertTrue(self.errors(record, ready=True))

    def test_required_unverified_claim_needs_explicit_research_status(self):
        record = coverage_record()
        record['expected_ids'] = ['chat:F1']
        record['entries'] = [entry(disposition='unverified', items=[])]
        record['entries'][0]['follow_up'] = 'Inspect the exact host package version'
        self.assertTrue(self.errors(record))
        record['readiness'] = 'needs-research'
        self.assertEqual(self.errors(record), [])

    def test_optional_decision_stays_visible_without_blocking_writer(self):
        record = coverage_record()
        record['expected_ids'] = ['chat:F1']
        record['entries'] = [entry(disposition='decision-required', required=False, items=[])]
        record['entries'][0]['follow_up'] = 'Recommend defer; owner may choose otherwise'
        self.assertEqual(self.errors(record), [])

    def test_manual_item_cannot_be_disconnected_from_coverage(self):
        self.assertTrue(self.errors(coverage_record(), item()))

    def test_completion_requires_checked_items(self):
        self.assertTrue(self.errors(self.with_update(), item(), ready=True))
        self.assertEqual(self.errors(self.with_update(), item(checked=True), ready=True), [])

    def test_invalid_or_missing_record_fails_without_crashing(self):
        for malformed in ([], {'entries': []}, dict(self.with_update(), readiness=[])):
            with self.subTest(record=malformed):
                self.assertTrue(self.errors(malformed))
        record = self.with_update()
        record['entries'][0].update(disposition=[], sources=[[]])
        self.assertTrue(self.errors(record, item()))


class EvidenceTests(unittest.TestCase):
    def errors(self, manual):
        errors = []
        checks.check_evidence(work_order(coverage_record(), manual), errors)
        return errors

    def test_save_panel_without_mode_conditions_fails(self):
        self.assertTrue(self.errors(item(conditions='')))
        self.assertEqual(self.errors(item()), [])

    def test_budget_modes_need_a_recorded_workflow_check(self):
        manual = item(conditions='off: cost cards; shadow: both; enforce: budgets replace cost cards, token limits remain')
        self.assertEqual(self.errors(manual), [])
        manual = manual.replace('  - **Workflow check:** Synthetic host, create/owned/shared edit paths, and consequence checked', '')
        self.assertTrue(self.errors(manual))

    def test_specs_or_release_notes_alone_are_not_implementation(self):
        refs = [
            'https://github.com/epam/ai-dial-chat/releases/tag/1.3.0',
            'https://github.com/epam/ai-dial-chat/blob/1.3.7/openspec/specs/save/spec.md#L1',
            'https://github.com/epam/ai-dial-chat/blob/1.3.7/apps/chat/src/i18n/locales/en.json#L1',
        ]
        for ref in refs:
            with self.subTest(ref=ref):
                self.assertTrue(self.errors(item().replace(SOURCE, ref)))

    def test_matching_or_uninspected_preview_image_cannot_be_a_retake(self):
        for observation in ('already matches: Preview is visible', 'uninspected', ''):
            with self.subTest(observation=observation):
                self.assertTrue(self.errors(item('Retake a screenshot', image_check=observation)))
        self.assertEqual(self.errors(item('Retake a screenshot', image_check='mismatch: old Save dialog lacks the target folder row')), [])

    def test_completed_items_do_not_require_old_locations(self):
        errors = []
        checks.check_items(work_order(coverage_record(), item(checked=True)), errors, check_targets=False)
        self.assertEqual(errors, [])


class ValidatorCliTests(unittest.TestCase):
    def test_validator_and_completion_cli_on_synthetic_work_order(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            page = root / 'docs_v2/8.chat-user-guide/0.index.md'
            page.parent.mkdir(parents=True)
            page.write_text('---\nlast_verified: 2026-10-29\n---\n\n## Usage\nSynthetic old description\n', encoding='utf-8')
            record = coverage_record()
            record['expected_ids'] = ['chat:F1']
            record['entries'] = [entry()]
            work = root / 'work-order.md'
            win = root / 'windows.json'
            work.write_text(work_order(record, item()), encoding='utf-8')
            win.write_text(json.dumps(window_record()), encoding='utf-8')
            command = [sys.executable, '-B', '-I', str(HERE / 'plan_checks.py'),
                       '--work-order', str(work), '--windows', str(win)]
            result = subprocess.run(command, cwd=root, capture_output=True, text=True)
            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertIn('ok   evidence', result.stdout)
            self.assertIn('ok   coverage', result.stdout)
            unfinished = subprocess.run(command + ['--ready'], cwd=root, capture_output=True, text=True)
            self.assertEqual(unfinished.returncode, 1, unfinished.stdout + unfinished.stderr)
            self.assertIn('manual items still unchecked', unfinished.stdout)
            work.write_text(work_order(record, item(checked=True)), encoding='utf-8')
            # Completed edits can invalidate the original line/heading. --ready checks records,
            # not stale replacement locations; the writer verifies final content separately.
            page.write_text('# Synthetic completed page\n', encoding='utf-8')
            finished = subprocess.run(command + ['--ready'], cwd=root, capture_output=True, text=True)
            self.assertEqual(finished.returncode, 0, finished.stdout + finished.stderr)


class PlanningDiffTests(unittest.TestCase):
    def errors(self, name_status):
        def fake_git(args, **kwargs):
            output = name_status if args[1:5] == ['diff', '--cached', '--no-renames', '--name-status'] else ''
            return subprocess.CompletedProcess(args, 0, output, '')
        errors = []
        with patch.object(checks.subprocess, 'run', side_effect=fake_git):
            checks.check_diff('synthetic-base', DATE, None, f'.research/chat-user-guide-{DATE}.md', errors)
        return errors

    def test_work_order_only_passes(self):
        self.assertEqual(self.errors(f'A\t.research/chat-user-guide-{DATE}.md\n'), [])

    def test_premature_guide_date_edit_fails(self):
        staged = f'A\t.research/chat-user-guide-{DATE}.md\nM\tdocs_v2/8.chat-user-guide/0.index.md\n'
        self.assertTrue(any('dates stay unchanged' in e for e in self.errors(staged)))

    def test_existing_work_order_cannot_be_overwritten(self):
        self.assertTrue(self.errors(f'M\t.research/chat-user-guide-{DATE}.md\n'))


if __name__ == '__main__':
    unittest.main(verbosity=2)
