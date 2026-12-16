---
name: work-order
description: Turn release research into a writer-ready DIAL Chat User Guide work order. Reconcile the three source groups, verify affected workflows and existing screenshots, classify unfinished research and owner decisions, and record coverage and readiness separately from page verification.
user-invocable: false
---

# The work order

The plan PR adds `.research/chat-user-guide-<DATE>.md`. Writers should be able to execute its manual items without researching product behavior again. Explicit owner decisions, live UI confirmation, and screenshot capture may remain, but must be identified rather than hidden inside supposedly ready instructions.

The planner does not change guide pages, images, sidebar entries, or verification dates. The PR body is a short pointer to the work order and its coverage/readiness status.

## 1. From findings to items

1. **Inventory before reconciliation.** Collect every researcher finding, unresolved question, relevant text hit, and Chat-relevant item in the target DIAL platform release notes and upgrade guide. Give each a stable ID, such as `chat:F1`, `quickapps:F2`, `platform:P1`, or `text:T1`. Keep the expected ID list in the ledger before deciding what to include. Do not build it only from the eventual manual items.
2. **Reconcile all three sources.** Component diffs, component release notes, and platform release notes must all be reviewed. Platform notes can identify cross-component features or earlier changes outside a requested `since` window. Treat those as investigation leads, not proof that they shipped in the selected deployment. Record every relevant item with a disposition, evidence, and reason in section 8.
3. **Merge duplicate actions, not coverage records.** One feature can be found in multiple repositories or sources. Keep each expected ID accounted for; several coverage entries may link the same manual item.
4. **Preserve coverage gaps.** Copy date gaps from `windows.json`. A partial plan may proceed with that status, but cannot claim writer-ready research or completed guide coverage. To close a gap, research the excluded interval and regenerate the windows for the full baseline; retain the original scope history in the ledger.
5. **Read the current guide at `<BASE>`.** Check the affected section and related instructions, not just a matched line. If the guide already matches, use `already-covered` with a reason. Treat pre-existing workflow errors separately from newly shipped changes; a verification date alone is not proof that every older behavior is documented correctly.
6. **Verify the complete affected workflow.** Read the controlling implementation, including host props, the exact embedded package version, or backend configuration when needed. Distinguish creation from owned/shared editing, feature flags, optional metadata, permissions, existing resources, unsupported states, and error fallbacks. Explain what changes for the user and what they must do. Preserve correct context and safety guidance when removing a control.
7. **Inspect the actual image.** A retake/removal requires a specific observed mismatch. A screenshot without optional fields is not inherently wrong. If the image cannot be inspected or the target state is unconfirmed, put the comparison under Needs review instead of asserting a retake. Alt text follows the final image, never an imagined menu.
8. **Resolve or classify the remainder.** Required behavior research must be finished or marked `unverified` with the exact evidence still needed. New sections/pages need an owner decision, supported by the research package in section 5. Optional improvements need an include/defer recommendation. Do not call required unfinished research optional simply to pass readiness.

## 2. Item types

| Type | When | Type-specific fields |
|---|---|---|
| Retake a screenshot | the inspected image has a demonstrated mismatch | Image, Image check, Capture, Source |
| Add a screenshot | a described screen has no suitable image | New image, Capture, Source |
| Remove a screenshot | the inspected image shows a screen proven absent | Image, Image check, Source |
| Replace text | current wording is incorrect for the target | Replace, Source |
| Add text | an existing topic needs a verified field, action, step, or consequence | Text, Source |
| Remove text | the described behavior is proven absent | Remove, Source |

Every item also needs What changed, Where, Conditions, Workflow check, and Current guide. Source must include tagged implementation with a line anchor, not just a PR title, release note, or spec. Specs and translations are leads and corroboration; they do not establish host behavior or runtime effects by themselves.

Retakes keep the filename. If the final image changes what its alt text describes, include a separate text item. A new section or page remains an owner decision; research it enough to support that decision, without creating the page during planning.

## 3. UI paths

Use the target's actual clicks and labels, joined by `→`. State the mode when relevant, for example `Catalog → owned existing Quick App → Edit → Save`, not a Create path for edit-only version choices. For conditional screens, name the prerequisite. The guide map is a routing hint; implementation and current guide text decide.

## 4. Item format

```markdown
- [ ] **<N>. <Type>.** <UI path>
  - **What changed:** <user-visible change and the release>
  - **Where:** `<PAGE>`, section "<HEADING>", line <LINE>
  - **Conditions:** <create/edit, permission, data, configuration, or always; name the relevant states>
  - **Workflow check:** <controlling host/consumer/runtime checked; full affected procedure and consequence>
  - **Current guide:** <what the existing prose or image already covers and the actual mismatch>
  - **Image:** `<IMAGE>`
  - **Image check:** mismatch: <specific difference observed in the existing image>
  - **New image:** `<IMAGE>`
  - **Capture:** <exact target mode and what to show>; alt text: "<ALT>"
  - **Replace:** `<OLD>` → `<NEW>`
  - **Text:** <verified draft sentence or table row, ready to paste>
  - **Remove:** lines <A>–<B>, <what they hold and why removal loses no correct guidance>
  - **Source:** [<REPO>#<PR>](<URL>), [`<FILE>#L<A>`](https://github.com/epam/<REPO>/blob/<TAG>/<FILE>#L<A>) · <TAG> (<YYYY-MM-DD>)
```

Use only the type-specific fields needed, plus the common fields. Keep each explanation concise but sufficient to execute the item.

- Number items consecutively from 1. Order by page in menu order, then line.
- PAGE and IMAGE are relative to `docs_v2/8.chat-user-guide/`. New images go in the page's `img/` folder.
- Where names the exact heading and line at `<BASE>`; take them from the inventory or source, not memory.
- OLD is copied exactly from that line. A proposed replacement must not generalize a conditional UI string into universal behavior.
- Cite the controlling implementation at the target tag. When a host embeds a package or depends on another component, cite that exact version too. If its behavior cannot be verified, record the limitation instead of guessing.
- Verify surprising removals a second way. Missing in one view is not proof of product removal.

## 5. Needs review: three different reasons

Use one labeled entry per question, with its coverage ID:

- **Research unfinished**: required/optional, what is proven, what is unknown, the specific source or UI state that would settle it, and who must follow up. Required unresolved behavior makes readiness `needs-research`.
- **Owner decision**: required/optional, recommendation, rationale, verified behavior, source references, and the decision requested. For a major new area, include a proposed outline, complete user workflows, availability/permissions, dependencies on other pages, and screenshot requirements. Do not leave only "consider adding a page." Required decisions make readiness `needs-decision` unless required research is also unfinished.
- **Optional improvement**: recommend include or defer and explain why. An accepted deferral is `no-guide-impact` for this update with an explicit reason; unapproved options remain `decision-required` with `required: false`.

The owner can legitimately decline a new section. That is not a missed detection, but the decision and its effect on claimed guide coverage must be explicit. Missing implementation evidence is not merely a content-placement decision.

## 6. The work order file

Require these six H2 headings, in order. Empty sections say "None."

````markdown
# DIAL Chat User Guide update proposal: releases from <START> to <DATE>

## Summary

<Repositories, exact baselines/targets, research cutoff, item/page counts.>
<Date coverage: complete or partial; research readiness: writer-ready, needs-research, or needs-decision.>

| Repository | Page baseline dates | Previously | Reviewed up to | Stable releases reviewed |
|---|---|---|---|---|
| <REPO> | <DATES/PAGES> | <BASELINE TAG> | <TARGET TAG> | <COUNT and links> |

The target DIAL platform release pins <VERSIONS>. This plan <matches those pins / also covers specified later stable releases>. Releases after <CUTOFF> were not reviewed. <Name excluded intervals; do not imply whole-page verification.>

**How to use this file.** Update the guide on this PR's branch, complete and tick the manual items, and resolve required questions. The planner has not changed page verification dates. Follow the writer completion handoff before advancing dates or marking the PR ready.

<Screenshot rules, once: test/demo content only; do not modify existing items; cancel destructive dialogs; blur names/emails/avatars/secrets/environment hosts; collapse/filter real chat lists; crop with margins. Match alt text to the actual final image.>
<Other open PRs that may move these lines, or that open PRs could not be checked.>

## Manual updates

### <Page title> — `<PAGE>`

<Items in section 4's format.>

## Changes in the releases

<User-visible changes, their conditions, release/implementation links, and manual item or coverage IDs. Include already-covered and owner-decision features too.>

## Reviewed, no guide impact

<Coverage IDs and explicit reasons: already documented, internal only, accepted optional deferral, etc.>

## Needs review

<Entries classified as section 5 describes, each with its coverage ID.>

## Coverage and readiness

<The JSON record in section 8. This is a record of research, not proof that the guide edits are done.>
````

Write the work order to `<WORK>/work-order.md`. Its checks run before the planner copies it into the branch. The PR body holds check results; do not add a separate Verification heading here.

## 7. The PR body

Use only Summary and Verification, in that order. The body links the work order instead of duplicating its items.

```markdown
## Summary

<If unfinished and the route cannot open a draft:>
**Not ready to merge.** Manual updates, required research/decisions, or date gaps remain. Follow the work order's completion gates.

<Baselines/targets, cutoff, counts, date coverage, and research readiness.>
**Work order:** [`<RESEARCH>`](https://github.com/epam/ai-dial/blob/<BRANCH>/<RESEARCH>).

This planning PR adds only the work order. Guide pages, images, and verification dates are unchanged.

## Verification

- `plan_checks.py --work-order <WORK>/work-order.md --windows <WORK>/windows.json`: <result>
- `plan_checks.py --work-order <RESEARCH> --windows <WORK>/windows.json --base <BASE> --date <DATE>`: <result>
- `plan_checks.py --work-order <RESEARCH> --windows <WORK>/windows.json --body <WORK>/pr-body.md …`: <result>
- `npm run lint:frontmatter`: <result or explicitly not run>
- Semantic review: <affected workflows/conditions/current images checked and remaining UI limits>
```

Use literal `<WORK>` in public command descriptions, not the absolute temporary folder. No attribution or label commands. Structural checks do not establish factual correctness; report the semantic review separately.

## 8. Coverage record and final gate

Put one `json` fenced block under Coverage and readiness. The following is a template, not a claim about a real release:

```json
{
  "research_cutoff": "<DATE>",
  "coverage": "complete",
  "readiness": "writer-ready",
  "gaps": [],
  "sources": {
    "component-diffs": ["<repository baseline..target comparisons actually reviewed>"],
    "component-release-notes": ["<release-note references actually reviewed>"],
    "platform-release-notes": ["<target release notes and upgrade guide actually reviewed>"]
  },
  "expected_ids": ["chat:F1", "platform:P1"],
  "entries": [
    {
      "id": "chat:F1",
      "summary": "<feature>",
      "sources": ["component-diffs", "component-release-notes"],
      "disposition": "update",
      "reason": "<verified difference from the current guide>",
      "evidence": ["<tagged implementation reference>"],
      "required": true,
      "items": [1]
    },
    {
      "id": "platform:P1",
      "summary": "<feature also highlighted by the platform notes>",
      "sources": ["platform-release-notes"],
      "disposition": "update",
      "reason": "<same feature accounted for by item 1>",
      "evidence": ["<platform-note and implementation references>"],
      "required": true,
      "items": [1]
    }
  ]
}
```

- Copy `research_cutoff`, `coverage`, and `gaps` from `windows.json` (`today`, `coverage_status`, `coverage_gaps`). Unknown baselines or omitted intervals are partial, not complete.
- Populate expected_ids from the independent inventory in section 1. Every ID needs exactly one entry. Never drop an ID because no edit is proposed. Every manual item must link back to an `update` entry.
- Dispositions: `update`, `already-covered`, `no-guide-impact`, `decision-required`, `unverified`. Each needs a summary, evidence, reason, source groups, and a boolean required flag. Only `update` links manual item numbers.
- `decision-required` and `unverified` also need `follow_up`, describing the decision/evidence that would settle them. Required unverified findings mean `needs-research`; required owner decisions mean `needs-decision`; either prevents `writer-ready`. Date gaps also prevent `writer-ready`.
- No-change component comparisons still belong in sources. A lack of component releases does not justify skipping the platform check.
- Before handing off, perform a targeted semantic pass of every manual item: conditions, controlling implementation, workflow order, actual image mismatch, and preservation of correct guidance. Focus on affected workflows, not a blanket full-site/UI audit. If live UI is unavailable or prohibited, disclose what the writer must confirm.
- The validator enforces records, references, and readiness consistency. It cannot decide whether natural-language claims are true or whether every relevant source item was inventoried. The source reconciliation and semantic pass remain mandatory.
