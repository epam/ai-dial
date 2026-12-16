# Chat guide review and completion

Adapted from the Admin review reference on main at `e8990a5c` and the recorded Chat 1.50 update. Default to targeted maintenance of the stable, approved Chat narrative. Apply the writing-and-formatting reference to new and necessarily changed content; review surrounding text for actual defects, not opportunities to polish it. Distinguish release-delta review, full-guide consistency review, and explicit UI-versus-docs review. None implies permission for unrelated rewriting.

## Before proposing changes

Read the affected pages and relevant images; establish the source snapshot and target. Reconcile every relevant PR finding/question and material release feature. Do not trust old line numbers or assume that a proposed screenshot needs replacement.

Present one consolidated proposal for the bounded scope, including:

- Pages/passages and the exact evidence paths/line ranges.
- What changes, its real conditions, and the proposed user-facing wording or structure.
- Necessary missed features and pre-existing workflow corrections, separately identified. For every edit outside the feature's necessary impact, name the defect, supporting evidence, and reason the surrounding text must change. Keep unrelated style suggestions outside the proposed feature batch.
- Any new page, sidebar, numbering, link/anchor, or screenshot-marker impact.
- Required unresolved research, owner decisions, optional deferrals, and live UI/capture requirements.
- The covered cutoff and remaining date gaps.
- A new progress-record location only if the user is being asked to approve creating it.

Wait for explicit approval. Do not automatically create guide pages, rewrite unrelated sections, alter images or dates, stage user changes, update manifests, or modify the supplied PR. Apply the approved batch rather than asking the user to direct every routine step. Ask again only for new scope or actions not approved.

## Whole-page gate after grouped edits

Re-read each affected page once from top to bottom as a new Chat user and as a reader entering a single section. Check:

1. **Purpose, usability, and sufficiency:** During this same review pass, evaluate each new or necessarily changed section as an independently retrieved answer. What user question does it answer? Is it clear, logical, consistent with established concepts, valuable, and sufficient to understand the subject or complete the intended task correctly from start to finish? Include necessary local context, applicable prerequisites, choices, actions, results, and limitations; do not assume earlier pages were read. Essential instructions are local, and supporting links appear where needed. Every sentence must contribute to that answer; remove repetition, generic benefits, label restatements, filler, and unnecessary detail. Self-contained is not exhaustive and does not justify repeated background, invented claims, or rewriting unrelated sections. Apply the purpose and sufficiency gate in writing-and-formatting.md.
2. **Page pattern:** New content uses the appropriate Chat family: overview, workspace/conversation, catalog resource, builder, or cross-cutting tasks/settings. Preserve existing UI order, resource differences, and established narrative. A template difference alone does not justify reorganization. Do not force an Admin configuration template onto a chat workflow.
3. **Accuracy:** New/changed claims and their conditions are supported by the applicable source. Check create versus edit, owned versus shared, default versus stored value, model capabilities, authentication, optional metadata, and existing/unsupported resources. Specifications and translations agree with the controlling implementation where they are used.
4. **Affected workflows:** The entire changed procedure remains usable. Check related guide passages and shared explanations for contradictions, not just the edited line. A removed switch does not erase its runtime behavior or safety consequences.
5. **No loss:** Compare with original passages. Account for every removal or relocation. Preserve correct explanations, distinctions, images, and user edits. Verify claimed removals independently; do not infer product-wide absence from one view.
6. **Formatting:** New and necessarily changed callouts, introductions, headings, tables, procedures/lists, examples, images, and closing links follow writing-and-formatting.md. Check surrounding content for broken rendering or misleading structure, but report unrelated style deviations separately instead of applying them. Unknown required/editable states are not invented to fill a table.
7. **Images and links:** Inspect relevant images and confirm what their alt text describes. Mark confirmed stale or useful missing captures only after approval. Check doc/image files and relevant anchors, including inbound links after heading changes. Essential instructions are in text. Report rendering limitations rather than claiming a mechanical scan proves MDX rendering.
8. **Coverage and completion:** Every relevant item has an outcome. Applied text, UI-confirmed behavior, captured screenshots, and deferred questions are separate statuses. Required gaps prevent a full completion claim. Update page verification dates only when the full relevant scope is verified through the stated cutoff.

If a reviewer finds a correction, repair that bounded issue and recheck the affected workflow; do not restart the full source sweep or rewrite the page by default.

## Scope-appropriate UI review

**Release-delta review:** Investigate relevant changes and affected workflows. Source verification and existing-image inspection are mandatory; a full live UI audit is not implied. Respect a prohibition on live UI and state resulting limitations. Do not make deployment access a prerequisite for an approved source-based update.

**Explicit full UI review:** With authorized access, open every relevant section, tab, dropdown and option, collapsible, modal, confirmation, tooltip, action menu, create/edit branch, and state in the requested scope. Extract labels/options as text and batch actions where possible. Source checks verify mechanics, parent-specific rendering, and runtime behavior. Do not sample a few controls and call the UI review complete.

Use authorized demo content only. Do not change existing live data, settings, resources, shares, or publications without permission. Cancel destructive confirmations. UI/source disagreements remain unresolved until investigated; do not pick a convenient side to finish the checklist.

## Validation and inherited issues

Run the scoped style checker only on approved pages, with the actual pre-edit commit when available. It is a standard-library read-only scan, not a Docusaurus build or MDX renderer. It distinguishes matching baseline diagnostics from new findings; pre-existing working-tree user edits need a manual original-passage comparison as well.

A baseline comparison is not permission to fix unrelated inherited issues. Report those separately, with their impact, and ask before expanding. Review new warnings as well as errors, but do not treat heuristic warnings as proven defects.

Check relative files/anchors without running a build. If structural changes were approved, the repository requires a full build for authoritative validation: ask the user to run it or explicitly authorize it, and report structural verification as incomplete until it succeeds. Never install packages or run a build to bypass a dependency/access issue.

## Progress and final report

Within an authorized workspace record, keep concise decisions and source pointers after each batch. Track PR snapshot, cutoff/targets, item outcomes, approval scope, applied edits, UI/image dependencies, validation results, and next action. Do not keep long reasoning/source dumps or invent usage totals.

Finish with a short report:

- Pages and material changes applied.
- Relevant coverage and any required unresolved findings/date gaps.
- Screenshots to capture or check; optional deferrals separately.
- Checks actually run and their results, plus rendering/UI/build checks not run.
- Verification-date changes, if genuinely justified, and the authorized progress-record path.

Do not claim the guide is fully verified because all text was edited or a style checker passed. Do not commit, push, stage, open a PR, or change the producer's process unless separately requested and approved.
