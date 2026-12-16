# Admin guide research

Use this process for a release update, a date-window update, or any Admin guide change that needs product research. Do not assume the legacy manifest or its page map describes the current guide.

## Set the scope

- Identify the requested platform release or date window, the relevant guide pages, and the guide's existing coverage. Ask when the target or the boundaries of a date window are unclear. A page's `last_verified` date alone does not prove what it covers.
- Establish the previously covered and target component releases where evidence permits. If the baseline or what was shipped cannot be established, report the gap; do not assume completeness.
- Use the DIAL release documents at https://github.com/epam/ai-dial/tree/main/docs/releases as a discovery source for platform releases and component selections. Read the general DIAL release notes for the broader context and the relevant components' release notes for detail, including annotated release messages when available. These discovery sources are not substitutes for source-code verification.
- Discover all components relevant to the affected administrator workflows, including DIAL Admin, DIAL Core, Deployment, Evaluation, Analytics, and other components when applicable. Do not limit the review to the five repositories in the old manifest.

## Investigate and reconcile

1. For each relevant component, review the entire interval between the previously covered and target releases, including intermediate releases, patches, fixes, and reversions. For a patch target, also review the initial release in that series for context, even if it predates the interval; do not report already covered behavior as new. For a date window, use its agreed boundaries and verify which changes were actually shipped when a shipped claim is needed.
2. Read the relevant existing pages once. Follow each change into its affected UI and implementation, including backend or cross-component behavior where needed. Compare specifications and notes against code; they can be incomplete or stale. Check the relevant source checkout against its upstream target before relying on it. If verification needs a fetch or other local changes, obtain approval first.
3. Determine how the change affects the primary area, then search for related Admin pages, shared explanations, workflows, screenshots, and section overviews. Investigate relevant dependencies and security-sensitive or conditional behavior. Record relevant findings outside the Admin guide without editing those pages.
4. Reconcile each relevant item as **already covered**, **update needed**, **not applicable**, or **unresolved**, with the affected passage and supporting local source file and line range. Distinguish findings from inference. Check surprising negatives and removals independently; absence in one view does not prove removal from the product.
5. Present one concise proposal with the evidence, affected pages, proposed changes, and unresolved items. Wait for explicit approval before changing or creating any file. Do not silently broaden a large investigation: report progress and ask first.

Release notes and other discovery material guide research; do not cite a merge request, pull request, issue, or mutable branch as proof. Do not add source-code links to the guide or use commit-pinned source links in proposals. Cite local source file paths and line ranges instead, and acknowledge that local references can change with the checkout. Do not mention release tags or version numbers in guide text or source links. Link readers to relevant documentation when it helps them use the product. Never publish an unsupported claim as fact.

## Efficiency and limits

Research each change once, reuse verified evidence, and use targeted excerpts rather than repeatedly sweeping whole repositories. Preserve depth for affected behavior and cross-page impacts. Do not launch subagents, change models or effort, install dependencies, or run scripts by default. Ask before subagents or changes to local repositories. A release-delta review is not a full UI audit; report any verification limits. Do not advance the old manifest baseline automatically.
