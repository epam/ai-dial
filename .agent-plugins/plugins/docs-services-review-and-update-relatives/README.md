# docs-services-review-and-update-relatives

A Claude Code plugin that runs the monthly **global docs sync** of `epam/ai-dial`. It reviews every commit that landed on `development` in the last month and brings the Overview (`docs_v2/1.overview.md`) and the four guide sections (Understand DIAL, Connecting to DIAL, Building with DIAL, and Operating DIAL) in line with it. It adds, updates, or removes only what the month made false, broken, or incomplete for their readers. `2.understand-dial/5.security-and-governance/` is read only: what it needs goes into the PR body as suggested changes. Every run sets `last_verified` to the run's date on every page of the five targets, the security folder included, and opens one pull request against `development`, titled `[DIAL Loop]: Global docs sync from <START>, to <TODAY>`.

Run the service syncs for a release first with the companion plugin, `docs-services-release-sync`, so the service pages are current; this plugin carries their changes into the target pages once they land, on their own or through an aggregation PR of the `docs-loop-pr-aggregation` plugin.

## Skills

| Skill | Invoked by | Role |
|---|---|---|
| `/docs-services-review-and-update-relatives:align` | you | the task: principles, scope, authorized actions, the ten-step workflow |
| `docs-services-review-and-update-relatives:sections` | Claude, or you | the Overview, the four sections, the security folder, the topic map from sources to target pages, hub pages, stale-prone versions |
| `docs-services-review-and-update-relatives:sources` | Claude | the window of commits on `development`, their PRs and descriptions, the net content changes, the release digest, the month summary, the ledger |
| `docs-services-review-and-update-relatives:impact` | Claude | where changes touch the targets, the test, verdicts (`suggest` for the security folder), proof, proportion, adding and removing, the Overview's rules, worked examples |
| `docs-services-review-and-update-relatives:style` | Claude, or you | voice, readability, admonitions by section, the Overview's forms, edit patterns |
| `docs-services-review-and-update-relatives:docs-map` | Claude, or you | what may be edited, links, frontmatter, the `last_verified` command, MDX, search recipes |
| `docs-services-review-and-update-relatives:checks` | Claude | verification and how to classify failures |
| `docs-services-review-and-update-relatives:pr` | Claude | branch, commit, the `[DIAL Loop]: Global docs sync` title, the PR body: files to review, suggested changes, reviewed commits |

`align` has `disable-model-invocation: true`: it commits and pushes, so only you start it. The workflow skills have `user-invocable: false`; Claude loads them during a run.

The scripts use only the Python 3 standard library and `git`. `window.py` reads the list of merged PRs from GitHub, with `gh` or the public API; the other scripts read only the checkout.

| Script | Does |
|---|---|
| `sources/scripts/window.py` | the range of commits that landed on `development` in the window, each first-parent commit as a unit with its PRs and role, the PR descriptions, the start moved past a bulk import or an earlier sync; stops while a global docs sync PR is open |
| `sources/scripts/source_changes.py` | the window's net content change per page over `docs_v2/`, `docs/releases/`, and `sidebars-v2.js`, with the commits and PRs behind it; target pages as sources for the other target pages; paths outside the docs that the range removed |
| `sources/scripts/release_digest.py` | the release notes and upgrade notes of each release the range changed, searched in the source and target pages |
| `impact/scripts/impact.py` | per target page, the triggers ranked high, medium, and low; the changes and release features with no trigger |
| `checks/scripts/guide_checks.py` | scope, the read-only security folder, `last_verified` on every target page, frontmatter, style, admonitions, readability; the pages with content changes |
| `checks/scripts/check_links.py` | relative links, anchors, sidebar ids |
| `checks/scripts/repo_refs.py` | paths in this repository that a target page points to and that no longer exist |

## Install

This folder is both the plugin and a one-plugin marketplace of the same name. From the root of the `ai-dial` checkout:

```bash
claude plugin validate ./.agent-plugins/plugins/docs-services-review-and-update-relatives
claude plugin marketplace add ./.agent-plugins/plugins/docs-services-review-and-update-relatives
claude plugin install docs-services-review-and-update-relatives@docs-services-review-and-update-relatives
```

Inside a session, the same is `/plugin marketplace add ./.agent-plugins/plugins/docs-services-review-and-update-relatives` and `/plugin install docs-services-review-and-update-relatives@docs-services-review-and-update-relatives`. A local marketplace picks up edits at the next session start or after `/reload-plugins`.

For one session only, without installing:

```bash
claude --plugin-dir ./.agent-plugins/plugins/docs-services-review-and-update-relatives
```

The machine that runs it needs a clone of `epam/ai-dial` with `node_modules/` for the build, Python 3, and `git`. To open the PR it uses `gh` when `origin` and `gh` work, otherwise the environment's own pull-request tool; with neither, it commits on its branch and reports that.

## Run

From the root of the `ai-dial` checkout:

```text
/docs-services-review-and-update-relatives:align
/docs-services-review-and-update-relatives:align since 2026-11-13
/docs-services-review-and-update-relatives:align dry run only overview
/docs-services-review-and-update-relatives:align review first
```

The short form `/align` works too, as long as no other installed plugin or skill uses that name.

Headless:

```bash
claude -p "/docs-services-review-and-update-relatives:align"
```

As a system prompt: `.agent-plugins/sys-prompts/docs-services-review-and-update-relatives.md` holds the same task. With it loaded, a plain message such as "Run the global docs sync" or "Run the global docs sync since 2026-11-13" starts the run:

```bash
claude --plugin-dir ./.agent-plugins/plugins/docs-services-review-and-update-relatives \
  --append-system-prompt-file ./.agent-plugins/sys-prompts/docs-services-review-and-update-relatives.md \
  -p "Run the global docs sync"
```

| Option | Effect |
|---|---|
| `since <YYYY-MM-DD>` | start the window on that day instead of one month back |
| `only <SECTION>` | search, edit, suggest, and set `last_verified` only in `overview`, `understand-dial`, `connecting-to-dial`, `building-with-dial`, or `operating-dial` |
| `dry run` | stop after the checks, with the edits and dates uncommitted; no branch, commit, or PR |
| `review first` | stop for a go-ahead before the commit |

## How the window works

A run reviews every commit that landed on `development` in the last month, by the committer date of the commits on its first-parent line: on 2026-12-07, those from 2026-11-07 through 2026-12-07. Every route counts:

- a PR merged into `development`, squashed, merged, or rebased, DIAL Loop or opened by hand;
- a merged aggregation PR, `[DIAL Loop]: Aggregation of PRs for docs sync`, with the descriptions of the source PRs it holds;
- a merge of `main` into `development`, with the PRs merged into `main` that it carries;
- a cherry-pick of a PR merged into `main`, found by "(#N)" in its subject;
- a commit pushed to `development` without a PR, read from its message and diff.

The content is the window's net change, from the last commit before the window to `development` today, so a page that several commits changed is read once, as it is now. The run skips commits with no docs change, its own earlier PRs, and a bulk import (50 or more pages added at once) together with everything before it.

Each PR records the range it reviewed under "Reviewed commits" (`Range: <FROM>..<TO>`). Once it lands, the next run starts after `<TO>`, so two runs never review a commit twice. While a global docs sync PR is open, or an open aggregation PR holds one, a run stops. A run whose window has no docs change opens no PR. Any other run opens one, even with no edit: the dates record the review, and the body carries the suggestions and the "Needs review" items.

## What a run leaves

- **one PR** on a `docs/global-sync-<YYYY-MM-DD>` branch, with one commit. It changes the target pages that the month made false, broken, or incomplete, and the `last_verified` line of every target page. Its body starts with **Files to review**: a checklist of every file with a real edit, every security page with a suggestion, and every file under "Needs review". The other changed files differ only in `last_verified`. Then come the changes, **Suggested changes: Security and governance** (current text, proposed text, reason, and source for each), what was reviewed and not changed, "Needs review", "Reviewed commits", and the check results.
- **no PR** when no commit in the window changed the docs, when a global docs sync is still open, or when the run stops; the report says why.
- **the run's work folder** (`mktemp -d`), with `window.json`, the PR descriptions, `changes.md`, `releases.md`, `impact.md`, `month.md`, the ledger, the check logs, and `pr-body.md`.

## What the first run will meet

On 2026-12-07 the window reached back to 2026-11-07, then moved to 2026-11-13, past the bulk import `#672` (382 pages). It held 36 first-parent commits, 22 of them to review. The PRs to read are `#666` (release 1.50, cherry-picked from `main`), `#677`, `#680`, `#683`, `#687`, `#688`, `#692`, the aggregation `#712` (19 service syncs, `#693`–`#711`), `#717` (Security and governance split into three folders), `#729`, and `#733` (Terraform Provider), plus 19 commits pushed without a PR, among them the late-November Admin guide reviews and "governance review and update". Known items: the Overview's Services group names neither DIAL MCP Gateway nor the Terraform Provider, and ten paths in `5.operating-dial/1.local-setup/` still point to the removed `dial-docker-compose/` folder.
