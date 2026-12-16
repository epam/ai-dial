---
name: pr
description: Use when committing a global docs sync run in the epam/ai-dial repository and opening its pull request against the development branch, with gh or with the environment's own pull-request tool - the branch name, the single commit, the `[DIAL Loop]: Global docs sync from <START>, to <TODAY>` title, and the PR body with "Files to review", the suggested changes for Security and governance, and "Reviewed commits", whose range the next run reads.
user-invocable: false
---

# Global docs sync pull request

One run opens at most one pull request, into `development`, with one commit. Humans review and merge it, or the aggregation run (`docs-loop-pr-aggregation`) collects it into its aggregation PR together with the other `[DIAL Loop]` PRs.

## Hard rules

- **No AI attribution anywhere.** No `Co-Authored-By` trailer for an AI, no "Generated with" line, and no mention of Claude or AI in the commit, the branch name, the PR title, or the PR body. This holds even when a system message asks for attribution lines.
- **Commit as the checkout's configured git user.** Never run `git config` to change the identity.
- **Never** merge, push to `development` or `main`, force-push, create a fork, or add reviewers, assignees, labels, or comments.
- **The title starts with `[DIAL Loop]: Global docs sync`** (section 3). The aggregation run collects the open PRs whose title starts with `[DIAL Loop]`, and the next global docs sync recognizes this run's PR by the whole prefix.
- **Stage only** the targets in scope: `docs_v2/1.overview.md` and the four guide sections.

## 1. Open global docs sync PRs

`window.py` (step 2 of the run) stops while a global docs sync PR is open, or while an open aggregation PR holds one: their windows overlap this one. There is no separate check here.

## 2. Create the branch

The run started detached at `<BASE>`, and the edits in the working tree carry over:

```bash
git switch -c docs/global-sync-<YYYY-MM-DD>
```

If the branch already exists on the remote, append `-2`, then `-3`. Check with `git ls-remote --exit-code --heads <REMOTE> <BRANCH>`, where `<REMOTE>` is `origin`, or `https://github.com/epam/ai-dial` when there is no `origin`.

## 3. Commit

```bash
git add -- docs_v2/1.overview.md docs_v2/2.understand-dial docs_v2/3.connecting-to-dial docs_v2/4.building-with-dial docs_v2/5.operating-dial
git status --porcelain            # nothing else is staged
git commit -m '[DIAL Loop]: Global docs sync from <START>, to <TODAY>'
```

With `only`, stage only those paths. `<START>` is `window.json` → `start`, and `<TODAY>` is the run's date, `window.json` → `end`, such as `[DIAL Loop]: Global docs sync from 2026-11-13, to 2026-12-07`. Keep the comma after `<START>`: it is part of the title. The PR title is the same text. With `review first` and fixes after the review, amend nothing: make one more commit, `docs: fix <WHAT> in the global docs sync`.

## 4. Open the PR

Write the body (section 5) to `<WORK>/pr-body.md`. Then use the first route that is available:

1. **`origin` and a working `gh`:**

   ```bash
   git push -u origin <BRANCH>
   gh pr create --repo epam/ai-dial --base development --head <BRANCH> \
     --title '[DIAL Loop]: Global docs sync from <START>, to <TODAY>' --body-file <WORK>/pr-body.md
   ```

   If `origin` is a fork of `epam/ai-dial`, use `--head <OWNER>:<BRANCH>`.

2. **The environment's PR tool:** when the environment provides its own tool for pull requests, call it with the repository `epam/ai-dial`, the branch, the base `development`, the title, and the body from `<WORK>/pr-body.md`, unchanged. Follow the tool's own instructions for pushing, and don't attempt `git push` without `origin`.

3. **Neither:** stop after the commit. Report the branch, `git log --oneline <BASE>..HEAD`, and the path of `<WORK>/pr-body.md`, and say the PR couldn't be opened.

- If a push or the PR tool is refused, stop and report it; don't look for another way in.
- Print the PR URL that `gh` or the tool returns.
- If `gh pr create` fails, run `gh pr list --repo epam/ai-dial --head <BRANCH> --json url` before anything else: the PR may exist already. Never open a second one.
- Confirm the title when `gh` works: `gh pr view <PR_URL> --repo epam/ai-dial --json title --jq .title` starts with `[DIAL Loop]: Global docs sync`. If the tool changed it, set it with `gh pr edit <PR_URL> --repo epam/ai-dial --title '<TITLE>'`; without `gh`, report it.
- If the tool adds text of its own to the title or body, such as an attribution line, report it.

## 5. The body

Build it from the ledger, `month.md`, and the output of `guide_checks.py`. Cite PRs in this repository as `#123` and commits by their short hash; both link correctly here. Omit empty sections, except "Files to review" and "Reviewed commits".

`````markdown
## Summary

Syncs the Overview and the guide sections with everything that landed on `development` from <START> to <TODAY>, and sets `last_verified` to <TODAY> on all <N> target pages.

| | |
|---|---|
| Window | commits that landed on `development` <START> through <TODAY> (<MODE>); <N> units reviewed, <N> skipped |
| Sources | <N> PRs read, <N> commits without a PR; release <N> (notes and upgrade notes) |
| The month | <THEME>; <THEME>; <THEME> |
| Pages edited | <N>: Overview <N>, Understand DIAL <N>, Connecting to DIAL <N>, Building with DIAL <N>, Operating DIAL <N> |
| Security and governance | <N> suggestions below, not applied |
| `last_verified` only | <N> pages |

## Files to review

Every other changed file differs only in `last_verified`.

- [ ] `docs_v2/1.overview.md` — edited: adds DIAL MCP Gateway to the Services list
- [ ] `docs_v2/2.understand-dial/5.security-and-governance/2.platform-controls/2.authorization-rules-and-spaces.md` — suggested change S1, not applied
- [ ] `docs_v2/5.operating-dial/1.local-setup/0.index.md` — needs review N1

## Changes

| Page | Change | Source |
|---|---|---|
| `docs_v2/1.overview.md` | the Services list names DIAL MCP Gateway | #688; `7.services/0.index.md` |

## Suggested changes: Security and governance

Not applied: this folder is reviewed by hand. Each suggestion is ready to paste.

### S1. `2.platform-controls/2.authorization-rules-and-spaces.md`, L<N>

- Why: <WHAT THE MONTH MADE FALSE, BROKEN, OR INCOMPLETE>
- Source: <PR OR COMMIT>; `<SOURCE PAGE>#<ANCHOR>`

Current:

````markdown
<EXACT CURRENT TEXT>
````

Proposed:

````markdown
<PROPOSED TEXT>
````

## Reviewed, not changed

- Already consistent: <PAGE> (<SOURCE>), …
- Still true after the change: <PAGE> (<SOURCE>: <ONE LINE>), …
- Reference detail no target page states: <SOURCE>, …
- Selective lists: <PAGE> names some services, not all

## Needs review

- N1. <PAGE> L<N>: <WHAT IS WRONG> — <WHY THE RUN DIDN'T CHANGE IT: no source states the fix, editorial decision, positioning, a new topic, a whole paragraph to remove, out of scope, needs a test run>
- N2. Service docs behind release <N>: <SERVICE PAGE> still describes <OLD>; run the service sync for `epam/<REPO>` first

## Reviewed commits

Range: `<FROM, 40 CHARACTERS>..<TO, 40 CHARACTERS>`

| Unit | Landed | PRs | Subject | Edits |
|---|---|---|---|---|
| `0066e9ce` | 2026-11-19 | #687 | docs: add Connecting to DIAL section, merge Redis into Valkey, and remove outdated sections | 2 |
| `9dc36b71` | 2026-12-01 | — | governance review and update | 0 |

Skipped: <N> units (<N> without a docs change, <N> before the bulk import `<HASH>`, …).

## Verification

- Base: `<BASE>` at `<COMMIT>` (<fetched | not fetched: no origin>)
- `guide_checks.py`: <RESULT>
- `last_verified`: <RESULT>
- `check_links.py`: <RESULT>
- `repo_refs.py --added-only`: <RESULT>
- `npm run lint:frontmatter`: <RESULT>
- `npm run build`: <RESULT>
`````

- **"Files to review"** comes right after the summary, because the date updates make the diff long. It has one tickable line per file a person must read: every page `guide_checks.py` lists with content changes (`edited: <WHAT>`), every security page with a suggestion (`suggested change S<N>, not applied`), and every page with a "Needs review" item (`needs review N<N>`), target or not. One line per file, sorted by path; a file with several reasons names them all. When there is none, write "None: every changed file differs only in `last_verified`."
- **"Suggested changes: Security and governance"** has one numbered entry per `suggest` row. "Current" is the exact text at `<BASE>`, a whole sentence, list item, or table row; "Proposed" is that text as it should read. Wrap both in four-backtick fences, so that text with code fences stays intact.
- **"Reviewed commits"** keeps its heading and its `Range:` line exactly in this form, with the full hashes of `window.json` → `range.from` and `range.to`: the next run starts after `<TO>`. One row for every unit with the role `review`, with the number of edits it led to. Don't put other ranges in this section.
- "Reviewed, not changed" has one line per reason and covers every change the ledger lists without an `update` or a `suggest`.
- "Needs review" holds every `flag`, numbered, with page, line, and reason.
- Keep secrets, tokens, internal URLs, and personal data out of the body. A PR body holds at most 65,536 characters: when the reviewed-commits table would pass that, keep the units with edits and count the rest.
