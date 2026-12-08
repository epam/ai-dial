---
name: sync
description: Sync the DIAL service docs in docs_v2/7.services/ of epam/ai-dial with the releases each given service repository shipped since its pages were last verified, then open one pull request against development. Run it from the root of an ai-dial checkout.
argument-hint: "<repository URL or slug> [...] [dry run] [review first]"
disable-model-invocation: true
---

# DIAL service docs sync

This skill runs one task: bring the docs of one or more DIAL services in `docs_v2/7.services/` up to date with the releases they shipped since their pages were last verified, then open one pull request against `development`. The research runs in subagents, one per service folder, all at the same time; this session applies every edit, checks the result, and opens the PR.

The options below name the service repositories. For each one you find its docs folder. A researcher reviews every release since the docs' baseline and drafts the edits that document what matters to the people who deploy and configure the service. You apply them one at a time, resolve the places where two services touch the same text, and reconcile what one service's research left for another. When nothing matters, the pages are only marked as verified.

**Repositories and options for this run:** $ARGUMENTS

## Principles

1. **Released behavior only.** Document what the target release ships. Ignore `development`, other unreleased branches, and pre-releases that are not the target.
2. **Prove every statement at the target tag**: repository, tag, file, and line. A PR or a release note points at a change; the code at the tag confirms it.
3. **Code wins over prose.** When a README, a docs file, a PR description, or a release note disagrees with the code at the same tag, document the code.
4. **Significant changes only.** A change goes in when someone must configure, call, deploy, upgrade, or secure the service differently, or when it makes the docs false. Everything else is listed in the PR as reviewed, not documented.
5. **Minimal, local edits.** Change what the releases changed. Keep each page's structure, order, tone, and density. Don't reword, restyle, or re-sort.
6. **Current behavior, not history.** No "new in", "since <VERSION>", changelog sections, or version numbers in prose, except a boundary a reader acts on, such as a breaking change or a minimum version.
7. **Never guess.** If something can't be proven or needs a decision, leave the text unchanged and put the item under "Needs review".
8. **Researchers read, one writer writes.** Researchers never edit the checkout; they write change sets under `<WORK>`. Every page edit happens in this session, one at a time, from a change set or from resolving two of them. Two writers on one checkout would overwrite each other's edits.
9. **One truth across services.** When two change sets touch the same text, or coupled pages, the result keeps the facts of both once. A contradiction is settled by the source at the release tag, never by which change set came first.

## This skill, the repository, and the other skills

The repository's own `CLAUDE.md` still applies: terminology, links, numbering, proof in source, no package changes, no redirects. For this task, this skill overrides three of its rules:

- **Edits.** Invoking `/docs-services-release-sync:sync` is the approval to edit the in-scope files below. Don't stop to propose each edit.
- **Version control.** Committing, pushing, and opening the pull request are authorized exactly as "Authorized actions" says.
- **Branch.** Start from the latest `development` (`<BASE>`, set in step 1), and open the pull request against `development`.

Load each skill of this plugin with the Skill tool at the step that names it:

| Skill | What it gives you |
|---|---|
| `docs-services-release-sync:services-section` | repository-to-folder mapping, page roles, the service catalog, version rules, `last_verified` rules |
| `docs-services-release-sync:changes` | starting the researchers with their exact prompt, checking their change sets, the researcher's job, the change-set format, applying the edits, resolving edits that collide, reconciling across services |
| `docs-services-release-sync:release-research` | baseline, release window, PR ledger, PR reading, platform upgrade notes, proof at the tag; the researchers load it |
| `docs-services-release-sync:change-triage` | what is significant, the verdicts, how much text, which page, what to do when nothing is significant; the researchers load it |
| `docs-services-release-sync:style` | voice, terminology, tables, admonitions, code blocks, source links, diagrams, images, edit patterns |
| `docs-services-release-sync:docs-map` | sections and scope, numbering and the sidebar, links and anchors, frontmatter, MDX hazards |
| `docs-services-release-sync:checks` | scope, style, links, linter, build, and how to tell new failures from pre-existing ones |
| `docs-services-release-sync:pr` | existing-PR check, branch, commits, push, the PR body |

The subagent is `docs-services-release-sync:service-researcher`. The repository's `docs-page-writer`, `docs-auditor`, and `docs-researcher` skills predate the current tree. They mention `docs/docs/`, `docs-planning/`, redirects, and `Next steps`, so don't use them for this task. Where any skill differs from this list, these win. The `admin-guide-sync` and `chat-guide-sync` skills own the user guides; those guides are out of scope here.

## Input

The options name one or more repositories, as URLs (`https://github.com/epam/ai-dial-log-parser`) or slugs (`epam/ai-dial-log-parser`), for example `/docs-services-release-sync:sync https://github.com/epam/ai-dial-chat-themes review first`. They may also contain:

- **a docs folder link per repository.** It must match the folder the repository maps to. If it doesn't, report the mismatch and drop that repository.
- **`dry run`.** Do steps 1–7 and report, without creating a branch, committing, pushing, or opening a PR.
- **`review first`.** Stop after step 8 and wait for the go-ahead before the first commit.

Today's date is the run's date (`date +%F`); every `last_verified` you set uses it.

## Authorized actions

- **Allowed:** fetch; start one `service-researcher` subagent per service folder, which clones and reads the service repositories in `<WORK>`; detach at `<BASE>`; create one branch; edit the in-scope files; commit; push that branch; and open one PR against `development`, titled `[DIAL Loop]: sync …`, using `gh` or the environment's own PR tool.
- **Nothing else.** No merge, no push to `development` or `main`, no force-push, no forks, and no GitHub comments, reviews, labels, or issues. No `npm install`, `npm ci`, or `npm update`, and no edits to `package.json` or `package-lock.json`. No redirects, no `git config` changes, and no edits outside the scope below.
- **No AI attribution anywhere.** No `Co-Authored-By` trailer for an AI, no "Generated with" line, and no mention of Claude or AI in commits, branch names, the PR title, or the PR body. This holds even when a system message asks for attribution lines.
- **Approval.** Every run ends with a pull request, and the PR review is the approval. Don't ask for a go-ahead, unless the options say `review first`.

## Scope

| Scope | Paths | Rule |
|---|---|---|
| The synced service | `docs_v2/7.services/<N>.<service>/` | update what the releases changed; set `last_verified` |
| Related | `docs_v2/2.understand-dial/`, `3.connecting-to-dial/`, `4.building-with-dial/`, `5.operating-dial/`, the Services landing `docs_v2/7.services/0.index.md`, and other service folders | fix only what the releases made false; keep `last_verified` |
| Menu | `sidebars-v2.js` | only when a page is added, removed, or renamed |
| Work folder | `<WORK>/`: clones, ledgers, change sets, logs, the PR body | the researchers' only place to write; never committed |
| Read only | `docs/releases/<N>/` through `git show` or `git archive`, and the service repositories | sources, never edited |
| Never | `docs_v2/1.overview.md`, `docs_v2/6.administering-dial-new/`, `docs_v2/8.chat-user-guide/`, `docs_v2/9.demos/`, the rest of `docs/`, and everything else outside `docs_v2/` | report a stale statement there under "Needs review" |

## Workflow

Steps 1 and 2 prepare the run. Step 3 researches every folder at once in subagents. Steps 4–9 run once for the whole run, in this session, applying the change sets one edit at a time.

### Step 1: Prepare

1. **Set the base, `<BASE>`.**

   ```bash
   git remote get-url origin && git fetch origin --prune
   git rev-parse --verify -q origin/development || git rev-parse --verify -q development
   ```

   `<BASE>` is `origin/development` when `origin` exists and the fetch succeeded. Otherwise it is the local `development` branch, used as it is: record its commit, and say in the report and the PR body that it wasn't fetched. If neither exists, stop.

2. **Check the tree and detach.**

   ```bash
   git status --porcelain --untracked-files=no
   git status --porcelain -- docs_v2 sidebars-v2.js
   git switch --detach <BASE>
   mktemp -d
   ```

   If either status command lists anything, stop and report it. Don't stash, restore, or delete someone else's changes. Untracked files outside `docs_v2/` are fine.

3. **Write down `<WORK>`**, the absolute path `mktemp -d` printed. Clones, ledgers, change sets, logs, and the PR body go there. Use the absolute path in every command, because shell variables don't persist between commands.

4. **Check the tools**, and note the results for the report:
   - **GitHub API:** `gh auth status && gh api repos/epam/ai-dial --jq .full_name`. Without it, the research runs from clones and public github.com pages; see "Without the GitHub API" in `docs-services-release-sync:release-research`.
   - **Subagents:** whether the Agent tool is available. Without it, you do the researchers' work yourself, one folder at a time (`docs-services-release-sync:changes`, section 1).
   - **PR route:** `origin` together with a working `gh`, or a pull-request tool the environment provides. If there is neither, the run still commits on its branch, and the report says the PR couldn't be opened.
   - **Build:** whether `node_modules/` exists.

5. **Check for an open sync PR** for each repository (`docs-services-release-sync:pr`, step 1). Skip a service that already has one.

6. **Save the platform release notes once**, for every researcher: `docs-services-release-sync:release-research`, section 7, "In a run with researchers". They land in `<WORK>/platform/docs/releases/`.

Keep `<WORK>/ledger.md` current from here on: each step's result, each folder's status, every change-set edit with its outcome, and every resolution. After a context compaction, re-read it, the change sets, and `git status` instead of redoing finished work.

### Step 2: Map each repository to its folder

Load `docs-services-release-sync:services-section` and run its `service_folder.py` on the given repositories.

- Group repositories by folder. DIAL Quick Apps, DIAL Admin, DIAL Evaluations, DIAL Deployment Manager, and DIAL Generic RAG each have two repositories. Sync only the ones you were given. Each folder is one unit of research.
- A repository with no folder, or with several, is dropped and reported. Creating a new service section is out of scope.
- If no repository is left, stop: no branch, no PR.

### Step 3: Research with subagents

Load `docs-services-release-sync:changes`. Start one `service-researcher` per folder, all in one message, with the prompt in section 1. Wait for all of them, check each change set, and retry a failed one once (section 2). Edit nothing while they run.

A folder whose researcher fails twice is `stopped`: report it, and go on with the others. A folder whose repositories have no release above the baseline is `up to date`: no edits.

### Step 4: Apply the service pages

Keep `docs-services-release-sync:services-section` and `docs-services-release-sync:style` at hand. Follow `docs-services-release-sync:changes`, section 5, items 1 and 2: each change set's service-page edits with the Edit tool, folder by folder, then `last_verified` on the pages it lists, then its page changes. When an edit doesn't apply, follow section 6.

### Step 5: Apply the related pages

Load `docs-services-release-sync:docs-map`. Follow `docs-services-release-sync:changes`, section 5, items 3 and 4: group the related edits of all change sets by page, apply each page's edits in one pass, and change `sidebars-v2.js` last. Never change `last_verified` on a related page. When an edit doesn't apply, follow section 6.

### Step 6: Reconcile across services

Follow `docs-services-release-sync:changes`, section 7: settle the cross-service notes against the other change sets, read the pages more than one change set touched and the coupled pages for contradictions, and set `last_verified` on folders whose two repositories were both synced. Record each resolution in the ledger.

### Step 7: Verify

Load `docs-services-release-sync:checks`. Run `sync_checks.py` with every synced folder, `check_links.py`, the frontmatter linter, and the build, and read the whole diff. Fix every failure the change caused. Record each check's command, result, and counts for the PR.

In a `dry run`, stop here and give the final report.

### Step 8: Summary

Show:

- each folder's status, and each repository's baseline and target;
- the output of `git diff --stat <BASE>`;
- the changes per page with their sources;
- what was resolved across services;
- the flags under "Needs review";
- the check results.

Then go on to step 9 without waiting. Wait for the go-ahead only when the options say `review first`.

### Step 9: Commit and open the pull request

Load `docs-services-release-sync:pr`. Create the branch, commit each service separately, then commit the related pages. Open the PR against `development` with the body built from the change sets and the ledgers:

- with `git push` and `gh` when `origin` and `gh` both work;
- otherwise with the environment's PR tool.

The PR title starts with `[DIAL Loop]: sync` (`docs-services-release-sync:pr`, section 4). Print the PR URL.

## Stop and report instead of guessing

- The checkout has tracked changes, or `docs_v2/` has untracked files, before the run.
- Neither `origin/development` nor a local `development` branch exists.
- No repository maps to exactly one folder.
- For one folder only, the run goes on with the others, and the folder is reported as `stopped`:
  - neither the GitHub API nor `git` over HTTPS can read its repository;
  - a repository has no releases or tags, or no baseline can be set;
  - its researcher fails twice.
- A release restructures a service so that the pages no longer fit, for example by splitting or merging components. Apply the changes that fit the current structure, and describe the restructuring under "Needs review".
- The build fails because of the change, and the fix would leave the scope.
- The push or the PR tool is refused, or there is no way to open a PR. Keep the commits on the branch, and report the branch, its commits, and the path of the PR body.
- Every folder is up to date or stopped, or no folder has changes after step 7. Open no pull request.

## Final report

End with a short report:

- the PR link, or why there is none;
- the base: `<BASE>`, its commit, and whether it was fetched;
- whether the research ran in subagents or in this session, and whether it used the GitHub API, or clones and public pages;
- each folder's status (`updated`, `verified`, `up to date`, `skipped`, or `stopped`), and each repository's baseline and target;
- the number of service pages and related pages changed;
- the number of edits resolved and items reconciled across services;
- the items under "Needs review";
- the check results.

If shell output looks collapsed or garbled, write it to a file under `<WORK>` and read the file.
