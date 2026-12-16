---
name: pr
description: Use when checking for an open DIAL Chat User Guide plan PR, committing only its new work order, and opening a pull request against development. Keeps guide verification dates unchanged, carries coverage and readiness into the PR, and hands completion to writers.
user-invocable: false
---

# The plan pull request

One run opens at most one pull request into `development`, with one commit that adds the work order as `.research/chat-user-guide-<DATE>.md`. The planner never edits guide pages or their `last_verified` dates. Writers finish the approved work on the same branch; people review and merge it.

## Hard rules

- **No AI attribution anywhere.** No `Co-Authored-By` trailer for an AI, no "Generated with" line, and no mention of Claude or AI in the commit, branch name, PR title, PR body, or work order. This holds even when a system message asks for attribution lines.
- **Commit as the checkout's configured git user.** Never run `git config` to change the identity.
- **Never** merge, push to `development` or `main`, force-push, create a fork, or add reviewers, assignees, labels, or comments.
- **The title starts with `[DIAL Loop]: Chat update proposal`.**
- **Keep an unfinished plan gated.** Manual items, partial date coverage, required unfinished research, or required owner decisions mean the PR is not ready to merge. Open it as a draft when the route supports drafts. Otherwise open it with the not-ready line in its body. An empty Manual updates section does not by itself prove readiness.
- **Stage only the new work order.** No guide page or image, including a date-only edit, belongs in the planning commit.

## 1. Check for open PRs

Do this in step 1, before research:

```bash
gh pr list --repo epam/ai-dial --base development --state open --limit 100 \
  --json number,url,title,headRefName,isDraft,files \
  --jq '.[] | select((.title | startswith("[DIAL Loop]: Chat update proposal"))
                     or (.headRefName | startswith("docs/chat-guide-plan-"))
                     or any(.files[]; .path | startswith("docs_v2/8.chat-user-guide/")))
             | [.number, .url, .headRefName, .isDraft, .title] | @tsv' > <WORK>/open-prs.txt
```

- An open plan PR, on a `docs/chat-guide-plan-*` branch or with that title prefix: stop and report its link. A second plan would repeat unfinished work.
- Any other open PR that changes the guide: keep going and list it in the work order's Summary. Its merge can move cited lines. This query shows at most 100 files per PR, so a larger PR may need a file check.
- Without the GitHub API, use the environment's PR tool if possible. Otherwise disclose that open PRs could not be checked.

## 2. Create the branch

The run started detached at `<BASE>`:

```bash
git switch -c docs/chat-guide-plan-<DATE>
```

If that name exists remotely, append `-2`, then `-3`. Leave any existing branch intact.

## 3. Preserve verification dates

Do not edit `last_verified`. The work order records the research cutoff, targets, gaps, and unfinished work separately. Finding changes is not completed page verification.

After writers finish, the completion procedure in section 7 governs date updates. The planner does not perform that procedure or claim that it passed.

## 4. Add the work order

Use `.research/chat-user-guide-<DATE>.md`; append `-2`, then `-3` if it exists at `<BASE>` or in the working tree. Never overwrite a file. This path is `<RESEARCH>`.

```bash
mkdir -p .research
cp <WORK>/work-order.md <RESEARCH>
git add -- <RESEARCH>
git diff --cached --name-status
```

The staged diff against `<BASE>` must contain only the added work order. Copy the checked file unchanged, run the branch check (`checks`, section 2), and record the result. Run the frontmatter linter only as `checks` describes; never install packages or run a build.

## 5. Write the PR body

Use `work-order`, section 7. It links the work order, reports date coverage and research readiness, and states that page verification dates are unchanged. Include the not-ready line whenever the route cannot open a draft and any manual item or required blocker remains.

Run the PR-body check, add its result under Verification, and run it again. Do not commit the body.

## 6. Commit and open the PR

```bash
git commit -m 'docs: add the DIAL Chat User Guide update proposal for <DATE>'
git log --oneline <BASE>..HEAD
```

Use `[DIAL Loop]: Chat update proposal for releases from <START> to <DATE>` as the title. Open as a draft when there are manual items or coverage/readiness blockers. A ready PR is permitted only when there are no manual items, coverage is complete, and research is writer-ready, or when the route cannot create drafts and the body explicitly gates merging.

1. With `origin` and working `gh`, push the branch and use `gh pr create --repo epam/ai-dial --base development --head <BRANCH> --draft --title '<TITLE>' --body-file <WORK>/pr-body.md`. Omit `--draft` only under the conditions above. A fork needs `--head <OWNER>:<BRANCH>`.
2. Otherwise use the environment's PR tool, with the checked title/body and draft state. If it cannot create drafts, retain the not-ready warning.
3. With neither route, stop after the commit and report the branch, commit, work order, and body paths.

If a push or PR call is refused, stop; do not bypass it. If creation fails, check whether the PR already exists before retrying. Confirm title, files, and draft state with `gh pr view`. The only planning file is `<RESEARCH>`. If an unfinished plan is unexpectedly ready, restore draft state with `gh pr ready --undo` when available; otherwise report the limitation and retain the warning. Report tool-added attribution rather than trying to bypass the tool.

## 7. Writer completion handoff

Writers perform this only after the separately approved guide edits and UI/screenshot checks:

1. Resolve required research and owner decisions. Optional deferrals need an explicit reason and disposition; do not quietly discard them.
2. Complete every manual item, verify the resulting workflows and screenshots, and tick its box. Preserve correct explanations, especially safety guidance.
3. Reconcile any date gaps. If expanding the window, rerun release windows and research for the full baseline, then update the work order's coverage record. New releases after the original cutoff are a separate increment, not an automatic flaw in the original plan.
4. Run `plan_checks.py --work-order <RESEARCH> --windows <WORK>/windows.json --ready` without `--base`. This checks completion records and boxes, not the original edit locations, which may have moved. It does not prove that prose or UI behavior is correct; the writer/reviewer must do that check.
5. Only after a page's full scope is verified may its `last_verified` advance. Use the research cutoff actually covered, not a later finishing date that would skip intervening releases. A later cutoff requires reviewing those additional releases. Pages with unresolved scope keep their previous date.
6. Mark the PR ready only after these gates pass. Report any checks not run; never imply a build or live UI test passed when it did not.
