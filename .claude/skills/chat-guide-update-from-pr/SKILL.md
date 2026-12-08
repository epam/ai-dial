---
name: chat-guide-update-from-pr
description: Use a release-research pull request for targeted maintenance of the stable DIAL Chat User Guide. Verify findings and coverage, investigate material gaps, propose minimal source-backed changes, preserve surrounding narrative, and apply only approved edits. No automatic rewrites, builds, subagents, commits, or pushes.
argument-hint: "<PR URL or number> [DIAL release or component targets] [review-only] [resume]"
disable-model-invocation: true
---

# Update the Chat guide from a findings PR

This is the consumer of a research PR, not the producer. Do not rerun `docs-chat-guide-update-plan:plan` or `chat-guide-sync` to recreate the research. Use the supplied findings as leads, verify material claims, and produce a usable guide update with the user's approval.

The guide is currently `docs_v2/8.chat-user-guide/`. Confirm its location, sidebar, and relevant page files before relying on a historical map. Preserve current user changes and staged work.

## Default: targeted maintenance

Treat the existing Chat guide's narrative as an approved, stable baseline, not a draft to improve on every release. Make the smallest correct change required by the delivered feature.

- Preserve correct surrounding wording, explanations, headings, section order, and formatting. Do not polish, rephrase, or repeatedly rewrite settled passages.
- Apply writing rules to new and necessarily changed content, not as a reason to retrofit unrelated text or templates.
- A change outside the feature's necessary impact must address an identified defect: an error, contradiction, false workflow logic, misleading description, broken rendering/link, or text materially incompatible with the changed behavior. State the defect, evidence, and why that surrounding edit is necessary; obtain explicit approval.
- Whole-page review checks interactions and correctness. It is not permission to rewrite the page. Report unrelated style improvements separately and leave them untouched.
- Substantial reorganization or rewriting is exceptional and requires a separately explained, approved scope. A request to update for a release is not such approval.

## Required references

Load these locally, once per relevant phase:

- [Research](references/research.md): PR intake, coverage, evidence reuse, selective depth, and escalation.
- [Writing and formatting](references/writing-and-formatting.md): the authoritative Chat prose, page-family, callout, table, procedure, image, and link rules. Read before proposing or writing content.
- [Review](references/review.md): approval, no-loss review, validation, screenshot handoff, and honest completion. Read before the proposal and final review.

These Chat-specific rules override conflicting examples in general documentation skills, including the old bold-label callout format, historical paths, forced Admin screen templates, and automatic builds/redirects. Repository instructions and the user's explicit constraints take precedence over this skill. Do not modify those other skills as part of a guide update.

## Boundaries

- **Read first, propose once, wait.** Invocation does not authorize guide, image, sidebar, manifest, or workspace edits. Present a consolidated proposal with exact source paths/lines; apply only what the user approves. A substantially expanded scope or a new structural page needs explicit approval.
- **No version-control actions.** Do not switch branches, stage, commit, push, open/modify a PR, or alter the producer's work order without separate permission. The user's current branch is the working target; the supplied PR is research input. Do not force writers onto its branch.
- **No builds, installs, or automatic subagents.** Do not change dependencies, models, or effort. Ask before any needed clone/fetch, live mutation, capture/edit of images, or other local/external write.
- **No silent verification dates.** Advance `last_verified` only after that page's full relevant scope is actually verified. Use the covered research cutoff, not a later finish date that skips intervening releases. Report source-only or partial checks separately.
- **Purposeful, self-contained answers.** Each new or necessarily changed section must answer a specific user question with established concepts, necessary local context, and enough verified information to understand the subject or complete the task. Every sentence must contribute; do not add volume, generic benefits, invented terminology, or repeated background. Put essential instructions in the section and supporting links at the point of use. Apply the purpose and sufficiency gate in writing-and-formatting.md once during final review, without broadening targeted maintenance or repeatedly polishing settled prose. Evidence and applicable UI constrain the answer; a checklist or citation does not establish truth by itself.

## Inputs and modes

A PR URL or number is sufficient to start. Resolve a bare number against this checkout's verified GitHub origin; do not guess another repository. Read findings in the PR body, linked work-order files, and relevant diff. Support both the older work-order format and the producer's newer coverage/readiness record; missing fields are investigation leads, not an excuse to reject all older research.

- **Default:** targeted maintenance: assess and propose the smallest correct changes, then apply approved edits and review without stylistic rewrites.
- **review-only:** assess/propose without edits.
- **resume:** read an existing authorized progress record and current git state, then continue unfinished items without repeating settled research.

Infer the target only where the PR/release documents establish it. Distinguish platform pins, a component release series, and the deployed UI version. If they disagree or the user wants a later cutoff, present the difference and ask only for the unresolved target decision. Do not silently review the latest release.

## Workflow

### 1. Establish the input and current state

Read git status without changing it. Record the PR URL, exact head/base, research cutoff, component baseline/target tags, original page coverage, date gaps, and relevant current guide pages. Do not trust old work-order line numbers after the guide has changed. Do not treat a date-only PR diff as completed documentation.

Read any existing authorized progress record. Otherwise keep the first bounded assessment read-only; include a proposed per-PR workspace record in the approval request. If research is too large to fit a bounded pass, ask before expanding or creating a record.

### 2. Triage and reconcile coverage

Follow research.md. Account for every manual item, open question, and Chat-relevant platform/component release feature. Keep stable IDs and distinguish new release changes, pre-existing guide gaps, optional improvements, and unresolved evidence.

Read each affected page once initially. Inspect only relevant existing screenshots. Reuse verified evidence from the PR and previous approved batches, after establishing source freshness. Investigate specific missing or suspect claims rather than repeating the complete producer investigation.

### 3. Prepare one consolidated proposal

Apply writing-and-formatting.md and review.md within targeted maintenance scope. Propose grouped, minimal changes by page, with source paths/line ranges, exact material wording/structure changes, screenshot markers, local link/anchor impacts, and any new page or sidebar changes. Include corrected PR findings and necessary missed features, not just the original item text. For each proposed surrounding edit, identify the concrete defect or dependency that makes it necessary; do not bundle stylistic cleanup into feature work.

Separate required unresolved research, owner decisions, optional deferrals, and UI checks. State the research cutoff and limitations. If requested, propose a bounded `.claude-workspace/chat-guide-update-<PR>/progress.md` record; do not create it before approval.

Wait for approval. Do not ask the user to approve every routine step or page separately when one bounded batch is sufficient. Additional approval is needed only when the actual scope changes or an action was not authorized.

### 4. Apply the approved batch

Edit only approved passages/pages and related approved structure/links. Preserve correct explanations and concurrent user changes. Do not copy PR draft wording blindly. Keep source evidence out of reader-facing prose; put it in the authorized progress record or proposal.

If authorized, maintain a concise decision/progress ledger after each batch: item ID, page/passage, source/tag/commit, verdict/reason, actual edits, UI/image dependencies, checks, and next action. Record each verified fact once, not source dumps. Do not mark an item done merely because text was drafted.

### 5. Review and validate

Run the whole-page quality gate once for each affected page after grouped edits to catch interactions and defects, not to rewrite correct surrounding text. Account for every removal or relocation. Check affected shared workflows and inbound links when headings moved. Report unrelated style findings separately without applying them. Use the scoped style checker on only approved pages:

```bash
python -B -I "${CLAUDE_SKILL_DIR}/scripts/check_chat_style.py" --baseline <PRE_EDIT_COMMIT> <APPROVED_PAGE.md> ...
```

Record the actual pre-edit commit at intake, not a moving ref. If the tree already had user edits, that commit is not the complete pre-edit baseline: compare the user's original passages manually and classify findings accordingly. `--baseline` reports matching inherited findings separately; it does not authorize broad cleanup. Without a trustworthy baseline, omit it and explicitly classify existing issues.

The checker is read-only and uses the standard library. It does not compile MDX, run Docusaurus, prove conditional behavior, or guarantee anchor rendering. Perform the semantic review and report what could not be rendered or UI-verified. For an approved structural change, ask the user to run the repository build or explicitly authorize it; do not claim structural validation is complete without it.

### 6. Finish with an actionable handoff

Report briefly: pages updated, required unresolved findings, screenshots to capture/check, optional deferrals, coverage/cutoff, checks and results, and the progress-record path if authorized. State explicitly that builds/UI checks were not run when applicable. No commit or PR action is implied.

## Quality and efficiency target

A run succeeds when relevant release changes are accounted for, updated workflows are source-backed and usable, correct context survives, and writing follows the Chat rules. It does not succeed merely because files changed or a linter passed.

Research depth follows user impact and uncertainty. Stop once the specific documentation question is settled. Preserve necessary verification, not unnecessary volume. Record duration and usage only if actually available; never invent token totals or claim measured savings without a comparable run. See research.md for concrete stopping and escalation rules.
