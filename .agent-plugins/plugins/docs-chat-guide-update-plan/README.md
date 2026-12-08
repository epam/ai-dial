# docs-chat-guide-update-plan

A Claude Code plugin that plans the updates the DIAL Chat User Guide (`docs_v2/8.chat-user-guide/`) needs after the stable releases of DIAL Chat and DIAL Quick Apps. It reviews every stable release of `epam/ai-dial-chat`, `epam/ai-dial-quickapps-frontend`, and `epam/ai-dial-quickapps-backend` published from each page's `last_verified` date through today. The date itself is included; release candidates are skipped.

One research subagent per repository finds every change a chat user can see and proves it at the release. The run then writes a work order for writers and opens one pull request that adds it as `.research/chat-user-guide-<DATE>.md`. The work order has two parts:

- **Manual updates**: numbered, tickable items, each with the UI path, the page, section, and line, and what to do. The items are: retake, add, or remove a screenshot, and replace, add, or remove text.
- **Changes in the releases**: what changed for users, with links to the PRs, the release notes, and the source at the release tag.

The run does not edit guide text, images, sidebar entries, or `last_verified`. Its planning commit adds only the work order. The work order records the fixed research cutoff, exact targets, date gaps, and whether the research is writer-ready, needs more research, or needs an owner decision. Writers complete approved updates and verification on the same branch before advancing any page date; use the cutoff actually covered, not a later finishing date that would skip intervening releases.

The PR is titled `[DIAL Loop]: Chat update proposal for releases from <START> to <DATE>`. Manual updates, partial date coverage, and required research/decision blockers keep it a draft when supported, otherwise explicitly not ready to merge. A new run stops while an earlier plan PR is open.

Coverage reconciles component diffs, component release notes, and the DIAL platform release notes/upgrade guide, including cross-component and optional features. Every relevant finding/question receives an evidence-backed disposition. Proposed actions need controlling implementation, conditions, complete affected workflow checks, and comparison with the actual existing image. Required unknowns remain explicit; major new areas get researched owner-decision packages. Structural checks validate these records but cannot prove semantic correctness, so a targeted source-based review remains mandatory.

## Skills and subagent

| Component | Invoked by | Role |
|---|---|---|
| `/docs-chat-guide-update-plan:plan` | you | the task: principles, scope, authorized actions, the nine-step workflow |
| `docs-chat-guide-update-plan:guide-map` | Claude | the guide's pages and UI paths, source areas per page, UI with no page, screenshots, inventory, text hits |
| `docs-chat-guide-update-plan:releases` | Claude | release windows, starting and checking the researchers |
| `docs-chat-guide-update-plan:repo-research` | the researcher | clone, change list, what users see, proof, routing, the findings file |
| `docs-chat-guide-update-plan:work-order` | Claude | from findings to items, item types and format, screenshot rules, the work order file, the PR body |
| `docs-chat-guide-update-plan:checks` | Claude | `plan_checks.py` on the work order, the branch, and the PR body, the frontmatter linter, Verification |
| `docs-chat-guide-update-plan:pr` | Claude | open-PR check, work-order-only commit/PR, unchanged dates, writer completion handoff |
| `docs-chat-guide-update-plan:release-researcher` (subagent) | Claude | researches one repository with read-only tools and writes its findings file |

`plan` has `disable-model-invocation: true`: it pushes and opens a PR, so only you start it. The workflow skills have `user-invocable: false`. The subagent has no Agent or Edit tool and starts without `CLAUDE.md`: everything it needs is in its definition, its prompt, and `repo-research`.

The scripts use only the Python 3 standard library and `git`:

| Script | Does |
|---|---|
| `guide-map/scripts/guide_inventory.py` | lists the guide's pages in menu order with `last_verified`, headings and anchors, images and alt text, and bold UI labels |
| `guide-map/scripts/text_hits.py` | finds the guide lines that quote UI text the releases changed or removed, strong (bold, code, quote, alt, heading) or weak |
| `releases/scripts/release_windows.py` | per repository and `last_verified` date: the baseline, the target, and the stable releases to review, with their notes; release candidates, drafts, and older-line backports ignored |
| `repo-research/scripts/ui_changes.py` | per window: UI text, user-visible files, specs, routes and flags, `@epam/*` packages, the Quick Apps schema, tools, and stage names, each with the first release that ships it; the release-note items, one per PR |
| `checks/scripts/plan_checks.py` | checks structure/references, recorded implementation and image evidence, three-source coverage/readiness, a work-order-only planning diff, and the PR body; `--ready` checks completed items without rechecking obsolete edit locations |
| `checks/scripts/test_plan_checks.py` | synthetic regression tests for release gaps, required dispositions, evidence records, image checks, completion, and unchanged planning dates; no network or real git commits |

## Install

This folder is both the plugin and a one-plugin marketplace of the same name. From the root of the `ai-dial` checkout:

```bash
claude plugin validate ./.agent-plugins/plugins/docs-chat-guide-update-plan
claude plugin marketplace add ./.agent-plugins/plugins/docs-chat-guide-update-plan
claude plugin install docs-chat-guide-update-plan@docs-chat-guide-update-plan
```

For one session only, without installing:

```bash
claude --plugin-dir ./.agent-plugins/plugins/docs-chat-guide-update-plan
```

The machine that runs it needs a clone of `epam/ai-dial`, Python 3, `git`, and network access to clone the three repositories. `node_modules/` is needed only for the frontmatter linter. It needs a GitHub account that can push branches and open PRs, drafts where the route allows, in `epam/ai-dial`, through `gh` or the environment's own pull-request tool. Reading the three public repositories needs no extra rights, but `gh` avoids the REST API's rate limit.

## Run

As a command, from the root of the `ai-dial` checkout:

```text
/docs-chat-guide-update-plan:plan
/docs-chat-guide-update-plan:plan dry run
/docs-chat-guide-update-plan:plan since 2026-10-01 review first
```

As a system prompt: `.agent-plugins/sys-prompts/docs-chat-guide-update-plan.md` delegates to the plugin's plan instructions rather than duplicating them. With it loaded, a plain message such as "Plan the chat guide updates" starts the same corrected workflow. Each researcher can take ten minutes or more. A `claude -p` run stops background work after 10 idle minutes by default, so raise that cap:

```bash
CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS=0 claude --plugin-dir ./.agent-plugins/plugins/docs-chat-guide-update-plan \
  --append-system-prompt-file ./.agent-plugins/sys-prompts/docs-chat-guide-update-plan.md \
  -p "Plan the chat guide updates"
```

| Option | Effect |
|---|---|
| `since <YYYY-MM-DD>` | select that start date, preserve original page baselines, and report excluded intervals as partial coverage |
| `dry run` | research and write the work order to the run's work folder, then report; no checkout edits, branch, push, or PR |
| `review first` | stop after the summary and wait for approval before adding the work order and opening the PR |

What a run leaves:

- **one planning PR** adding only `.research/chat-user-guide-<YYYY-MM-DD>.md` (`-2`, `-3` when that name exists). It stays gated while manual items, required questions, or date gaps remain. Page verification dates are unchanged by the planner.
- **no PR** when neither the component changes nor the mandatory platform check identifies guide work, or when the run stops; the report says why.
- **the run's work folder** (`mktemp -d`), with the clones, each researcher's `findings.md` and `ui_changes.json`, the text hits, the ledger, `work-order.md`, and `pr-body.md`.
