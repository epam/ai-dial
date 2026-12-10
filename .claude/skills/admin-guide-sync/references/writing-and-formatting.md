# Admin guide writing and formatting

Apply these rules to new content and to the later review of the entire Admin guide. Preserve useful, accurate content and existing user changes; do not rewrite unrelated material merely to match a template. Any substantive reorganization or removal needs evidence and explicit approval.

## Frontmatter

Use `type: explanation` for overview pages and `type: user-guide` for other Admin guide pages. After every approved page change, including a screenshot-marker-only change, update `last_verified` to the date of the change. The date alone does not establish full-page verification; report what was checked and what remains unverified. The repository's frontmatter checker does not currently accept `user-guide`: report this discrepancy rather than changing the type merely to satisfy it.

## Writing

- Write for administrators, including new users, and for AI agents retrieving an individual section. Each section must provide the context and instructions needed for its task or subject; link to supporting information where needed. Explain non-obvious concepts at their first use across prose, headings, tables, and procedures. Disambiguate a word or label used for different things in different contexts, and name the object it describes. Explain shared information once on its owning page and link elsewhere, retaining the context needed to complete the task.
- Open with what the subject is and what it is for, not a summary of what the page describes. For a screen-oriented page, use the sequence **concept → purpose → relationships → screen capabilities**: explain the subject and its use before saying what administrators can do on the screen. Make the narrative logical and connected. State the actual screen scope; avoid wording that implies unexplained alternative populations, such as "all items managed in DIAL Admin." Avoid walls of text, detached statements, marketing, filler, and unnecessary volume; provide enough detail for understanding and action.
- For each documented field, control, action, or parameter, explain what it controls and what the user does with it. State its scope and units, and explain why related controls are separate. Include choices, conditions, defaults, effects, prerequisites, and results when relevant and verified. Do not merely restate the label. If a meaning is unknown, investigate or flag it; do not invent an explanation.
- Before a workflow's steps, explain why an administrator would choose it and what outcome distinguishes it from similar operations. For example, explain the purpose of duplication rather than only saying that it creates a copy. Define modes through their visible controls or screens, such as "when JSON Editor is switched off," instead of using unexplained terms such as "UI mode." Avoid commentary about the documentation itself, such as "the procedure includes a representative screenshot"; connect explanatory text and links to the administrator's task.
- State the real cause of a condition. Verify actual behavior, control type, and view-specific differences; never generalize from one example or entity. For switches and reset actions, verify both states and the saved result: whether the action only changes visibility, clears values, restores defaults, or changes inheritance. Explain applicable consequences, what remains unaffected, and whether re-enabling restores previous values. Do not infer these effects from the label. Adapt source material into meaningful user instructions rather than copying technical prose blindly. Provide verified examples for complex workflows or configurations.
- For each significant workflow or setting, distinguish reading or previewing from running, calling an external service, or writing data. Explain when a change takes effect, what existing data or queued work it affects, and what it leaves unchanged when relevant and verified. Compare UI labels and messages with implementation, and report disagreements or unknowns rather than presenting either as settled fact.
- Use consistent language and definitions: DIAL and component names as required by `CLAUDE.md`; DIAL API; Toolset/Toolsets, one word; and distinct meanings for Application, Adapter, and Interceptor. Preserve exact UI labels and code identifiers. Do not use deprecated Assistant or Addon terminology in new content.
- Do not introduce release tags or version numbers in guide prose, or source-code links in the guide. Use useful links to existing documentation instead. Ask: **Would a new user understand this and know what to do?**

## Page types and order

Choose the template that matches the page's purpose. Omit a part only when it is not applicable; do not invent UI or force a different workflow into a screen template.

### Section overview

Explain the section's purpose, concepts, and shared background. Use one `#` title and `##` sections. Describe and link to every page in the section; when a page is added, propose the corresponding overview update. An overview has no Further reading block. The future guide-wide work should propose a Governance overview describing its capabilities, linking its pages and related governance documentation; do not create it without an approved, source-backed structural proposal.

### Screen and configuration page

Use the following structure for screen and configuration pages. The hierarchy and names must be consistent across pages; the content must reflect the documented screen.

1. **Introduction:** Explain what the subject represents, what it is used for, and how it connects to other relevant entities or workflows. Provide the background needed to understand the configuration, not merely a list of available settings. Distinguish operations that look similar but have different purposes.
2. **`## Main screen`:** Explain what the screen lists or manages, followed by its overview screenshot. Describe applicable elements under these separate subsections, in order:
   - **`### Folders`:** Explain where and how the records are stored before describing the folders that represent that storage. Cover hierarchy, navigation, and differences between folders or views. Distinguish configuration-file sources from resource/blob storage; do not assume that a UI folder is a filesystem directory. On a single-folder screen, state that there is only one folder and name it instead of referring to an unexplained "selected folder."
   - **`### Grid columns`:** A **Column / Description** table explaining each column and its availability.
   - **`### Controls`:** A **Control / Description** table explaining screen-level controls, their effects, and availability. Introduce the controls through their actual location and use, rather than mechanically listing the actions they perform. Describe bulk selection and its available operations here.
   - **`### Row actions`:** An **Action / Description** table explaining actions in an individual row's menu and their availability. Do not mix bulk-selection operations into the row-menu introduction or table.
   - **`### Folder actions`:** An **Action / Description** table explaining folder actions and their availability.
3. **`## Create`:** The creation procedure, followed by other applicable workflows such as **Duplicate**, **Import**, and **Export**, each in its own main section.
4. **`## Configuration`:** Explain how to open the configuration screen and its purpose. Describe screen-wide controls first, then **`### Properties`** and other configuration sections in UI order. Review each configuration section as its own UI surface. Describe its fields or grid columns, controls, and row actions before its procedures, where applicable. Explain grouped settings through their actual inputs; a row describing an entire group does not replace descriptions of its individual fields. Preserve UI order and stay within the heading-depth limit. Place **`### JSON editor`** after those sections.
5. **`## Delete`:** Place deletion instructions after configuration and other task content.
6. **`## Further reading`:** Include only when relevant, following the link rules.

Introduce every subsection and table with meaningful context. Action tables summarize actions; substantial or risk-bearing actions need separate procedures linked from the table.

**Review completeness**

Check every applicable part of this structure, not only existing headings. Information buried in another section or a comparison table does not replace a required subsection. Reorganize it without losing distinctions or useful context. Propose missing verified coverage. Omit a subsection only when its elements genuinely do not exist; report unverified applicability rather than treating it as absent. Use evidence for the release documented by the guide.

Before presenting a page proposal, check the whole page against these requirements:

- Every applicable section and subsection is present in the prescribed order.
- A new administrator can explain what the subject is for, how it is used, how its settings relate, and what happens when important controls change. Correct headings and tables alone do not establish a complete page.
- Every table has an immediately preceding, specific introduction, the complete schema, and consistent name formatting in its first column.
- Configuration-field tables state the required-state and editability context; unknown values are investigated or reported as unresolved.
- Task prerequisites and availability or read-only restrictions are placed in appropriate callouts before the affected instructions.
- Inspect existing captures and assess each workflow for a useful screenshot. Prioritize main screens, complex or branching forms, and informative states. A simple confirmation does not need a capture or marker solely because it exists when the text explains the action and its consequences.
- Every removal or relocation is accounted for, preserving existing information, distinctions, links, and useful images.

Report unresolved checks explicitly. Completing one subsection does not establish that the whole page follows the formatting rules.

### Workflow or analysis page

Organize around the reader's tasks and the actual UI, rather than forcing a configuration-screen order. Apply the same writing, heading, table, procedure, callout, image, and link rules.

## Headings

- Use one `#` page title, `##` main sections, `###` subsections, and `####` only when needed. Avoid deeper nesting. Do not mechanically flatten existing content or change anchors without checking their inbound links and obtaining approval for the reorganization.
- Use sentence case, preserving product names, acronyms, and exact UI labels. Use consistent names for the same concept: **Main screen**, **Grid columns**, **Controls**, **Row actions**, **Folder actions**, **Configuration**, **Properties**, **JSON editor**, and **Delete** where applicable. Do not include the word "tab" in headings.
- When the page subject makes the object clear, use **Create**, not "Create model" or "Create a model". When another object must be named to distinguish the task, use natural articles, for example **Create a folder** or **Create an API key**. Name the object in the sentence introducing the procedure.
- Follow every heading with a concise, meaningful explanation before a table, list, or nested heading. Do not insert filler that merely repeats the heading. A controls introduction should identify where the controls appear and how the reader uses them; it should not attribute a disconnected list of capabilities to "the controls."
- Use a heading when it helps readers find a distinct subject or task, not merely to label a small block of facts. Name the subject rather than using a vague label; preserve exact UI labels when they are navigation targets.

## Tables

Immediately before every table, write a meaningful sentence identifying what its rows describe and where those elements appear. Name the relevant screen, configuration section, form, grid, or menu. For an action table, distinguish screen-level, row, folder, and configuration-section actions. A heading, screenshot, earlier paragraph, or vague label such as "Available actions" is not a sufficient introduction.

Use the following consistent schemas for the same kind of content:

| Content | Columns |
|---|---|
| Grid columns | Column, Description |
| Controls | Control, Description |
| Actions | Action, Description |
| Creation form fields | Field, Required, Description |
| Configuration fields | Field, Required, Editable, Description |
| Options or modes | Option, Description |

Use the complete schema for each table type. Creation-form field tables must include **Required**; configuration-field tables must include both **Required** and **Editable**. Do not omit these columns because the information appears in prose or screenshots. Define what Required means and which source, mode, and access level the Editable values describe in the relevant section. Nearby tables that share this context can use one explanation; restate it when the context changes or a table would otherwise be ambiguous on its own. Avoid repetitive "definitions above" or "definitions below" boilerplate. For example, distinguish platform records with edit access from a file-sourced, entirely read-only view.

Use **Yes**, **No**, or **Conditional** for Required and Editable, explaining any condition in the description. Use **Not applicable** only when the concept genuinely does not apply, such as Required for metadata displayed as text rather than entered in a form. Never use it for an unknown value. Do not use blanks or dashes as status values. Verify required and editable states; investigate unknowns or report them as unresolved before proposing values. Add a useful column such as Default or Available for when necessary rather than discarding distinctions.

Bold every field, column, control, action, or option name in the first column consistently, including descriptive names such as **Column sorting** or **Row selection**. Preserve exact UI labels; a descriptive name must not imply that the UI has a label or button with that name. Use backticks for code identifiers, literal values, and paths. Make descriptions short but meaningful. Use real lists inside a cell for multiple options, states, or conditions when this aids scanning; verify the chosen MDX syntax renders as a list, rather than assuming line breaks make one. Put lengthy procedures outside the table and link to them.

## Procedures and lists

- Introduce **every** numbered procedure immediately with a sentence naming its task, for example "To create a role:". Do this even when the heading names the task; introduce separate procedures separately.
- Use a numbered list whenever actions must be performed in order. Aim for five steps or fewer for a simple task; split longer procedures into meaningful stages when helpful, but do not omit, hide, or artificially combine necessary actions to meet a count.
- Make each step actionable. Identify optional or conditional steps and give the expected result when useful. Use bullets for unordered options, alternatives, and conditions. Keep nesting shallow.
- When a complex configuration needs a worked example, connect the prerequisites, key choices, save or activation, and outcome check in one source-backed path. Use valid example values and explain the expected result. Report whether the example was executed or only checked against source; do not invent inputs or results.

## Callouts

Use callouts when information needs attention; don't bury it in a paragraph. Put task-specific prerequisites, unavailable operations, storage-source restrictions, and read-only limitations in a **Note** before the affected procedure. Put verified workflow-wide requirements, such as having at least one assigned role or selection, in a prominent **Note** before the affected instructions; a requirement buried in a step or field table is insufficient. Place the note before the task-naming sentence so that sentence remains immediately before the numbered steps. Availability information may also appear in summary tables, but a table does not replace the procedure's note. Keep ordinary definitions in explanatory prose; do not turn every table-cell condition into a separate callout.

For consequences that warrant a higher severity, choose the type from verified facts and explain the consequence and what the reader should do:

- **Note:** important context, prerequisite, or limitation.
- **Tip:** optional shortcut or useful alternative.
- **Caution:** a choice or behavior that can cause an unwanted result or corrective work.
- **Warning:** significant risk, such as data loss, service disruption, security exposure, or unexpected cost.
- **Danger:** particularly severe or irreversible consequences requiring immediate attention.

For one-time secret values or other information that cannot be retrieved after closing a dialog, put a **Caution** or **Warning**, chosen according to the verified consequence, before the affected workflow or stage. State what must be copied or stored, when the opportunity ends, and what becomes unavailable. Retain the actionable copy/save step; the callout does not replace it. Distinguish losing access to a secret value from deleting the resource itself, and describe recovery only when verified.

Use Docusaurus admonitions. For a Caution, the proposed syntax is `:::warning[Caution]`; verify its rendering in this project before relying on the custom title. If it cannot be verified, flag that limitation and use a supported warning rather than asserting `:::caution` works. Review existing callouts for appropriate severity during the guide-wide review; do not blindly convert them.

## Code, images, and links

- Introduce each example with its purpose and context. Use a fenced block with a language label such as `json`, `yaml`, `bash`, or `text`. Explain placeholders, important parameters, and expected results. Check copyable commands for shell prompts, missing inputs, and unexplained placeholders; report whether the example was actually tested. Use verified, user-oriented examples; do not invent defaults or expose credentials, private hostnames, or sensitive data.
- Include a main-screen screenshot on each screen-oriented page. Preserve useful existing images.
- Assess each documented workflow's forms, dialogs, and confirmations for their instructional value. Prioritize captures of multi-field or branching forms, important choices, and states or results that help readers understand the task. When a useful capture is missing, propose a nearby `<!-- SCREENSHOT NEEDED: what to capture -->` marker. A simple confirmation is optional when the text clearly explains the action and its consequences; do not request a capture solely because the dialog exists. If the resulting form or dialog merits a capture, an image of the originating action menu does not replace it. Individual fields and simple actions without a separate view do not each need an image.
- An overview image shows a whole screen, window, or concept: place it after the explanatory text. Place a full workflow form, dialog, or confirmation screenshot after the related procedure or completed stage, not between that flow's numbered steps. A cropped button, control, action menu, or supporting state can appear inline beside the step or table entry that uses it. For multi-dialog workflows, use meaningful stages with an introduced procedure and its screenshot or capture marker after each completed stage; do not interrupt a single flow with full-dialog images or add detached captions merely to separate images. Apply the same placement rule to screenshot-needed markers. Use descriptive alt text, readable framing, and only images that add value.
- When a useful screenshot is missing, propose a nearby `<!-- SCREENSHOT NEEDED: what to capture -->` comment. When an existing screenshot is confirmed outdated, propose `<!-- SCREENSHOT OUTDATED: reason -->` next to it, even if no prose change is needed. If an image cannot be checked, report it as unverified instead of calling it outdated. Add comments only after approval and report captures needed.
- Never place several images consecutively. Separate them with relevant explanatory text or steps, not filler. Inspect existing images before proposing changes; flag an image that contradicts the text. Preserve enough context, avoid clipping, and include padding around isolated crops. Crop an existing capture locally instead of retaking it when the pixels already suffice. Exclude sensitive material or blur only what needs redaction; never expose private lists, credentials, names, or environment hostnames. Do not create, modify, or delete live data without explicit approval.
- Use descriptive link text and relative, numerically prefixed `.md` paths between documentation pages; verify files and anchors. Link to the specific relevant section. A non-index page may end with at most one `## Further reading` block of 2–6 relevant links; `0.index.md` pages have none. Do not add `Next steps` or `Related tasks` blocks.
- Avoid em dashes in new prose; do not alter exact UI labels or code to enforce punctuation. Do not rewrite existing punctuation outside approved scope.
