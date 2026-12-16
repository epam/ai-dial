---
name: changes
description: Use when a DIAL service docs sync researches its service folders in parallel and applies the results - starting one service-researcher subagent per docs_v2/7.services/ folder with the exact prompt, waiting and checking each change set, retrying a failed researcher, the researcher's own job from baseline to drafted edits, the change-set format (Find and Replace blocks with tag-pinned sources, last_verified pages, cross-service notes, Needs review), applying change sets one at a time with the Edit tool, resolving an edit that no longer applies because another change set touched the same text, and reconciling facts across services before the checks.
user-invocable: false
---

# Research in parallel, write one at a time

Each service folder is researched by its own `service-researcher` subagent, all at the same time. A researcher reads the checkout, clones its repositories into `<WORK>`, and writes one change set: the exact edits its releases need, each with its source. It never edits a page.

The run applies every change set itself, one edit at a time. Only one writer touches the checkout, so no edit overwrites another. When two change sets touch the same text, the second edit stops instead of silently undoing the first, and section 6 resolves it from the evidence.

## 1. Start the researchers

Start one researcher for each folder from step 2 that has no open sync PR, all in one message, so they run at the same time. A folder with two repositories gets one researcher for both. Use the Agent tool with:

- `subagent_type`: `docs-services-release-sync:service-researcher`
- `description`: `Research DIAL <SERVICE> releases`
- `prompt`: the text below, filled in

```text
Research the DIAL service docs folder docs_v2/7.services/<N>.<SERVICE>/ for a docs-services-release-sync run.

- Repositories to sync: epam/<REPO>[, epam/<REPO>]
- Repositories of this folder not synced in this run: <none | epam/<REPO>>
- Other services in this run: <SERVICE>: epam/<REPO>; <SERVICE>: epam/<REPO>; …
- Work folder: <WORK>
- Base: <BASE> at <COMMIT>; the checkout at <CHECKOUT> is detached there (read only)
- Platform release notes: <WORK>/platform/docs/releases/ (newest: <N>, from <REF>) | none: <WHY>
- Today: <YYYY-MM-DD>
- GitHub access: <gh works | no GitHub API: clones and public github.com pages>

Write your change set to <WORK>/changes/<SERVICE>.md, and answer with its path and the counts line.
```

`<SERVICE>` is the folder name without its number, and `<CHECKOUT>` is the absolute path of the ai-dial checkout. "Other services in this run" tells a researcher when a page it would touch belongs to a service that another researcher covers (section 3, step 6).

If the Agent tool says that subagent type doesn't exist, use `subagent_type: general-purpose` with the same prompt, and add as its first line: `First read ${CLAUDE_PLUGIN_ROOT}/agents/service-researcher.md and follow it as your instructions.`

If the Agent tool itself is missing, do the researchers' work yourself: sections 3 and 4 for one folder at a time, in folder order, writing the same change-set files. Re-read the change sets rather than your memory of the research when you apply them. Say in the report and the PR body that the research ran without subagents.

## 2. Wait, then check what came back

The researchers may run in the foreground or in the background. Either way, wait until all of them have answered before step 4. Don't edit anything while they run: they read the pages at `<BASE>` from the checkout.

A researcher can take ten minutes or more; a large repository such as DIAL Core takes longer. In a `claude -p` run, background work is stopped after 10 minutes of idle waiting unless `CLAUDE_CODE_PRINT_BG_WAIT_CEILING_MS` is raised; the plugin's README says how. If a researcher is stopped that way, its change set is missing or unfinished.

For each folder, check:

- `<WORK>/changes/<SERVICE>.md` exists, starts with `# Change set: DIAL <SERVICE>`, and has a `Status` line.
- Each synced repository has a baseline, a target, and a ledger at `<WORK>/<REPO>/ledger.md`, unless the status is `up to date` or `stopped`.
- Every edit has Page, Scope, Change, Source, Find, and Replace, and every Page path exists.
- The counts line matches the sections.

When a researcher fails, or its change set fails these checks, start it once more with the same prompt and the line `Your previous attempt <WHAT WENT WRONG>; finish the change set.` If the second attempt also fails, the folder is `stopped`: report it with the reason, and go on with the other folders. When every folder is stopped or up to date, open no PR.

Record in `<WORK>/ledger.md`, per folder: the status, each repository's baseline and target, the counts, and the path of the change set.

## 3. The researcher's job

This section is for the `service-researcher` subagent, or for the run when it has no Agent tool. You have one folder and its repositories to sync. Work in this order:

1. **Window first.** Load `docs-services-release-sync:release-research`. For each repository, run sections 1 and 2: `pinned_refs.py` for the baseline, then `release_window.py`. Write their output under `<WORK>/<REPO>/` (create the folder first). When every repository is `up to date`, write the short change set (section 4, "Up to date") and stop: no clone, no further reading. A `STOP` result makes the folder `stopped`, with the script's reason.
2. **Read every page of the folder in full.** These pages are what you compare every change against, and what your Find blocks copy from.
3. **Research.** Follow `release-research`, sections 3 to 9: clone into `<WORK>/repos/<REPO>`, the diffs, the ledger, every candidate PR, the tag-diff cross-check, the platform release notes from the folder the prompt gives, and the claims whose source drifted.
4. **Decide.** Load `docs-services-release-sync:change-triage`. Give every ledger row exactly one verdict. Search the folder before marking `update`; the fact may already be there.
5. **Draft the service-page edits.** Load `docs-services-release-sync:services-section` and `docs-services-release-sync:style`. Turn each `update` into one edit on the page that owns the topic, in the proportion the triage skill gives. Add an edit for each version statement the target made stale. List the pages that get today's `last_verified`, following the rules in `services-section`.
6. **Draft the related-page edits.** Load `docs-services-release-sync:docs-map` and run its search for the service, and for every renamed or removed setting, endpoint, and feature. Draft an edit only where a statement is now false, or a step no longer works at the target. Then:
   - When the page or the fact belongs to a service under "Other services in this run", such as image tags the `dial` Helm chart pins or another service's own settings, write a cross-service note instead of an edit. That service's researcher owns it, and the run reconciles the two.
   - A stale statement on a page in the "Never" scope goes under "Needs review".
   - New, removed, or renamed pages only when `change-triage` allows it.
7. **Write the change set** in the format of section 4, and check it against section 2's list.
8. **Delete your clones**: `rm -rf <WORK>/repos/<REPO>` for each repository. The run has no use for them, and the machine has little disk. Keep `<WORK>/<REPO>/`: the run builds the PR body from the ledgers.
9. **Answer** with the change set's path and its counts line.

## 4. The change set

`<WORK>/changes/<SERVICE>.md`, in this form. Omit empty sections.

````markdown
# Change set: DIAL <SERVICE>

- Folder: `docs_v2/7.services/<N>.<SERVICE>/`
- Status: updated | verified | up to date | stopped (<WHY>)
- Repositories: epam/<REPO> <BASELINE> (verified <BASELINE_DATE>) → <TARGET>, releases <TAG>, <TAG>; ledger `<WORK>/<REPO>/ledger.md`
- Research: GitHub API | clones and public github.com pages, no GitHub API
- last_verified: today on `<PAGE>`, `<PAGE>`; unchanged on `<PAGE>` (also covers epam/<REPO>, not synced)
- Counts: <N> service edits, <N> related edits, <N> page changes, <N> cross-service notes, <N> needs review, <N> PRs reviewed

## Edits

### E1

- Page: `docs_v2/7.services/<N>.<SERVICE>/<PAGE>.md`
- Scope: service | related
- Change: Adds `<VARIABLE>` to the storage table
- Source: epam/<REPO>#<PR>, [`<FILE>#L40-L44`](https://github.com/epam/<REPO>/blob/<TARGET>/<FILE>#L40-L44)
- Find:

~~~~text
<text copied exactly from the page at <BASE>>
~~~~

- Replace:

~~~~text
<the new text>
~~~~

## Page changes

- Add `docs_v2/7.services/<N>.<SERVICE>/<N>.<PAGE>.md`: menu slot <N>; rename `<OLD>` → `<NEW>`; sidebar entry `services/<SERVICE>/<PAGE>`; links to fix: `<PAGE>`. Content:

~~~~markdown
<the whole page, frontmatter included>
~~~~

- Remove `<PAGE>`: <WHY>; sidebar entry `<ID>`; links to fix: `<PAGE>`.

## Cross-service notes

| Service | Page | Note | Source |
|---|---|---|---|
| DIAL Helm | `docs_v2/7.services/12.helm/1.configuration/1.dial.md` | the `dial` chart pins `epam/<IMAGE>:<OLD>`; this release is <TARGET> | <SOURCE> |

## Needs review

- <ITEM>: <WHY: not provable from released source, needs a decision, out-of-scope page now wrong, …>

## Reviewed, not documented

- Already documented: epam/<REPO>#140
- Dependency upgrades with no setting or behavior change: epam/<REPO>#123, epam/<REPO>#130
````

Rules for edits:

- **Find** is copied exactly from the page as the Read tool shows it, without the line-number prefix: whitespace, backticks, and table pipes included. Take the smallest run of whole lines that occurs once in the page, usually one table row, one list item, or one sentence. For a new row or sentence, Find is the line it goes after, and Replace is that line plus the new one.
- **Fences.** Wrap Find and Replace in four tildes, because pages use backtick fences. If the text itself has `~~~~`, use five.
- **One edit, one place.** Edits on the same page must not overlap. List them in page order.
- **Replace** follows `docs-services-release-sync:style`, and every new or changed claim cites the target tag.
- **`last_verified`** is not an edit: list the pages on the `last_verified` line, and the run sets the date.
- **Up to date**: when no repository has a release above its baseline, the change set is the heading, Folder, `Status: up to date`, the Repositories line with each baseline, and the Counts line.

## 5. Apply the change sets

The run does this, in this order, after section 2 is done for every folder:

1. **Service pages.** For each change set, in folder order, apply its `Scope: service` edits with the Edit tool: Find as the old text, Replace as the new text. Then set `last_verified` to today on the pages its `last_verified` line lists. `Scope: service` edits stay inside their own folder, and folders don't overlap, so these edits never collide.
2. **Page changes.** Add, remove, or rename pages as each change set says, following `docs-services-release-sync:docs-map`, "Add, remove, or rename a page": numbering, sidebar entry, and every link that spells out a changed file name. No redirects.
3. **Related pages.** Group the `Scope: related` edits of all change sets by page. For each page, read it in full once, then apply every edit for it in one pass, in page order. Never change `last_verified` on a related page.
4. **`sidebars-v2.js`** last, when a page was added, removed, or renamed.

Record every edit in `<WORK>/ledger.md` as you go, with its change set and edit id and one outcome: `applied`, `merged (<WITH WHICH EDIT>)`, or `dropped (<WHY>)`. After a context compaction, re-read the ledger and `git status`, and go on from the first edit that has no outcome.

## 6. When an edit doesn't apply

The Edit tool fails when Find is not in the page, or occurs more than once. Find was copied from the page at `<BASE>`, so a missing Find almost always means an earlier edit from another change set changed that text. Don't force it:

1. Read the whole section around the place in the page as it is now.
2. Find the earlier edit in `<WORK>/ledger.md`, and read both edits' Change and Source.
3. When the two state different facts, such as a value, a default, a version, a name, or a link target, open the source both edits cite. Decide by what the source says, not by which change set came first.
4. Resolve by kind:

| Kind | Resolution |
|---|---|
| Find occurs more than once, and nothing else changed | Widen Find with a neighboring line from the change set's context until it is unique, then apply. |
| Both add rows, list items, sentences, or sections at the same place | Keep both, in the order the page uses: the table's sort order, the order of the source file, or the order the steps happen. When both add the same fact in different words, keep one, choosing the one with the more exact source, and add any detail only the other has. |
| Both change the same line, about different facts | Apply both changes to the line. Example: one edit updates a default in a table row, the other updates the same row's link; the row gets the new default and the new link. |
| Both change the same line, about the same fact | The edit whose source proves it at the newest release wins. When both are proven at different releases of the same component, the later release wins. When the evidence can't decide, keep the text that matches what you can read in the newest released source, and add both versions, quoted, to "Needs review". |
| One removes text the other changes | When the removal is proven (the setting, endpoint, or feature is gone at the release), it wins. Apply the other change elsewhere if it still holds, for example to a link that now points to the replacement. Otherwise keep the changed text, and put the conflict under "Needs review". |
| Both change a pinned link or an image tag | The later release tag, when its edit proved its claims at that tag. |
| Both add a page with the same numeric prefix, or renumber the same folder | Number the siblings to match their order in the menu, and fix the links that spell out a changed prefix. Leave existing gaps alone. |
| `sidebars-v2.js` | Keep both entries, in folder order, each once. The file must stay valid JavaScript, and every id must exist (`check_links.py`). |
| Prose that both rewrote | One text that holds the facts of both, in the page's own form and voice (`docs-services-release-sync:style`). No sentence twice. |

Never drop an edit silently. An edit that no resolution can carry is `dropped (<WHY>)` in the ledger and goes under "Needs review" with its source, unless another edit that is proven at a newer release replaces it.

Record each resolution in the ledger's "Resolved across services" table, which goes into the PR body:

| Page | Change sets | Kind | Resolution | Evidence |
|---|---|---|---|---|
| `docs_v2/7.services/4.model-provider/1.configuration.md` | openai-adapter E2, model-provider E1 | both changed the same row, different facts | kept the adapter's new variable and Model Provider's default | epam/ai-dial-model-provider `<TAG>` `app_config.py#L41`; epam/ai-dial-adapter-openai `<TAG>` `env.py#L12` |

## 7. Reconcile across services

The separate researchers can't see each other's work. Before the checks, do what none of them could:

1. **Cross-service notes, and "Needs review" items that name another service.** When that service is in this run, check what its change set did:
   - It made the change: drop the note, and add it to "Resolved across services" with the edit that did it.
   - It didn't, the fact is proven by a source one of the change sets cites, and the page is in scope: make the edit now, and record it the same way.
   - Otherwise keep the item under "Needs review".
   When the service isn't in this run, the note goes under "Needs review" as it is.
2. **Contradictions without a failed edit.** Two edits on different lines apply cleanly and can still be wrong together. Read the changed sections of every page that more than one change set touched, and of each pair of coupled pages in `docs-services-release-sync:services-section`, "Couplings that cause wrong edits". Look for:
   - the same fact twice, such as a row two edits added in different places;
   - two statements that contradict each other, on one page or across pages, for example a value one service's page still lists that another service's change set proved removed;
   - a link to an anchor that another edit renamed or removed;
   - numbering clashes, and sidebar entries for pages that are gone.

   Fix each from the sources, with the rules of section 6, and record it.
3. **Folders with two repositories.** When both were synced in this run, every page of the folder gets today's `last_verified`. When only one was, the pages that also cover the other keep their date.

Keep the PR body's "Needs review" free of items this section resolved; they belong in "Resolved across services".
