# Admin guide writing and formatting

Apply these rules to new content and to the later review of the entire Admin guide. Preserve useful, accurate content and existing user changes; do not rewrite unrelated material merely to match a template. Any substantive reorganization or removal needs evidence and explicit approval.

## Frontmatter

Use `type: explanation` for overview pages and `type: user-guide` for other Admin guide pages. After every approved page change, including a screenshot-marker-only change, update `last_verified` to the date of the change. The date alone does not establish full-page verification; report what was checked and what remains unverified. The repository's frontmatter checker does not currently accept `user-guide`: report this discrepancy rather than changing the type merely to satisfy it.

## Writing

- Write for administrators, including new users, and for AI agents retrieving an individual section. Each section must provide the context and instructions needed for its task or subject; link to supporting information where needed. Introduce concepts before referring to them. Explain shared information once on its owning page and link elsewhere, retaining the context needed to complete the task.
- Open with what the subject is and what it is for, not a summary of what the page describes. Make the narrative logical and connected. Avoid walls of text, detached statements, marketing, filler, and unnecessary volume; provide enough detail for understanding and action.
- For each documented field, control, action, or parameter, explain what it controls and what the user does with it. Include choices, conditions, defaults, effects, prerequisites, and results when relevant and verified. Do not merely restate the label. If a meaning is unknown, investigate or flag it; do not invent an explanation.
- State the real cause of a condition. Verify actual behavior, control type, and view-specific differences; never generalize from one example or entity. Adapt source material into meaningful user instructions rather than copying technical prose blindly. Provide verified examples for complex workflows or configurations.
- Use consistent language and definitions: DIAL and component names as required by `CLAUDE.md`; DIAL API; Toolset/Toolsets, one word; and distinct meanings for Application, Adapter, and Interceptor. Preserve exact UI labels and code identifiers. Do not use deprecated Assistant or Addon terminology in new content.
- Do not introduce release tags or version numbers in guide prose, or source-code links in the guide. Use useful links to existing documentation instead. Ask: **Would a new user understand this and know what to do?**

## Page types and order

Choose the template that matches the page's purpose. Omit a part only when it is not applicable; do not invent UI or force a different workflow into a screen template.

### Section overview

Explain the section's purpose, concepts, and shared background. Use one `#` title and `##` sections. Describe and link to every page in the section; when a page is added, propose the corresponding overview update. An overview has no Further reading block. The future guide-wide work should propose a Governance overview describing its capabilities, linking its pages and related governance documentation; do not create it without an approved, source-backed structural proposal.

### Screen and configuration page

Use this consistent order where applicable:

1. Introduction and necessary background.
2. **Main screen**: folders, grid columns, controls, and actions, in that order.
3. **Create**, followed by other applicable main-screen workflows such as **Duplicate**, **Import**, and **Export**.
4. **Configuration**: explain the screen, then its screen-wide controls; describe **Properties** and other configuration sections in UI order; place **JSON editor** after those sections.
5. **Delete** at the end of task content.
6. **Further reading**, when relevant.

An action table summarizes what an action does. Use a separate procedure for a substantial or risk-bearing action, linking to it instead of duplicating the steps. Explain availability and permissions. Do not invent actions or sections just to fill the template.

### Workflow or analysis page

Organize around the reader's tasks and the actual UI, rather than forcing a configuration-screen order. Apply the same writing, heading, table, procedure, callout, image, and link rules.

## Headings

- Use one `#` page title, `##` main sections, `###` subsections, and `####` only when needed. Avoid deeper nesting. Do not mechanically flatten existing content or change anchors without checking their inbound links and obtaining approval for the reorganization.
- Use sentence case, preserving product names, acronyms, and exact UI labels. Use consistent names for the same concept: **Main screen**, **Grid columns**, **Controls**, **Row actions**, **Folder actions**, **Configuration**, **Properties**, **JSON editor**, and **Delete** where applicable. Do not include the word "tab" in headings.
- When the page subject makes the object clear, use **Create**, not "Create model" or "Create a model". When another object must be named to distinguish the task, use natural articles, for example **Create a folder** or **Create an API key**. Name the object in the sentence introducing the procedure.
- Follow every heading with a concise, meaningful explanation before a table, list, or nested heading. Do not insert filler that merely repeats the heading.

## Tables

Introduce each table by explaining the group. Use the following consistent schemas for the same kind of content:

| Content | Columns |
|---|---|
| Grid columns | Column, Description |
| Controls | Control, Description |
| Actions | Action, Description |
| Creation form fields | Field, Required, Description |
| Configuration fields | Field, Required, Editable, Description |
| Options or modes | Option, Description |

Use **Yes**, **No**, or **Conditional** for Required and Editable, explaining any condition in the description. Use **Not applicable** only when the concept genuinely does not apply, never for an unknown value. State the context: for example, whether editability is after creation and whether a whole view is read-only. Verify required and editable states; flag unknowns. Add a useful column such as Default or Available for when necessary rather than discarding distinctions.

Use exact UI labels in **bold**, and backticks for code identifiers, literal values, and paths. Make descriptions short but meaningful. Use real lists inside a cell for multiple options, states, or conditions when this aids scanning; verify the chosen MDX syntax renders as a list, rather than assuming line breaks make one. Put lengthy procedures outside the table and link to them.

## Procedures and lists

- Introduce **every** numbered procedure immediately with a sentence naming its task, for example "To create a role:". Do this even when the heading names the task; introduce separate procedures separately.
- Use a numbered list whenever actions must be performed in order. Aim for five steps or fewer for a simple task; split longer procedures into meaningful stages when helpful, but do not omit, hide, or artificially combine necessary actions to meet a count.
- Make each step actionable. Identify optional or conditional steps and give the expected result when useful. Use bullets for unordered options, alternatives, and conditions. Keep nesting shallow.

## Callouts

Use callouts when information needs attention; don't bury it in a paragraph. Place each near its subject and before the relevant action when needed. State the consequence and what the reader should do. Select the type from the verified facts:

- **Note:** important context, prerequisite, or limitation.
- **Tip:** optional shortcut or useful alternative.
- **Caution:** a choice or behavior that can cause an unwanted result or corrective work.
- **Warning:** significant risk, such as data loss, service disruption, security exposure, or unexpected cost.
- **Danger:** particularly severe or irreversible consequences requiring immediate attention.

Use Docusaurus admonitions. For a Caution, the proposed syntax is `:::warning[Caution]`; verify its rendering in this project before relying on the custom title. If it cannot be verified, flag that limitation and use a supported warning rather than asserting `:::caution` works. Review existing callouts for appropriate severity during the guide-wide review; do not blindly convert them.

## Code, images, and links

- Introduce each example with its purpose and context. Use a fenced block with a language label such as `json`, `yaml`, `bash`, or `text`. Explain placeholders, important parameters, and expected results. Check copyable commands for shell prompts, missing inputs, and unexplained placeholders; report whether the example was actually tested. Use verified, user-oriented examples; do not invent defaults or expose credentials, private hostnames, or sensitive data.
- Include a main-screen screenshot on each screen-oriented page. Add supporting screenshots where a complex form, state, or procedure is easier to understand visually; do not require an image for every field or simple action. Preserve useful existing images.
- An overview image shows a whole screen, window, or concept: place it after the explanatory text. A supporting image shows a control, state, or step: place it where it helps, including within a procedure or table when the format supports it. Use descriptive alt text, readable framing, and only images that add value.
- When a useful screenshot is missing, propose a nearby `<!-- SCREENSHOT NEEDED: what to capture -->` comment. When an existing screenshot is confirmed outdated, propose `<!-- SCREENSHOT OUTDATED: reason -->` next to it, even if no prose change is needed. If an image cannot be checked, report it as unverified instead of calling it outdated. Add comments only after approval and report captures needed.
- Never place several images consecutively. Separate them with relevant explanatory text or steps, not filler. Inspect existing images before proposing changes; flag an image that contradicts the text. Preserve enough context, avoid clipping, and include padding around isolated crops. Crop an existing capture locally instead of retaking it when the pixels already suffice. Exclude sensitive material or blur only what needs redaction; never expose private lists, credentials, names, or environment hostnames. Do not create, modify, or delete live data without explicit approval.
- Use descriptive link text and relative, numerically prefixed `.md` paths between documentation pages; verify files and anchors. Link to the specific relevant section. A non-index page may end with at most one `## Further reading` block of 2–6 relevant links; `0.index.md` pages have none. Do not add `Next steps` or `Related tasks` blocks.
- Avoid em dashes in new prose; do not alter exact UI labels or code to enforce punctuation. Do not rewrite existing punctuation outside approved scope.
