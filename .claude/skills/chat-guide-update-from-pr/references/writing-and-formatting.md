# Chat guide writing and formatting

Authoritative for new and necessarily changed content proposed or edited by `chat-guide-update-from-pr`. Adapted from the Admin writing reference on main at `e8990a5c`, with Chat-specific page patterns and the recorded 1.50 update lessons. The existing Chat narrative is an approved, stable baseline. Default to the smallest correct feature update; preserve correct surrounding wording, explanations, headings, order, and formatting.

Do not use these rules to polish unrelated prose, retrofit templates, or rewrite settled passages repeatedly. Broader edits require an identified correctness, consistency, workflow, rendering, or materially changed-behavior defect, with evidence and explicit approval. Mere preference for a new style is not a defect. The page-family patterns guide new content and approved reorganizations; they do not make every existing structural difference a reason to rewrite.

General writer skills contain conflicting callout, path, build, and page-template instructions. For the Chat guide, use this reference and the repository's current conventions. Do not silently fix the general skills as part of a content update.

## Audience, scope, and opening

Write for a person using DIAL Chat, including a new user reading an individual section. Open with what the subject is and what it is for, not a summary of the page's contents or a promise of effortless results.

Use a connected narrative: purpose, relevant availability/entry point, controls and choices, the action, expected result, and important limitations. Introduce concepts before using them. Link to shared explanations while retaining enough context to perform the local task. Do not duplicate the same sharing, authentication, or configuration explanation in full on every resource page.

Describe concrete behavior in plain language. Avoid marketing, filler, vague category descriptions, unexplained internal architecture, and phrases such as "simply", "just", "easily", "cutting-edge", or "in minutes". Do not restate a label as its explanation. For a field or action, explain what it does and how the user uses it; add defaults, units, conditions, effects, and results when needed and verified.

State the real cause of availability: owner versus recipient with edit access, feature flag, selected model capability, provided metadata, authentication, or another verified condition. Do not generalize one resource type, view, create flow, or example to every case. Distinguish a removed UI control from its continuing runtime behavior.

Normally keep release tags and source-code links out of guide prose. Put evidence in the proposal/progress record. Use relevant existing documentation links for reader-facing technical detail. A version-dependent limitation may be stated only when it materially helps the reader and is verified; do not add release annotations everywhere. Code fields needed for an actual task, such as an Edit JSON setting, remain documented precisely.

### Purpose and sufficiency gate

For each new or necessarily changed section, identify the specific user question it must answer. Judge the section as an independently retrieved answer, not as a chapter whose reader has read everything before it.

- Include the local context needed to understand the subject. For a task, include applicable prerequisites, choices, ordered actions, expected results, and material limitations. Name the relevant resource, editor, or mode rather than assuming it from an earlier section.
- Use established concepts and terminology from the relevant owning documentation and verified UI. Do not invent synonyms, vague categories, control names, or explanations. Resolve conflicting meanings before writing.
- Make every sentence explain a concept, action, choice, condition, result, or consequence needed for the answer. Remove repetition, generic benefits, and commentary about what the documentation covers.
- Keep essential instructions in the section. Link to substantial shared explanations at the point of use; do not duplicate them or rely only on a Further reading block outside the retrieved section.
- Provide the smallest complete, useful answer. Self-contained does not mean exhaustive: definitions do not require procedures, and sections do not require repeated background or boilerplate prerequisites.

During the final review, ask once: **If this section were retrieved alone, would it be clear, logical, consistent with established concepts, valuable to the user, and sufficient to answer the intended question or complete the task correctly from start to finish?** Fix specific gaps without reopening settled wording for repeated stylistic polishing. Do not add unsupported detail merely to make the answer appear complete.

## Frontmatter and dates

The current Chat pages use `type: user-guide`, `persona: end-user`, and `component: chat`, including overview/index pages. Preserve that convention; do not copy Admin's explanation type for indexes or change types to appease a linter without an approved policy change. Include a descriptive title and owner.

Do not advance `last_verified` during research, for a marker-only edit, or solely because text changed. Advance it only after the page's full relevant scope is verified, using the covered research cutoff. Report partial/source-only checks and unresolved UI or image work separately. A new unverified page must not receive an invented verification date.

## Page families, not one forced template

### Overview and index pages

Explain the area and relationships, orient the user, and link to applicable pages in menu order. Keep essential shared context here. Use meaningful sections, not `# Catalog` immediately followed by `## The Catalog`. Index pages have no Further reading block. A new page requires a corresponding approved overview/sidebar update where applicable.

### Conversation and workspace pages

Conversations, Projects, Scheduled tasks, and File Manager follow the actual interaction: where to enter, what the screen contains, useful controls, user tasks, results, and restrictions. Retain the existing task-oriented structure unless a source-backed reorganization is approved. Do not force every page into Admin's grid/configuration order.

Distinguish main workspace controls, item/card menus, bulk actions, and controls inside a dialog. Document the applicable list, cards, composer, outputs, details, previews, and states rather than inventing elements that the screen does not have.

### Catalog resource pages

Explain the resource's purpose and how to use it, then its relevant details, authentication, access-dependent actions, and applicable create/edit/delete workflows. Keep labels and tab sets specific to the resource. Models, agents, toolsets, skills, and prompts do not all have the same tabs, authentication, version choices, or available actions. Do not add creation/deletion sections to a resource whose UI does not support them.

### Agent builders

Keep Quick App, Custom App, and DIAL Loop workflows distinct. Follow each verified create/setup/preview/save sequence, not a shared imagined sequence. Describe fields/cards in UI order and separate initial creation from editing owned or writable shared resources. Group large editor sections into meaningful stages without burying actions below the supported heading depth. Do not import a generic tutorial or code-project template into a UI walkthrough.

### Cross-cutting tasks and settings

Sharing/publishing and usage/settings explain shared concepts once, then actual controls, modes, consequences, and procedures. Distinguish sharing from publication, removing access from deleting the original, personal cost cards from model limits, and optional budget modes. Link from other pages to the owning section; retain a short local prerequisite or warning where the task needs it.

## Headings

Use one H1, H2 main sections, H3 subsections, and H4 only where needed. No deeper headings in new/changed content: the current TOC includes levels 2–4 (`docusaurus.config.js`, tableOfContents). Flag existing deeper nesting for an approved reorganization instead of flattening it automatically.

Use sentence case, preserving exact UI labels, product names, and acronyms. Prefer natural, searchable task names such as "Create a project" and "Use a toolset". Do not impose Admin's shortened "Create" heading on every Chat page. Follow each heading with useful context before its table/list/subheading; omit filler that only repeats the heading. Further reading is the closing-list exception.

## Tables

Immediately introduce each table with a meaningful sentence naming the screen, form, section, menu, or data it describes. A heading, screenshot, or bare bold label is not enough.

| Content | Preferred schema |
|---|---|
| Displayed metadata | Field, Meaning |
| Creation fields | Field, Required, Description |
| Editable configuration fields | Field, Required, Editable, Description, where those states are applicable |
| Simple controls/settings | Control or Setting, Description; add Default or Available when useful |
| Actions | Action, Description; distinguish item, screen, bulk, and dialog actions in the introduction |
| Choices/modes | Option, Description |
| View comparisons | The specific dimensions needed to explain the differences |

Use **Yes**, **No**, **Conditional**, and genuinely applicable **Not applicable** for required/editable states. Explain conditions and the mode/access level those states describe. Unknown is not No or Not applicable; investigate or report it. Display-only metadata does not need invented required/editable states.

Bold UI field/control/action/option names consistently in the first column. Use backticks for code identifiers, values, and paths. Keep descriptions short and meaningful. Put lengthy procedures outside cells and link to them. Use separate rows or nearby bullets for complex states when clearer; `<br>` does not create a real list. Complex MDX lists need rendering verification before relying on them.

## Procedures

Immediately before each numbered procedure, identify its task, such as "To share a project:". The heading alone is not that introduction. Put a task prerequisite callout before this sentence so it remains adjacent to the steps.

Use numbers for ordered actions and bullets for alternatives/options. Every step identifies a real control or action. State optional/conditional steps and useful results. Keep nesting shallow. Split a long multi-stage workflow at meaningful boundaries; do not hide necessary actions to meet a step-count target. Simple independent controls may use concise bullets instead of inventing a procedure for each.

Explain the difference between similar operations before the steps. Define modes using actual UI state, not unexplained phrases such as "UI mode". Document what becomes available, stays unchanged, is saved, or is lost only when verified.

## Callouts

Use Docusaurus admonitions, not GitHub `> [!NOTE]` alerts or bold-label blockquotes. Blank lines around the body are required by this house style to avoid formatter damage; they are not claimed as a Docusaurus parser requirement.

```markdown
:::note

Verified prerequisite, important context, or limitation.

:::
```

```markdown
:::warning[Descriptive title]

Verified consequence and what the reader should do before proceeding.

:::
```

Use the documented types `note`, `tip`, `info`, `warning`, and `danger`:

- Note: prerequisite, availability, read-only restriction, or important context.
- Tip: optional shortcut or useful alternative.
- Info: supplementary explanation that merits a distinct callout.
- Warning: data loss, security exposure, unexpected cost, service disruption, or another material unwanted result.
- Danger: a particularly severe consequence requiring immediate attention; do not use it for every routine deletion.

If an approved caution distinction is useful, use `:::warning[Caution]`, not an assumed `:::caution` type. Custom titles are supported by Docusaurus documentation; still report local rendering as unverified when it was not checked. Put callouts before the affected procedure or stage, with the cause, consequence, and action. Keep ordinary definitions in prose, not one callout per field. Avoid nesting unless necessary and verified. Inside a list, preserve consistent indentation and flag rendering uncertainty.

A secret that cannot be retrieved later needs an appropriately severe callout before the step where the user must copy/store it. Distinguish losing the value from deleting the resource; do not invent recovery instructions.

## Code, screenshots, and links

- Introduce examples with their purpose. Use a language-labeled fence, explain necessary placeholders and expected results, and do not include shell prompts or secrets. Do not claim a command/configuration was tested unless it was. Avoid inventing default values or changing example hosts merely to match a generic template.
- Preserve useful images. Inspect the actual file before proposing a retake or describing its contents. An image without optional metadata can be valid. If uninspected, report that; do not call it outdated.
- A full screen image follows its explanation; a full form/dialog image follows its procedure or completed stage. Small control/menu crops may accompany the step that uses them. Do not interrupt one numbered sequence with unrelated full-screen images.
- Use a representative capture when a screen/form/state needs illustration, and reuse an existing suitable capture rather than duplicating it across every related task. Do not require a screenshot per field or a new capture for every unchanged simple action. Essential instructions remain in text.
- Propose `<!-- SCREENSHOT OUTDATED: observed reason -->` beside a confirmed outdated image, or `<!-- SCREENSHOT NEEDED: exact state to capture -->` where a useful image is missing. Add/remove markers only within approved scope and after checking current assets.
- Never place images consecutively without meaningful text/steps. Alt text describes the actual final image, not a proposed complete menu. Keep captures readable with padding; exclude private lists and blur sensitive text. Prefer cropping saved pixels to recapturing. No live mutations or screenshot edits without approval.
- Doc links use relative numerically prefixed `.md` paths and relevant anchors. Check targets and inbound links after heading changes. Do not add redirects automatically.
- Non-index pages may end with one Further reading block of 2–6 relevant links. Index pages have none. No Next steps or Related tasks blocks. Link to actual existing content that deepens the subject, not generic hubs or duplicated self-links.
- Avoid em dashes in new prose. A Further reading link may use an em dash as the separator before its short description; that separator is formatting, not a prose aside. Preserve exact UI labels/code and do not sweep existing punctuation outside approved scope.

## Mechanical versus semantic checks

The scoped checker flags obvious syntax/style issues and missing local targets. It does not render MDX, establish required/editable values, verify every label, or prove that prose is accurate and usable. Apply the review reference after editing. Do not fix unrelated inherited findings merely to make the entire page lint clean.
