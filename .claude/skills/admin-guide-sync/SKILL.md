---
name: admin-guide-sync
description: >-
  Use when researching, updating, writing, or reviewing the DIAL Admin user
  guide or Administering DIAL section in docs_v2/6.administering-dial-new/.
  Covers release and date-window updates, individual guide pages, and
  guide-wide reviews. Do not use for unrelated DIAL services documentation.
---

# DIAL Admin User Guide

Keep the Admin user guide accurate, complete, usable, and consistent. This skill owns Admin **user-guide** work, not shared documentation processes. Its current guide root is `docs_v2/6.administering-dial-new/`; confirm the current sidebar and actual files before targeting a page. A request to update, write, research, or review that guide is in scope, whether it names a release, a time window, a feature, or a page.

## Required references

- Read [writing and formatting](references/writing-and-formatting.md) and [review](references/review.md) before proposing or making Admin guide changes. Apply the approved rules to existing pages as well as new content.
- Read [research](references/research.md) for release or date-window work and whenever a change requires product research.
- Project-level instructions and explicit user instructions take precedence. If another applicable workflow conflicts or a dependency cannot be reconciled safely, report it; do not change shared skills, plugins, settings, scripts, or unrelated documentation to resolve it.

## Workflow

1. Establish the requested target and scope: release or date-window update, individual page, full-guide review, or explicit UI-versus-docs review. Compare the current sidebar and guide files with `manifest.yaml`; report new, moved, removed, and unmapped pages. Identify uncertain baselines or unavailable evidence rather than guessing.
2. For release or date-window work, follow the staged flow: discover relevant components and covered/target versions; review release notes and available annotated release messages; identify changed source and candidate pages; gather evidence across relevant components; then reconcile each item. Use manifest mappings only as verified research leads, not proof of completeness. Report unmapped files, components, pages, and unresolved evidence; do not treat them as no changes.
3. Read the affected pages. Research relevant behavior in source, including cross-component and cross-page impacts, as described in `references/research.md`. For each relevant change, reconcile what is already covered, what needs an update, what is not applicable, and what remains unresolved.
4. Present a concise proposal with affected passages, changes, and local source file paths and line ranges. Do not cite merge requests, issues, or mutable branch links as proof; do not use source-code links in guide content or commit-pinned source links in proposals. Wait for explicit approval before any file is edited or created.
5. Apply only approved changes. Follow the page-type, writing, formatting, and source rules, preserving correct content. Review each changed page using `references/review.md`, check relevant local links, and report unresolved items and checks not performed. When a page is added, moved, or removed, propose the corresponding manifest inventory and mapping updates; make them only with explicit approval. Record unknown mappings as unverified rather than inventing them.

A release-delta review covers relevant changes and affected workflows; it is not automatically a full UI audit. A full-guide consistency review covers the whole Admin guide in approved batches and includes a separately proposed Governance overview. An explicitly requested UI-versus-docs review walks the requested UI completely and reconciles it with source and docs; if the UI cannot be used, report the limit and do not claim that review is complete.

## Optional local tools

- `scripts/resolve_version.py` reads an explicitly selected local upgrade guide and lists all main components, including those not in the manifest. A missing entry is not proof that a component was not shipped.
- `scripts/changelog.py` reads only locally available tag annotations. Treat missing tags, unknown baselines, and locally incomplete history as unresolved; verify release lineage and source independently.
- `scripts/detect.py` compares available local tags and reports candidate pages, unmatched paths, repository errors, unverified mappings, and page-inventory differences. `repo_paths` can identify repository-relative files or directory subtrees across multiple roots. An endpoint diff can miss intermediate changes or reversions; reconcile the entire interval and check the sidebar separately.
- `scripts/gather.py` reads a detector JSON report and writes complete path lists to standard output. `--include-diffs` adds untruncated local diffs; `--out` creates a new output file only when explicitly requested and never overwrites an existing file. The script does not fetch source.
- `scripts/assemble_pr.py` formats Admin page records with full paths; it does not create a PR, commit, or push. It writes a file only when `--out` is explicitly requested and never overwrites one.

Ask before running any script. Manifest-reading tools use PyYAML when available, or an installed Ruby with Psych and JSON as a fallback. Check dependencies and validate behavior for the requested target before relying on output. These tools do not prove source freshness, relevance, or guide completeness; report unverified items. Never install dependencies without explicit permission.

## Boundaries and efficiency

- Work on the Admin guide only. Read related pages in other sections when needed for context; report impacts there instead of editing them. Any necessary sidebar or other structural change requires an explicit, source-backed proposal and approval.
- Treat the manifest's page inventory as provisional. Its unverified mappings, historical repo entries, baselines, signals, and `legacy_pages` are leads, not current instructions or proof of coverage. The historical handoff and older write/capture references are not current instructions. Do not run scripts by default; validate their assumptions for the task and obtain separate approval before execution.
- Reuse evidence, investigate affected paths and workflows, and preserve existing work. Ask before launching subagents, changing model or effort, or expanding unexpectedly large research. Do not sacrifice verification or requested full-UI review depth to save tokens.
- Do not create or modify files, fetch into local repositories, install or upgrade dependencies, run a build, commit, push, or open a PR without explicit permission. For a structural change, the repository requires a build: ask the user to run it or explicitly authorize it, and report validation incomplete until it succeeds.
- Do not invent facts or silently drop correct information. Do not add source-code links or release tags or version numbers to guide text. Report the limits of local file-and-line evidence and any unverified rendering, source, UI, or links. Never claim checks passed when they were not run.
