---
name: checks
description: Validate a DIAL Chat guide planning work order: structural references, recorded implementation/conditions/image evidence, three-source reconciliation, date gaps, readiness, and a planning diff containing only the new work order. Formatting checks are not semantic proof.
user-invocable: false
---

# Checks

The planner changes only the work order, never guide pages or verification dates. Structural checks catch missing references, missing dispositions, dishonest coverage/readiness records, and unintended edits. They cannot establish that a natural-language claim is correct, an image was genuinely inspected, or every relevant source item was inventoried. The targeted semantic review remains mandatory.

Run from the checkout root. `<WORK>/windows.json` must come from the coverage-aware `release_windows.py`. `--work-order` is the temp file at step 7 and `<RESEARCH>` on the branch at step 9.

## 1. Work order and coverage

```bash
python3 -I "${CLAUDE_SKILL_DIR}/scripts/plan_checks.py" \
  --work-order <WORK>/work-order.md --windows <WORK>/windows.json --title '<TITLE>'
```

| Check | What is enforced |
|---|---|
| sections | Summary, Manual updates, Changes in the releases, Reviewed no guide impact, Needs review, Coverage and readiness, in order |
| items | consecutive numbers, known types, required fields, existing page/heading/line/image references, and exact old text for replacements |
| evidence | nonempty Conditions, Workflow check, Current guide; tagged implementation with a line anchor; an observed Image check mismatch for a screenshot retake/removal |
| coverage | all three source groups named, one disposition per independently inventoried expected ID, every manual item linked to an update, cutoff/gaps matching windows.json, required questions and date gaps reflected in readiness |
| links/rules | stable tag-pinned source links, required title prefix, no attribution or label commands |

Correct the work order rather than weakening checks. When evidence is genuinely missing, move the proposed action to Research unfinished with an `unverified` coverage entry and required/optional follow-up. Do not erase the expected ID. An image that already matches is not a retake; an uninspected image needs comparison under Needs review.

The checker permits an honest partial or needs-research plan to be handed off. Passing does not mean it is writer-ready: the coverage record and PR warning still describe the limitation.

## 2. Planning branch

After staging only the new work order:

```bash
python3 -I "${CLAUDE_SKILL_DIR}/scripts/plan_checks.py" \
  --work-order <RESEARCH> --windows <WORK>/windows.json --title '<TITLE>' \
  --base <BASE> --date <DATE> --inventory <WORK>/guide.json
```

The diff against `<BASE>` passes only when exactly one `.research/chat-user-guide-<DATE>.md` (optionally `-2`, `-3`) is added, its path matches --work-order, nothing in the checked scope is unstaged, and nothing under docs_v2/ is untracked. Any guide edit, including `last_verified`, fails. The inventory is retained as the recorded page baseline, not a command to advance dates.

Do not run this against a dirty user's checkout to fix unrelated staged changes. Stop and preserve their work as the planner requires.

## 3. Frontmatter linter

When the already-installed `node_modules/.bin/tsx` is available:

```bash
npm run lint:frontmatter
```

Run once on the untouched tree. The planning commit changes no guide files, so it must introduce no new guide frontmatter errors. Report pre-existing errors separately; do not fix them during planning. Without the existing dependency, say "not run: no node_modules". Never install packages, run a build, or use frontmatter autofix/reference commands.

## 4. PR body

```bash
python3 -I "${CLAUDE_SKILL_DIR}/scripts/plan_checks.py" \
  --work-order <RESEARCH> --windows <WORK>/windows.json --body <WORK>/pr-body.md \
  --title '<TITLE>' --base <BASE> --date <DATE> --inventory <WORK>/guide.json
```

It reruns the work-order, evidence, coverage, and branch checks. The body has only Summary and Verification in order, fits GitHub's 65,536-character limit, names the work order, and has no attribution/label commands. Report coverage/readiness and unchanged guide dates in Summary; retain a not-ready warning when an unfinished plan cannot be opened as a draft.

Write the body, check it, record the results, and check it again. In public command descriptions use literal `<WORK>`, not the actual temporary path.

## 5. Semantic pass and completion

Before the planning PR, review every proposed action against its evidence:

- Correct create/edit, owner/shared, configuration, optional-data, and error states.
- Actual host/consumer/runtime behavior, including the package version this host uses.
- End-to-end order and consequences of the affected procedure, not just changed strings.
- The inspected existing screenshot and the exact proposed target mode.
- No loss of correct explanations or safety warnings.

Record what was reviewed and any live UI limits separately from the automated results. A source-backed draft requiring UI confirmation is not a completed guide update.

After writers complete approved changes and resolve required questions, run:

```bash
python3 -I "${CLAUDE_SKILL_DIR}/scripts/plan_checks.py" \
  --work-order <RESEARCH> --windows <WORK>/windows.json --ready
```

Do not combine --ready with --base. Completion checks require complete coverage, writer-ready research, and every manual checkbox ticked. They skip the original Where/Replace/image-existence targets because completed edits change those locations and add images. The human still verifies final prose, workflows, and screenshots. Only then may actually verified page dates advance, using the covered cutoff rather than an unreviewed later date (`pr`, section 7).

## 6. Regression tests

The tests use synthetic release records and temporary fixtures. Git calls are mocked: no network, real commits, staging, installs, or builds.

```bash
python3 -B -I "${CLAUDE_SKILL_DIR}/scripts/test_plan_checks.py"
```

Cases cover preserved/excluded baselines, same-day releases, missing feature dispositions, mandatory unresolved decisions/research, missing create/edit or budget-mode evidence records, already-matching/uninspected screenshots, completion boxes, and rejection of premature guide-date edits. These are record/gate tests, not a model-based semantic evaluation.
