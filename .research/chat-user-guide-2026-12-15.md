# DIAL Chat User Guide update proposal: releases from 2026-09-21 to 2026-12-15

## Summary

Plan for the DIAL Chat User Guide (`docs_v2/8.chat-user-guide/`): stable releases from each page's `last_verified` date through 2026-12-15, reviewed against the guide at development `936b349` (the local branch; there is no `origin`, so it was not fetched). 63 manual items (40 replace text, 14 add text, 1 remove text, 5 retake a screenshot, 3 add a screenshot) on these pages: `0.index.md` 2, `1.conversations.md` 5, `2.scheduled-tasks.md` 5, `3.catalog/0.index.md` 7, `3.catalog/1.models.md` 1, `3.catalog/2.agents.md` 17, `3.catalog/3.toolsets.md` 8, `4.files.md` 5, `5.sharing-and-publishing.md` 5, `6.usage-and-settings.md` 4, `7.projects.md` 4.

Date coverage: complete. Research readiness: **needs-research**. 1 required question(s) remain open under Needs review (`chat:NS1`).

| Repository | Page baseline dates | Previously | Reviewed up to | Stable releases reviewed |
|---|---|---|---|---|
| epam/ai-dial-chat | 2026-09-21 (`3.catalog/1.models.md`, `7.projects.md`, see note), 2026-10-29 (nine pages), 2026-11-30 (`3.catalog/5.prompts.md`, `4.files.md`) | 1.0.18 / 1.2.17 / 1.3.7 | [1.4.12](https://github.com/epam/ai-dial-chat/releases/tag/1.4.12) | 73 / 31 / 15 releases, 1.0.19 to 1.4.12 ([releases](https://github.com/epam/ai-dial-chat/releases)) |
| epam/ai-dial-quickapps-frontend | same dates | 0.1.4 / 0.3.0 / 0.4.0 | [0.5.1](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.1) | 7 / 5 / 2 releases, 0.2.0 to 0.5.1 ([releases](https://github.com/epam/ai-dial-quickapps-frontend/releases)) |
| epam/ai-dial-quickapps-backend | same dates | 0.11.1 / 0.13.2 / 0.14.2 | [0.15.1](https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.15.1) | 11 / 6 / 2 releases, 0.12.0 to 0.15.1 ([releases](https://github.com/epam/ai-dial-quickapps-backend/releases)) |

The target DIAL platform release 1.50 pins ai-dial-chat 1.3.1, ai-dial-quickapps-backend 0.14.0 and ai-dial-quickapps-frontend 0.4.0. This plan also covers the later stable releases listed above, so it describes what the newest components ship, not a 1.50 deployment. Releases published after 2026-12-15 were not reviewed. Release candidates and backports below a window's baseline were ignored.

**Page date note.** `7.projects.md` had no `last_verified`. Its window starts at 2026-09-21 as an assumption, which only widens the review. The release lists were read from the github.com release pages because the GitHub API was not reachable, and they were not cross-checked against the API.

**How to use this file.** Update the guide on this PR's branch, complete and tick the manual items, and resolve the required questions. Follow the writer completion handoff before marking the PR ready.

**Screenshots.** Use test or demo content only; do not change existing items; cancel destructive dialogs; blur names, emails, avatars, secrets and environment hosts; collapse or filter real chat lists; crop with margins. Match the alt text to the final image. Whole-UI drift from the UI kit bump (0.17.x, flat file-type icons, Tailwind v4) is noted here once: retake only the screenshots listed as items, and compare the screenshots named under Needs review before any further retake.

Other open PRs that change the guide could not be checked: `gh` was not logged in and the GitHub API was not reachable. Merging another PR may move the cited lines.

## Manual updates

### Overview and interface — `0.index.md`

- [ ] **1. Replace text.** Sidebar → your name → account menu
  - **What changed:** The account menu gains **Reset tour progress** when a tour is configured (1.4.0).
  - **Where:** `0.index.md`, section "Sidebar", line 40
  - **Conditions:** Only when the operator sets `ONBOARDING_HINTS` (default empty); the tour is marked preview in the release notes.
  - **Workflow check:** `SidebarNavigation.tsx` at 1.4.12 shows that the menu entry is built only when hints exist, and it restarts the tour.
  - **Current guide:** Line 40 lists only **Settings** and **Log out** in the account menu.
  - **Replace:** `where you can open **Settings** or **Log out**` → `where you can open **Settings**, **Reset tour progress** (shown only when your deployment has an onboarding tour), or **Log out**`
  - **Source:** [ai-dial-chat#10183](https://github.com/epam/ai-dial-chat/pull/10183), [`apps/chat/src/components/Navigation/SidebarNavigation.tsx#L115-L138`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/Navigation/SidebarNavigation.tsx#L115-L138), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **2. Replace text.** First visit → onboarding hint card → Close tour, Skip tour, Done
  - **What changed:** Hint cards now have **Close tour**, a step counter, and distinct Close, Skip and Done outcomes (1.4.0; the tour itself first shipped in 1.3.4).
  - **Where:** `0.index.md`, section "Onboarding tour", line 74
  - **Conditions:** Only when the operator sets `ONBOARDING_HINTS`; preview. Hints can be limited to pages (home only by default) and resume where the user stopped.
  - **Workflow check:** Traced `OnboardingTour.tsx` and `useOnboardingHints.ts`: **Done** marks the shown hints as seen, **Skip tour** marks every configured hint as seen, **Close tour** sets only a session flag, so the hints return on the next visit.
  - **Current guide:** Line 74 names **Next**, **Back**, **Done** and **Skip tour** and says skipped hints are remembered; it does not mention **Close tour**, the counter, or **Reset tour progress**.
  - **Replace:** `Use **Next** or **Back** to navigate, **Done** to finish, or **Skip tour** to dismiss it. Completed or skipped hints are remembered in the current browser; new hints can appear later.` → `Each card shows your place in the tour, such as "Step 2 of 5". Use **Next** or **Back** to navigate and **Done** to finish. **Skip tour** dismisses the tour and marks every hint as seen. **Close tour** (the x button) ends only this visit, so the hints come back the next time you open DIAL Chat. Completed or skipped hints are remembered in the current browser; new hints can appear later. To see the tour again, click your name at the bottom of the sidebar and then **Reset tour progress**.`
  - **Source:** [ai-dial-chat#9906](https://github.com/epam/ai-dial-chat/pull/9906), [ai-dial-chat#10183](https://github.com/epam/ai-dial-chat/pull/10183), [`libs/onboarding-tour/src/components/OnboardingTour/OnboardingTour.tsx#L290-L330`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/onboarding-tour/src/components/OnboardingTour/OnboardingTour.tsx#L290-L330), [`libs/onboarding-tour/src/hooks/useOnboardingHints/useOnboardingHints.ts#L126-L155`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/onboarding-tour/src/hooks/useOnboardingHints/useOnboardingHints.ts#L126-L155), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Conversations — `1.conversations.md`

- [ ] **3. Add text.** Sidebar → New chat → send a message with a Markdown image
  - **What changed:** Images in Markdown that point to another origin are blocked (1.4.11).
  - **Where:** `1.conversations.md`, section "Send a message", line 59
  - **Conditions:** Always, unless the operator lists origins in `MARKDOWN_IMAGE_ALLOWED_ORIGINS` (default none). Same-origin images load.
  - **Workflow check:** The policy host applies to every Markdown render, so it affects both your messages and an agent's responses that use remote image links.
  - **Current guide:** Line 59 says sent messages render as Markdown with lists, tables, links and code blocks; it says nothing about images.
  - **Text:** An image in a Markdown message or response loads only when it comes from DIAL Chat itself or from an origin your administrator has allowed. Any other image is not loaded, and **External image blocked** appears in its place.
  - **Source:** [ai-dial-chat#10315](https://github.com/epam/ai-dial-chat/pull/10315), [`apps/chat/src/context/MarkdownImagePolicyHost.tsx#L24-L36`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/context/MarkdownImagePolicyHost.tsx#L24-L36), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.11) · 1.4.11 (2026-12-14)

- [ ] **4. Add text.** Sidebar → Chats and tasks → a conversation with an unsent draft
  - **What changed:** A conversation row shows "(draft)" after its title when it holds an unsent composer draft (1.4.10).
  - **Where:** `1.conversations.md`, section "Send a message", line 61
  - **Conditions:** Shown for conversations that hold a draft; the guide says draft restoring applies "When enabled". Whether a deployment setting switches drafts off was not traced, so confirm in the UI.
  - **Workflow check:** `ConversationRow.tsx` renders the label from `item.hasDraft`; no toggle in the row component.
  - **Current guide:** Line 61 says DIAL Chat restores unsent text when you return to a conversation; it does not mention the sidebar mark.
  - **Text:** A conversation that holds an unsent draft shows (draft) after its title in **Chats and tasks**.
  - **Source:** [ai-dial-chat#10300](https://github.com/epam/ai-dial-chat/pull/10300), [`libs/conversation-panel/src/components/ConversationRow/ConversationRow.tsx#L274-L291`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/conversation-panel/src/components/ConversationRow/ConversationRow.tsx#L274-L291), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.10) · 1.4.10 (2026-12-14)

- [ ] **5. Replace text.** Composer → + → Skills; composer → type /
  - **What changed:** Typing a slash now also lists skills that are not in **My Collection** (1.4.0); the **+** → **Skills** list is unchanged.
  - **Where:** `1.conversations.md`, section "Use a skill in a message", line 118
  - **Conditions:** Always, with an agent that supports skills.
  - **Workflow check:** Compared `useSkillSelectorOverlay.tsx`: the Add menu passes favorites only (L458), the slash menu adds `otherSkills` (L541-L544). Both entries therefore no longer open "the same list".
  - **Current guide:** Line 118 says the last two entries open the same list, **My Collection**. That is true only for **+** → **Skills**.
  - **Replace:** `The last two open the same list, **My Collection**, which holds the skills you starred in the Catalog.` → `The last two open **My Collection**, the skills you starred in the Catalog. Typing a slash also searches the skills that are not in **My Collection**.`
  - **Source:** [ai-dial-chat#9931](https://github.com/epam/ai-dial-chat/pull/9931), [`libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L146-L152`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L146-L152), [`libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L541-L544`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L541-L544), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **6. Replace text.** Composer → type / and part of a skill name
  - **What changed:** The slash search lists matching favorites first, then every other skill the user can use (1.4.0).
  - **Where:** `1.conversations.md`, section "Use a skill in a message", line 122
  - **Conditions:** Always, with an agent that supports skills. Skills outside **My Collection** have no star.
  - **Workflow check:** A skill that is not a favorite has no star, so line 123 (remove from **My Collection** with the star) applies only to favorites; **Browse** (**Use skill**) is unchanged.
  - **Current guide:** Line 122 says the list shows only the matching skills in **My Collection**.
  - **Replace:** `The list shows only the matching skills in **My Collection**.` → `The list shows the matching skills in **My Collection** first, then every other skill you can use that is not in **My Collection**.`
  - **Source:** [ai-dial-chat#9931](https://github.com/epam/ai-dial-chat/pull/9931), [`libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L541-L544`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L541-L544), [`libs/skills/src/components/FavoriteSkillsPanel/FavoriteSkillsPanel.tsx#L104-L113`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/skills/src/components/FavoriteSkillsPanel/FavoriteSkillsPanel.tsx#L104-L113), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **7. Remove text.** Conversation → a response → Executed N steps
  - **What changed:** Same-named sibling steps are no longer grouped into one row with a count and **Attempt N** items (1.4.0).
  - **Where:** `1.conversations.md`, section "Stages", line 214
  - **Conditions:** Always.
  - **Workflow check:** `StageList.tsx` renders one `StageNodeItem` per node and `stage-grouping.ts` is deleted; stages nest only by `parent_stage_index`, and failure and running states are per row. The removal keeps line 212 (sub-steps) and line 216 (**Reading Skill**), which stay correct.
  - **Current guide:** Line 214 describes the **×3** row and **Attempt 1**, **Attempt 2** items, which no longer exist.
  - **Remove:** line 214, the paragraph about combining repeated runs into one row with a count and **Attempt** items; removing it loses no correct guidance
  - **Source:** [ai-dial-chat#10096](https://github.com/epam/ai-dial-chat/pull/10096), [`libs/conversation-stages/src/components/StageList/StageList.tsx#L118-L124`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/conversation-stages/src/components/StageList/StageList.tsx#L118-L124), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Scheduled tasks — `2.scheduled-tasks.md`

- [ ] **8. Retake a screenshot.** Sidebar → Scheduled tasks
  - **What changed:** The sort control above the list is now an icon-only **Sort** button (1.4.0).
  - **Where:** `2.scheduled-tasks.md`, section "The task list", line 41
  - **Conditions:** Always.
  - **Workflow check:** Opened the existing image: the sort control at the right of the search box is a labelled "First to run" dropdown. The 1.4.12 control is an icon button; the cards and badges are otherwise as in the product.
  - **Current guide:** The image shows the old labelled sort dropdown; the alt text names only "the sort menu" and stays accurate.
  - **Image:** `img/scheduled-tasks-list.png`
  - **Image check:** mismatch: the control right of the search box reads "First to run" with a chevron; 1.4.12 shows an icon-only **Sort** button.
  - **Capture:** Scheduled tasks page with two or three test tasks (one active, one completed), the search box and the icon-only **Sort** button visible; same crop as now; alt text unchanged: "The Scheduled tasks page with two task cards, a search box, and the sort menu".
  - **Source:** [ai-dial-chat#10041](https://github.com/epam/ai-dial-chat/pull/10041), [`libs/scheduled-tasks/src/components/ScheduledTasks/ScheduledTasks.tsx#L339`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTasks/ScheduledTasks.tsx#L339), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **9. Replace text.** Sidebar → Scheduled tasks → Sort
  - **What changed:** The labelled sort dropdown became an icon-only **Sort** button (1.4.0).
  - **Where:** `2.scheduled-tasks.md`, section "The task list", line 51
  - **Conditions:** Always.
  - **Workflow check:** `SortMenuButton.tsx` is the shared control; the menu keeps the same options with a check on the applied order.
  - **Current guide:** Line 51 names the options correctly but calls it "the sort menu" next to a labelled dropdown.
  - **Replace:** `The sort menu offers **First to run**, **Last to run**, **Newest**, and **Name A-Z**.` → `The **Sort** icon button opens a menu with **First to run**, **Last to run**, **Newest**, and **Name A-Z**; a check marks the order in use.`
  - **Source:** [ai-dial-chat#10041](https://github.com/epam/ai-dial-chat/pull/10041), [`libs/chat-shared/src/components/SortMenuButton/SortMenuButton.tsx#L56-L80`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/components/SortMenuButton/SortMenuButton.tsx#L56-L80), [`libs/scheduled-tasks/src/components/ScheduledTasks/ScheduledTasks.tsx#L339`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTasks/ScheduledTasks.tsx#L339), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **10. Replace text.** Scheduled tasks → New task or a task → Details → Time → Change timezone
  - **What changed:** A task is scheduled in a chosen time zone, changed with **Change timezone** (1.4.0).
  - **Where:** `2.scheduled-tasks.md`, section "Details", line 80
  - **Conditions:** Always, with scheduled tasks enabled. The default is the browser's zone, falling back to UTC. Tasks saved earlier open as UTC with unchanged run times.
  - **Workflow check:** Checked `useScheduledTaskTimezone.ts` and the zone field. For Daily, Weekly, Monthly and Custom the zone shows on the **Time** field; for One-time and Hourly it shows under the field. A time that does not exist on a clock-change day runs at the time DIAL Chat shows.
  - **Current guide:** Line 80 says DIAL Chat uses your browser's time zone and gives no way to change it.
  - **Replace:** `DIAL Chat uses your browser's time zone.` → `By default DIAL Chat uses your browser's time zone. To pick another one, click **Change timezone** next to the **Time** field and search by city, time zone name or offset, or choose from **Your time zone** and **All time zones**. If the time you choose does not exist on a day because of a clock change, the task runs at the time DIAL Chat shows. Tasks saved before this option existed open in UTC and keep their run times.`
  - **Source:** [ai-dial-chat#9873](https://github.com/epam/ai-dial-chat/pull/9873), [ai-dial-chat#9929](https://github.com/epam/ai-dial-chat/pull/9929), [ai-dial-chat#9950](https://github.com/epam/ai-dial-chat/pull/9950), [`apps/chat/src/hooks/scheduled-tasks/useScheduledTaskTimezone.ts#L18-L80`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/scheduled-tasks/useScheduledTaskTimezone.ts#L18-L80), [`libs/scheduled-tasks/src/components/ScheduledTaskTimezoneField/ScheduledTaskTimezoneField.tsx#L64-L123`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTaskTimezoneField/ScheduledTaskTimezoneField.tsx#L64-L123), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **11. Replace text.** Scheduled tasks → a task → History → a failed run
  - **What changed:** A failed run with a reason is a row you expand, with an **Open conversation** link (1.2.20, reworked in 1.3.0).
  - **Where:** `2.scheduled-tasks.md`, section "Open a task", line 109
  - **Conditions:** Always. Runs without a failure reason, or without a conversation, behave as before.
  - **Workflow check:** `ScheduledTaskRunHistoryList.tsx` renders a disclosure row (chevron) that reveals the reason and **Open conversation**; clicking it does not navigate.
  - **Current guide:** Line 109 says to click a run to open its conversation; that holds only for runs without a failure reason.
  - **Replace:** `Click a run to open its conversation.` → `Click a run to open its conversation. For a failed run that reports a reason, click the run to expand it, read the reason, and then click **Open conversation**.`
  - **Source:** [`libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L266-L305`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L266-L305), [`libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L143-L147`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L143-L147), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.3.0) · 1.3.0 (2026-11-12)

- [ ] **12. Replace text.** Scheduled tasks → a task → History → a failed run
  - **What changed:** The reason for a failed run is shown in the expanded run row, not on a status icon (1.3.0).
  - **Where:** `2.scheduled-tasks.md`, section "Open a task", line 116
  - **Conditions:** Always.
  - **Workflow check:** The same rows as the previous item; statuses are Succeeded, Failed, Running and Missed.
  - **Current guide:** The **Failed** row of the status table says to point to the status icon to read the reason.
  - **Replace:** `Point to the status icon to read the reason the scheduler reported.` → `Click the run in **History** to read the reason the scheduler reported.`
  - **Source:** [`libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L266-L305`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L266-L305), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.3.0) · 1.3.0 (2026-11-12)

### Catalog — `3.catalog/0.index.md`

- [ ] **13. Replace text.** Catalog → Browse → a tab with nothing created → Folders → Personal
  - **What changed:** The **My** filter is gone; **Folders** → **Personal** shows your own items, and an empty Personal tab offers **Create** (1.4.0).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 47
  - **Conditions:** Always; **Create** depends on your permissions.
  - **Workflow check:** `TitleRow.tsx` and `CatalogResults.tsx` show "No personal ... yet" with a **Create** button when **Personal** is open and nothing exists.
  - **Current guide:** Line 47 says "with **My** switched on"; the **My** checkbox no longer exists.
  - **Replace:** `with **My** switched on and nothing created yet` → `with **Folders** → **Personal** open and nothing created yet`
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [ai-dial-chat#10101](https://github.com/epam/ai-dial-chat/pull/10101), [`libs/catalog/src/components/Catalog/CatalogResults.tsx#L214-L220`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Catalog/CatalogResults.tsx#L214-L220), [`libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L299-L319`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L299-L319), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **14. Replace text.** Catalog → Browse → Filter by topic; Folders
  - **What changed:** The **From** filter (**My**, **Topics**) is replaced by an icon-only **Filter by topic** button with applied-topic tags, and a **Folders** tree (1.4.0; the topic button is hidden when there are no topics, 1.4.10).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 54
  - **Conditions:** Always.
  - **Workflow check:** Topics apply as they are ticked, each applied topic is a removable tag, **Clear all** removes them. **Folders** opens a tree of **Personal**, **Shared with me** and **Organization** with a folder-path breadcrumb. To see only your own items, open **Folders** → **Personal**. The new text is two controls in one bullet: the writer splits it into two bullets to match the page's list.
  - **Current guide:** Line 54 describes **From** with **My** and **Topics** checkboxes and says the button label changes with the filters.
  - **Replace:** `**From** — **My** limits the list to items you created yourself, so your own work is not buried among everything published across the organization. **Topics** limits it to a subject area, such as Analysis or Business. Clear both to see everything again. The button label changes to reflect the selected filters.` → `**Filter by topic** — the filter icon limits the list to a subject area, such as Analysis or Business. Topics apply as you tick them, each applied topic appears as a tag you can remove, and **Clear all** removes them all. The icon is hidden when there are no topics to pick. **Folders** — opens a tree with **Personal**, **Shared with me**, and **Organization**, and shows the folder path above the list. Open **Personal** to see only the items you created yourself.`
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [ai-dial-chat#10101](https://github.com/epam/ai-dial-chat/pull/10101), [ai-dial-chat#10302](https://github.com/epam/ai-dial-chat/pull/10302), [`libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L195-L203`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L195-L203), [`libs/catalog/src/components/Filter/Filter.tsx#L157`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Filter/Filter.tsx#L157), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **15. Add a screenshot.** Catalog → Browse → Folders
  - **What changed:** The new **Folders** tree has no screenshot (1.4.0).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 54
  - **Conditions:** Always.
  - **Workflow check:** Open **Folders** on a tab where your account has items in **Personal** and **Shared with me**.
  - **Current guide:** The page shows no image of the folder tree; it is a new control that item 14 describes in text.
  - **New image:** `3.catalog/img/catalog-folders-tree.png`
  - **Capture:** Catalog → Browse (any tab) with **Folders** open, showing **Personal**, **Shared with me** and **Organization** and the folder path; test content only; alt text: "The Folders tree with Personal, Shared with me, and Organization".
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [`libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L299-L319`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L299-L319), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **16. Retake a screenshot.** Catalog → Browse → Filter by topic
  - **What changed:** The filter dropdown with **My**, **Topics** and **Apply** was replaced by the **Filter by topic** control (1.4.0).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 56
  - **Conditions:** Always.
  - **Workflow check:** Opened the existing image. The new control applies topics as they are ticked, so there is no **Apply** button.
  - **Current guide:** The image shows a **My** checkbox, a **TOPICS** list, **Clear** and **Apply**.
  - **Image:** `3.catalog/img/catalog-filter-dropdown.png`
  - **Image check:** mismatch: shows a **My** checkbox, a **TOPICS** list with **Clear** and **Apply**; 1.4.12 has no **My** checkbox and no **Apply** button, and has **Clear all** and applied-topic tags.
  - **Capture:** Catalog → Browse → click the **Filter by topic** icon with one topic ticked, showing the topic list, the applied-topic tag and **Clear all**; same file name; alt text: "The topic filter, with a list of topics and Clear all".
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [ai-dial-chat#10101](https://github.com/epam/ai-dial-chat/pull/10101), [`libs/catalog/src/components/Filter/Filter.tsx#L157`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Filter/Filter.tsx#L157), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **17. Replace text.** Catalog → Browse → Filter by topic
  - **What changed:** The alt text of the filter screenshot names the removed **My** checkbox.
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 56
  - **Conditions:** Always. Do this together with the retake in the previous item.
  - **Workflow check:** The alt text must follow the final image.
  - **Current guide:** Line 56 alt text: "The filter dropdown, with the My checkbox and a list of Topics checkboxes".
  - **Replace:** `The filter dropdown, with the My checkbox and a list of Topics checkboxes` → `The topic filter, with a list of topics and Clear all`
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [`libs/catalog/src/components/Filter/Filter.tsx#L157`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Filter/Filter.tsx#L157), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **18. Replace text.** Catalog → Browse → Sort
  - **What changed:** **Sort** is an icon-only button that opens a menu with a check on the applied order (1.4.0).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 58
  - **Conditions:** Always.
  - **Workflow check:** `TitleRow.tsx` renders `SortMenuButton`; the view switcher sits beside the search field.
  - **Current guide:** Line 58 calls **Sort** an ordering and the screenshot shows a labelled dropdown.
  - **Replace:** `**Sort** — order by **Recently Updated**, **Newest**, or **Name A-Z**.` → `**Sort** — the icon button opens a menu to order by **Recently Updated**, **Newest**, or **Name A-Z**.`
  - **Source:** [ai-dial-chat#10041](https://github.com/epam/ai-dial-chat/pull/10041), [`libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L282-L297`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L282-L297), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **19. Retake a screenshot.** Catalog → Browse → Sort
  - **What changed:** **Sort** is an icon-only button (1.4.0).
  - **Where:** `3.catalog/0.index.md`, section "Browse", line 60
  - **Conditions:** Always.
  - **Workflow check:** Opened the existing image: it shows the grid and list toggle next to a text button "Name A-Z" with a chevron and a check beside the applied order in the open menu.
  - **Current guide:** The image shows the old labelled sort dropdown.
  - **Image:** `3.catalog/img/catalog-sort-dropdown.png`
  - **Image check:** mismatch: the control is a text button "Name A-Z" with a chevron; 1.4.12 shows an icon-only **Sort** button that opens the menu.
  - **Capture:** Catalog → Browse with the icon-only **Sort** button clicked, showing **Recently Updated**, **Newest**, **Name A-Z** and the check on the applied one; include the grid/list toggle as now; alt text unchanged.
  - **Source:** [ai-dial-chat#10041](https://github.com/epam/ai-dial-chat/pull/10041), [`libs/chat-shared/src/components/SortMenuButton/SortMenuButton.tsx#L56-L80`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/components/SortMenuButton/SortMenuButton.tsx#L56-L80), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Models — `3.catalog/1.models.md`

- [ ] **20. Replace text.** Catalog → Models → a model's card → Connect
  - **What changed:** The **Connect** tab can list several generation APIs and custom routes (Anthropic Messages and custom routes in 1.4.0).
  - **Where:** `3.catalog/1.models.md`, section "Connect", line 89
  - **Conditions:** Each entry shows only when the deployment reports it (`features.responsesApi`, `features.anthropicMessages`, `catalog_properties.customRoutes`). With one endpoint, the tab shows a plain endpoint box; the selector appears only when there is more than one.
  - **Workflow check:** `hasEndpointChoice` decides between the selector and the plain box, so the existing single-endpoint screenshot is still valid for deployments with only Chat Completions.
  - **Current guide:** Line 89 says the tab gives "the chat completions endpoint to post to".
  - **Replace:** `the chat completions endpoint to post to` → `an endpoint to post to for each API the model supports (**Chat Completions**, **Responses**, or **Anthropic Messages**) and for any custom route your administrator has added; when there is more than one, you choose it in the endpoint selector`
  - **Source:** [ai-dial-chat#10061](https://github.com/epam/ai-dial-chat/pull/10061), [ai-dial-chat#10224](https://github.com/epam/ai-dial-chat/pull/10224), [`libs/chat-hooks/src/catalog/deployment-endpoint-url.ts#L168-L222`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/deployment-endpoint-url.ts#L168-L222), [`libs/catalog/src/components/Details/ApiDetails.tsx#L171-L188`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Details/ApiDetails.tsx#L171-L188), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Agents — `3.catalog/2.agents.md`

- [ ] **21. Replace text.** Catalog → Agents → an agent's card → Connect
  - **What changed:** The **Connect** tab can list several generation APIs and custom routes (Anthropic Messages and custom routes in 1.4.0).
  - **Where:** `3.catalog/2.agents.md`, section "Connect", line 60
  - **Conditions:** Each entry shows only when the deployment reports it; with one endpoint the tab shows a plain endpoint box.
  - **Workflow check:** Same `ApiDetails` component as for models.
  - **Current guide:** Line 60 says the tab gives "its **Chat Completions** endpoint".
  - **Replace:** `its **Chat Completions** endpoint` → `an endpoint to post to for each API it supports (**Chat Completions**, **Responses**, **Anthropic Messages**, or a custom route), chosen in the endpoint selector when there is more than one`
  - **Source:** [ai-dial-chat#10061](https://github.com/epam/ai-dial-chat/pull/10061), [ai-dial-chat#10224](https://github.com/epam/ai-dial-chat/pull/10224), [`libs/chat-hooks/src/catalog/deployment-endpoint-url.ts#L168-L222`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/deployment-endpoint-url.ts#L168-L222), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **22. Replace text.** Catalog → Create → Quick App → Create
  - **What changed:** Creating a Quick App no longer opens the **Save** panel; it creates the agent in **Personal** and opens the setup editor (1.4.0).
  - **Where:** `3.catalog/2.agents.md`, section "Build a Quick App", line 139
  - **Conditions:** Quick App only. Custom App and schema apps still open the **Save** panel on create. Creation, not editing: later **Save** opens the panel (line 328).
  - **Workflow check:** `useApplicationSavePanel.ts` skips the panel for the create step and `quickAppDefinition.tsx` sets the Quick App flag; the new agent lives in **Personal** until a later **Save** moves or publishes it, which is what line 330 already says.
  - **Current guide:** Line 139 says to choose a folder in the **Save** panel before DIAL Chat creates the agent.
  - **Replace:** `In the **Save** panel, choose a folder and save. DIAL Chat creates the agent and opens its setup editor.` → `DIAL Chat creates the agent in your **Personal** folder and opens its setup editor at once; there is no **Save** panel at this step.`
  - **Source:** [`apps/chat/src/hooks/application-editor/useApplicationSavePanel.ts#L128-L132`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/application-editor/useApplicationSavePanel.ts#L128-L132), [`apps/chat/src/pages/ApplicationEditor/definitions/quickAppDefinition.tsx#L61`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/ApplicationEditor/definitions/quickAppDefinition.tsx#L61), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **23. Replace text.** Catalog → Create → Quick App → Instructions → Add (Skills, Toolsets, Agents) → picker
  - **What changed:** The add-on pickers use the redesigned filter: a topic filter and **Folders** instead of **My** (1.4.0).
  - **Where:** `3.catalog/2.agents.md`, section "Pick from the catalog", line 198
  - **Conditions:** Always in the Quick App editor.
  - **Workflow check:** `CatalogPickerModal.tsx` uses the same **Folders**, **Sort** and topic controls as the Catalog.
  - **Current guide:** Line 198 says to filter by **My** or by topic.
  - **Replace:** `Filter by **My** or by topic, as in the Catalog itself.` → `Filter by topic or open **Folders**, as in the Catalog itself.`
  - **Source:** [ai-dial-chat#10066](https://github.com/epam/ai-dial-chat/pull/10066), [`libs/catalog/src/components/CatalogPickerModal/CatalogPickerModal.tsx#L453-L482`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/CatalogPickerModal/CatalogPickerModal.tsx#L453-L482), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **24. Replace text.** Catalog → Create → Quick App → Instructions → a skill, toolset or agent row
  - **What changed:** A removed or unshared add-on shows a red line in its row; the "no longer available" text is in its details window (0.3.2).
  - **Where:** `3.catalog/2.agents.md`, section "Pick from the catalog", line 201
  - **Conditions:** Only after the Catalog has loaded. No code rule blocks **Save** because of it.
  - **Workflow check:** `get-entity-status.ts` and `SkillsList.tsx` produce the row text; `ToolsetDetailsPopup.tsx` produces the details-window text.
  - **Current guide:** Line 201 attributes the "no longer available" text to the row; only the details window shows it.
  - **Replace:** `A skill, toolset, or agent that was removed from the Catalog after you added it shows "This skill is no longer available", "This toolset is no longer available", or "This agent is no longer available".` → `A skill, toolset, or agent that was removed from the Catalog, or is no longer shared with you, shows a red line in its row: "The skill is not available and needs to be removed." ("toolset" or "agent" for those kinds). Its details window says "This skill is no longer available" (or toolset, or agent).`
  - **Source:** [ai-dial-quickapps-frontend#319](https://github.com/epam/ai-dial-quickapps-frontend/pull/319), [`src/utils/get-entity-status.ts#L107-L114`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/get-entity-status.ts#L107-L114), [`src/components/Skills/SkillsList/SkillsList.tsx#L46-L56`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Skills/SkillsList/SkillsList.tsx#L46-L56), [`src/components/Toolsets/ToolsetDetailsPopup/ToolsetDetailsPopup.tsx#L89-L94`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Toolsets/ToolsetDetailsPopup/ToolsetDetailsPopup.tsx#L89-L94), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.2) · 0.3.2 (2026-11-06)

- [ ] **25. Replace text.** Catalog → Create → Quick App → Instructions → Add (skills) → picker → Add
  - **What changed:** The picker's confirm button is **Add**, not "Confirm" (the label was removed between 0.1.4 and 0.3.0; older mismatch).
  - **Where:** `3.catalog/2.agents.md`, section "Add skills", line 209
  - **Conditions:** Always in the Quick App editor.
  - **Workflow check:** The skill, toolset, agent, model and knowledge-base pickers all show **Cancel** and **Add**; line 275 already says to click **Add**. The button's JSX in the shared picker footer was not read, only the label wiring and its doc comment.
  - **Current guide:** Line 209 says "3. Confirm."
  - **Replace:** `3. Confirm.` → `3. Click **Add**.`
  - **Source:** [`src/hooks/use-catalog-picker-shared-props.ts#L29-L47`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-picker-shared-props.ts#L29-L47), [`src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0) · 0.3.0 (2026-10-14)

- [ ] **26. Replace text.** Catalog → Create → Quick App → Instructions → Add (toolsets) → picker → Add
  - **What changed:** The picker's confirm button is **Add**, not "Confirm" (the label was removed between 0.1.4 and 0.3.0; older mismatch).
  - **Where:** `3.catalog/2.agents.md`, section "Add toolsets", line 217
  - **Conditions:** Always in the Quick App editor.
  - **Workflow check:** The skill, toolset, agent, model and knowledge-base pickers all show **Cancel** and **Add**; line 275 already says to click **Add**. The button's JSX in the shared picker footer was not read, only the label wiring and its doc comment.
  - **Current guide:** Line 217 says "3. Confirm."
  - **Replace:** `3. Confirm.` → `3. Click **Add**.`
  - **Source:** [`src/hooks/use-catalog-picker-shared-props.ts#L29-L47`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-picker-shared-props.ts#L29-L47), [`src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0) · 0.3.0 (2026-10-14)

- [ ] **27. Add text.** Catalog → Create → Quick App → Instructions → Toolsets → Add
  - **What changed:** The **Add toolsets** window also lists applications that support MCP (0.5.0).
  - **Where:** `3.catalog/2.agents.md`, section "Add toolsets", line 217
  - **Conditions:** The application must support MCP. An application with no chat interface is always MCP and has no **Settings** tab.
  - **Workflow check:** `AddToolsetsModal.tsx` and `get-add-on-kind.ts` decide the row; the line 234 item covers how **Connect via** moves an application between the toolsets and agents windows.
  - **Current guide:** Lines 211-217 describe only toolsets such as MCP servers.
  - **Text:** The window also lists applications that support MCP. An application with no chat interface is always listed here, and it has no **Settings** tab.
  - **Source:** [ai-dial-quickapps-frontend#343](https://github.com/epam/ai-dial-quickapps-frontend/pull/343), [`src/components/Toolsets/AddToolsetsModal/AddToolsetsModal.tsx#L53-L75`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Toolsets/AddToolsetsModal/AddToolsetsModal.tsx#L53-L75), [`src/utils/get-add-on-kind.ts#L62-L75`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/get-add-on-kind.ts#L62-L75), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0) · 0.5.0 (2026-12-09)

- [ ] **28. Replace text.** Catalog → Create → Quick App → Instructions → Toolsets row (signed out)
  - **What changed:** A signed-out toolset shows a warning icon and "Logged out toolset." (0.3.2); a toolset the organization signs in for shows neither (0.5.1).
  - **Where:** `3.catalog/2.agents.md`, section "Add toolsets", line 219
  - **Conditions:** A toolset with organization-wide sign-in is not shown as logged out.
  - **Workflow check:** `get-entity-status.ts` and `ToolsetsList.tsx` build the row; the hover text "Authorize to use this toolset." belongs to the warning icon, not the row text.
  - **Current guide:** Line 219 says the row says "Authorize to use this toolset."
  - **Replace:** `its row says "Authorize to use this toolset."` → `its row shows a warning icon (hover text "Authorize to use this toolset.") and the line "Logged out toolset." A toolset that your organization signs in for does not show them`
  - **Source:** [ai-dial-quickapps-frontend#370](https://github.com/epam/ai-dial-quickapps-frontend/pull/370), [ai-dial-quickapps-frontend#319](https://github.com/epam/ai-dial-quickapps-frontend/pull/319), [`src/utils/get-entity-status.ts#L76-L81`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/get-entity-status.ts#L76-L81), [`src/components/Toolsets/ToolsetsList/ToolsetsList.tsx#L57-L75`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Toolsets/ToolsetsList/ToolsetsList.tsx#L57-L75), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.1) · 0.5.1 (2026-12-10)

- [ ] **29. Replace text.** Catalog → Create → Quick App → Instructions → a toolset → details
  - **What changed:** The toolset details window has **About**, **Overview** and **Tools** tabs; **Log in**, **Log out** and **Change API key** are header buttons, and **Authentication** is a row under **Overview** (header sign-in since 0.3.0; older mismatch).
  - **Where:** `3.catalog/2.agents.md`, section "Add toolsets", line 222
  - **Conditions:** Do not state that the **Connect** tab is absent: it is hidden only when `dialCoreExternalUrl` is unset, which was not settled.
  - **Workflow check:** `AddOnDetailsPopup.tsx` places the buttons in the header; the footer has **Delete** (detaches the toolset from this Quick App, does not delete the toolset) and **Close**.
  - **Current guide:** Line 222 lists **Authentication** next to **Tools** as if it were a tab.
  - **Replace:** `**Authentication** — sign in, or change your API key.` → `**About** and **Overview** — the toolset's description and specification. **Authentication** is a row under **Overview** that shows the sign-in type. To sign in, use **Log in** in the window header, or **Change API key** for an API-key toolset.`
  - **Source:** [`src/components/common/AddOnDetailsPopup/AddOnDetailsPopup.tsx#L221-L248`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/AddOnDetailsPopup/AddOnDetailsPopup.tsx#L221-L248), [`src/components/Toolsets/ToolsetDetailsPopup/ToolsetDetailsPopup.tsx#L101-L117`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Toolsets/ToolsetDetailsPopup/ToolsetDetailsPopup.tsx#L101-L117), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0) · 0.3.0 (2026-10-14)

- [ ] **30. Add text.** Catalog → Create → Quick App → Instructions → a public toolset → details
  - **What changed:** A banner tells you when you are using the organization's credentials (0.5.1).
  - **Where:** `3.catalog/2.agents.md`, section "Add toolsets", line 222
  - **Conditions:** Only for a public toolset that you are not signed in to personally while the organization is. Administrators who manage credentials see "Signed in with..." banners instead.
  - **Workflow check:** `CredentialsBadge.tsx` and `toolset-credentials.ts` (ai-dial-chat 1.4.1, the version this editor pins) build the banner; the API-key variant names the organization API key.
  - **Current guide:** Nothing on the page mentions organization credentials.
  - **Text:** For a public toolset that your organization signs in for, the details window shows a banner: "You are currently using organization credentials to access this toolset." and "Login using personal account to have access to your data." For an API-key toolset the banner names the organization API key and says "Configure your personal API key" instead.
  - **Source:** [ai-dial-quickapps-frontend#370](https://github.com/epam/ai-dial-quickapps-frontend/pull/370), [`src/components/common/AddOnDetailsPopup/AddOnDetailsPopup.tsx#L376-L384`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/AddOnDetailsPopup/AddOnDetailsPopup.tsx#L376-L384), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.1) · 0.5.1 (2026-12-10)

- [ ] **31. Replace text.** Catalog → Create → Quick App → Instructions → Add (agents) → picker → Add
  - **What changed:** The picker's confirm button is **Add**, not "Confirm" (the label was removed between 0.1.4 and 0.3.0; older mismatch).
  - **Where:** `3.catalog/2.agents.md`, section "Add agents", line 232
  - **Conditions:** Always in the Quick App editor.
  - **Workflow check:** The skill, toolset, agent, model and knowledge-base pickers all show **Cancel** and **Add**; line 275 already says to click **Add**. The button's JSX in the shared picker footer was not read, only the label wiring and its doc comment.
  - **Current guide:** Line 232 says "3. Confirm."
  - **Replace:** `3. Confirm.` → `3. Click **Add**.`
  - **Source:** [`src/hooks/use-catalog-picker-shared-props.ts#L29-L47`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-picker-shared-props.ts#L29-L47), [`src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0) · 0.3.0 (2026-10-14)

- [ ] **32. Replace text.** Catalog → Create → Quick App → Instructions → Agents → a toolset-capable agent → details → Settings
  - **What changed:** **Connect via** decides whether an MCP-capable agent is listed under toolsets or agents (0.5.0).
  - **Where:** `3.catalog/2.agents.md`, section "Add agents", line 234
  - **Conditions:** The agent must support MCP; an agent with no chat interface is always MCP.
  - **Workflow check:** `AddOnsSection.tsx` and `map-agent-to-catalog-item.ts` place the row by the **Connect via** value.
  - **Current guide:** Line 234 says an MCP agent has **Settings** with **Connect via**, without saying what the choice does.
  - **Replace:** `Its **Connect via** option offers **MCP**, which is the default, or **Chat Completion**.` → `Its **Connect via** option offers **MCP**, which is the default, or **Chat Completion**. An agent set to **MCP** is listed under **Toolsets**, and one set to **Chat Completion** under **Agents**; changing the option moves it between them.`
  - **Source:** [ai-dial-quickapps-frontend#343](https://github.com/epam/ai-dial-quickapps-frontend/pull/343), [`src/components/AddOns/AddOnsSection/AddOnsSection.tsx#L84-L112`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/AddOns/AddOnsSection/AddOnsSection.tsx#L84-L112), [`src/utils/map-agent-to-catalog-item.ts#L19-L25`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/map-agent-to-catalog-item.ts#L19-L25), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0) · 0.5.0 (2026-12-09)

- [ ] **33. Replace text.** Catalog → Create → Quick App → Instructions → Add (files) → picker → Add
  - **What changed:** The picker's confirm button is **Add**, not "Confirm" (the label was removed between 0.1.4 and 0.3.0; older mismatch).
  - **Where:** `3.catalog/2.agents.md`, section "Add a knowledge base", line 242
  - **Conditions:** Always in the Quick App editor.
  - **Workflow check:** The skill, toolset, agent, model and knowledge-base pickers all show **Cancel** and **Add**; line 275 already says to click **Add**. The button's JSX in the shared picker footer was not read, only the label wiring and its doc comment.
  - **Current guide:** Line 242 says "3. Confirm."
  - **Replace:** `3. Confirm.` → `3. Click **Add**.`
  - **Source:** [`src/hooks/use-catalog-picker-shared-props.ts#L29-L47`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-picker-shared-props.ts#L29-L47), [`src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/FileManagerModal/FileManagerModal.tsx#L451-L458), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0) · 0.3.0 (2026-10-14)

- [ ] **34. Add text.** Catalog → Create → Quick App → Configuration → Settings → Attachments
  - **What changed:** **Attachment types** suggests ANY-IMAGE, ANY-TEXT and ANY-APPLICATION before single types (0.5.0).
  - **Where:** `3.catalog/2.agents.md`, section "Settings", line 281
  - **Conditions:** Always.
  - **Workflow check:** `attachment-types.ts` defines the three groups (`image/*`, `text/*`, `application/*`); the existing screenshots show **Attachments** off, so they stay correct.
  - **Current guide:** Line 281 says to list MIME types and mentions no groups.
  - **Text:** The **Attachment types** field suggests three groups before the single types: **ANY-IMAGE** (image/*), **ANY-TEXT** (text/*) and **ANY-APPLICATION** (application/*).
  - **Source:** [ai-dial-quickapps-frontend#355](https://github.com/epam/ai-dial-quickapps-frontend/pull/355), [`src/constants/attachment-types.ts#L17-L33`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/constants/attachment-types.ts#L17-L33), [`src/components/Attachments/AttachmentsSection/AttachmentsSection.tsx#L50-L62`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Attachments/AttachmentsSection/AttachmentsSection.tsx#L50-L62), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0) · 0.5.0 (2026-12-09)

- [ ] **35. Replace text.** Catalog → Create → Quick App → Configuration → Settings → Code Interpreter
  - **What changed:** The **Code Interpreter** switch shows only when the deployment enables it (omission predates the window; the row moved in 0.3.2).
  - **Where:** `3.catalog/2.agents.md`, section "Settings", line 282
  - **Conditions:** Shown only when the client configuration's `customVariables.codeInterpreterEnabled` is true (default false). Edit JSON cannot switch it on when it is off.
  - **Workflow check:** `ModelConfigurationSection.tsx` hides the row and `use-quick-app2-form.ts` clears the form value; the existing screenshot shows the row, which is right on a deployment that enables it.
  - **Current guide:** Line 282 has no condition; line 300 gives a condition only for the last two Advanced options.
  - **Replace:** `Lets the agent run Python to compute or plot something.` → `Shown only when your deployment enables it. Lets the agent run Python to compute or plot something.`
  - **Source:** [ai-dial-quickapps-frontend#304](https://github.com/epam/ai-dial-quickapps-frontend/pull/304), [`src/components/Orchestrator/ModelConfigurationSection/ModelConfigurationSection.tsx#L98-L103`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Orchestrator/ModelConfigurationSection/ModelConfigurationSection.tsx#L98-L103), [`src/hooks/use-quick-app2-form.ts#L165-L168`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-quick-app2-form.ts#L165-L168), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.2) · 0.3.2 (2026-11-06)

- [ ] **36. Add text.** Catalog → Create → Quick App → Configuration → Settings → Advanced → Maximum attachments amount user can add
  - **What changed:** Turning **Attachments** on pre-fills the maximum with 10 (it was 1) (0.5.0).
  - **Where:** `3.catalog/2.agents.md`, section "Advanced settings", line 294
  - **Conditions:** A value the switch filled in is dropped when **Attachments** is turned off; a value the user set is kept. An existing app with types but no stored maximum also shows 10.
  - **Workflow check:** `quick-app-form-data.ts` and `QuickApp2Form.tsx` apply the default; the validation (whole number greater than 0) is unchanged.
  - **Current guide:** Line 294 says the value must be a whole number greater than 0 and does not give the starting value.
  - **Text:** When you turn **Attachments** on, this value starts at 10.
  - **Source:** [ai-dial-quickapps-frontend#355](https://github.com/epam/ai-dial-quickapps-frontend/pull/355), [`src/constants/quick-apps.ts#L39-L40`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/constants/quick-apps.ts#L39-L40), [`src/components/QuickApp2Form/QuickApp2Form.tsx#L220-L247`](https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/QuickApp2Form/QuickApp2Form.tsx#L220-L247), [release notes](https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0) · 0.5.0 (2026-12-09)

- [ ] **37. Replace text.** Catalog → Create → Quick App → Save; Organization folder
  - **What changed:** With organization units on, a user with write access in a unit saves an agent straight into the unit folder, with no publication request (1.4.0).
  - **Where:** `3.catalog/2.agents.md`, section "Preview and save", line 330
  - **Conditions:** Only when `ORG_UNITS_ENABLED=true` (default false) and the user has write access in the unit; other folders still submit a publication request.
  - **Workflow check:** `PublishPanel.tsx` and `useOrgUnitFolderGuards.ts` hide the author, credentials option and access rules for a direct save, and show "Credentials are not shared when it is saved directly to the folder."
  - **Current guide:** Line 330 says choosing a folder under Organization saves the item and submits a publication request.
  - **Replace:** `to save the item and submit a publication request.` → `to save the item and submit a publication request. If your organization uses organization units and you have write access in a unit, the item is saved straight into the unit folder and no publication request is sent.`
  - **Source:** [ai-dial-chat#9887](https://github.com/epam/ai-dial-chat/pull/9887), [ai-dial-chat#9938](https://github.com/epam/ai-dial-chat/pull/9938), [`libs/publish-panel/src/components/PublishPanel/PublishPanel.tsx#L696-L741`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/publish-panel/src/components/PublishPanel/PublishPanel.tsx#L696-L741), [`apps/chat/src/hooks/publish/useOrgUnitFolderGuards.ts#L31-L33`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/publish/useOrgUnitFolderGuards.ts#L31-L33), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Toolsets — `3.catalog/3.toolsets.md`

- [ ] **38. Add text.** Catalog → Toolsets → an OAuth toolset's card → ··· → Repair
  - **What changed:** A toolset's **···** menu gains **Repair** for dynamically registered OAuth clients (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "OAuth", line 114
  - **Conditions:** Only for OAuth toolsets whose client DIAL Core registered dynamically, and only for people who manage the toolset: an administrator of a public toolset, an editor of a public toolset without global credentials, the owner of a signed-out toolset, or a user with shared write access.
  - **Workflow check:** Repair deletes the existing credentials, so every user signs in again; it never appears for "Custom login", so many toolsets never show it. The confirmation says "Repair will re-register this toolset with the Authorization Server. Continue?"; for a public toolset it adds that all users must sign in again.
  - **Current guide:** The OAuth section describes sign-in and sign-out and never mentions **Repair**.
  - **Text:** If nobody can sign in to an OAuth toolset, someone who manages it can open its **···** menu and click **Repair**. DIAL Chat asks you to confirm, because repairing registers the toolset again with the authorization server and every user must then sign in again. **Repair** appears only for OAuth toolsets that DIAL Core registered automatically.
  - **Source:** [ai-dial-chat#10243](https://github.com/epam/ai-dial-chat/pull/10243), [`libs/chat-hooks/src/catalog/catalog-derivations.ts#L37-L60`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/catalog-derivations.ts#L37-L60), [`libs/catalog/src/components/Details/Header/hooks/useManageActions.tsx#L139-L150`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Details/Header/hooks/useManageActions.tsx#L139-L150), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **39. Replace text.** New chat → send a message to an agent that uses a toolset you are not signed in to → sign-in dialog
  - **What changed:** The **Sign-in required** dialog is replaced by a dialog titled **Sign in to** the toolset's name (OAuth) or **Connect** the name (API key), and **Connect N toolsets** for several (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 124
  - **Conditions:** The interactive dialog needs `LIVE_CHAT_INTERACTION_ENABLED` (default false). The pre-1.4 guide never stated that condition (older mismatch); confirm in the UI what a user sees with it off.
  - **Workflow check:** `SigninInterruptDialog.tsx` builds the single dialog (L196-L238) and the multi-toolset dialog with a progress bar (L307-L337). Read line 128 ("one row for each toolset... name and version") against the final dialog, because the multi-toolset dialog uses a card per request.
  - **Current guide:** Line 124 quotes **Sign-in required** and its description; both strings were removed.
  - **Replace:** `DIAL Chat opens **Sign-in required** before the conversation continues: "One or more tools or services need you to sign in before the conversation can continue."` → `DIAL Chat opens a sign-in dialog before the conversation continues. For one OAuth toolset it is titled **Sign in to** and the toolset's name; for one API-key toolset, **Connect** and the name. When several toolsets need you, it is titled **Connect** with the number of toolsets and shows how many are done.`
  - **Source:** [ai-dial-chat#10065](https://github.com/epam/ai-dial-chat/pull/10065), [ai-dial-chat#10190](https://github.com/epam/ai-dial-chat/pull/10190), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L307-L337`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L307-L337), [`libs/catalog/src/utils/signin-interrupt.ts#L85-L131`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/utils/signin-interrupt.ts#L85-L131), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **40. Retake a screenshot.** New chat → send a message to an agent that uses a toolset you are not signed in to → sign-in dialog
  - **What changed:** The dialog in the screenshot was replaced (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 126
  - **Conditions:** Needs `LIVE_CHAT_INTERACTION_ENABLED=true` on the capture environment, and a test toolset you are not signed in to.
  - **Workflow check:** Capture the single OAuth toolset state, which is the case the page describes; add a second capture for several toolsets only if a new image is wanted for the **Skip the rest** text.
  - **Current guide:** The image shows the old dialog.
  - **Image:** `3.catalog/img/toolset-sign-in-chat.png`
  - **Image check:** mismatch: titled **Sign-in required**, with the line "One or more tools or services need you to sign in...", **Decline** and **Log in**; none of these exist in 1.4.12.
  - **Capture:** The dialog **Sign in to** a test OAuth toolset, with **Skip toolset**, the sign-in button and **Allow offline use** ticked; test toolset name only; same file name.
  - **Source:** [ai-dial-chat#10065](https://github.com/epam/ai-dial-chat/pull/10065), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **41. Replace text.** New chat → send a message to an agent that uses a toolset you are not signed in to → sign-in dialog
  - **What changed:** The screenshot's alt text names the removed **Sign-in required**, **Decline** and **Log in**.
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 126
  - **Conditions:** Do this together with the retake in the previous item.
  - **Workflow check:** The alt text must follow the final image.
  - **Current guide:** Line 126 alt text: "The Sign-in required dialog for a toolset, with Decline, Log in, and Allow offline use".
  - **Replace:** `The Sign-in required dialog for a toolset, with Decline, Log in, and Allow offline use` → `The sign-in dialog for a toolset, with Skip toolset, the sign-in button, and Allow offline use`
  - **Source:** [ai-dial-chat#10065](https://github.com/epam/ai-dial-chat/pull/10065), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **42. Replace text.** New chat → send a message to an agent that uses a toolset you are not signed in to → sign in
  - **What changed:** The **Log in** button is replaced by **Sign in with** the provider's name or **Sign in** (OAuth) and **Save and continue** (API key) (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 130
  - **Conditions:** Same condition as the dialog. An API-key dialog has a password field with **Show API key** and **Hide API key**.
  - **Workflow check:** `SigninInterruptDialog.tsx` (single, L196-L238) shows a waiting state with a hint about blocked pop-ups while the provider window is open.
  - **Current guide:** Line 130 says **Log in** signs you in and mentions a row with an **API key** field.
  - **Replace:** `**Log in** — signs you in. For an OAuth toolset, a sign-in popup opens at the provider. If your browser blocks it, allow popups for DIAL Chat and try again. For an API key toolset, the row has an **API key** field, and you enter your key first.` → `**Sign in with** the provider's name, or **Sign in** — signs you in to an OAuth toolset. A sign-in popup opens at the provider, and the dialog shows a waiting message while you finish. If your browser blocks the popup, allow popups for DIAL Chat and try again. For an API-key toolset, the dialog has an **API key** field, and **Save and continue** saves your key.`
  - **Source:** [ai-dial-chat#10065](https://github.com/epam/ai-dial-chat/pull/10065), [ai-dial-chat#10190](https://github.com/epam/ai-dial-chat/pull/10190), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **43. Replace text.** New chat → send a message to an agent that uses a toolset you are not signed in to → skip
  - **What changed:** **Decline** and **Decline all** are replaced by **Skip toolset**, **Skip this toolset** and **Skip the rest** (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 131
  - **Conditions:** Same condition as the dialog. The code still calls the old decline handler, so skipping is the old decline. The rest of line 131, about the **Initialization issues** step and being asked to sign in again with every message, is not re-verified at 1.4.12: see Needs review.
  - **Workflow check:** Skipping continues the conversation without that toolset. Do not change the second half of the line until the open question is settled.
  - **Current guide:** Line 131 quotes **Decline** and **Decline all**.
  - **Replace:** `**Decline** — skips the sign-in for that row. When several rows are waiting, **Decline all** skips all of them.` → `**Skip toolset** — skips the sign-in. When several toolsets are waiting, each card has **Skip this toolset**, and **Skip the rest** skips all that remain.`
  - **Source:** [ai-dial-chat#10065](https://github.com/epam/ai-dial-chat/pull/10065), [`libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L307-L337`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L307-L337), [`apps/chat/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L76-L82`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L76-L82), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **44. Add text.** New chat → send a message to an agent that uses toolsets you are not signed in to → Log in all
  - **What changed:** **Log in all** signs you in to every waiting toolset in one run, with **Stop** and **Continue with** (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Sign in when you start a conversation", line 132
  - **Conditions:** Only when `TOOLSET_LOGIN_ALL_ENABLED` is on (default off; optionally limited by `TOOLSET_LOGIN_ALL_ENABLED_ROLES`), and only with several toolsets waiting.
  - **Workflow check:** Read `signin-interrupt.ts`; **Allow offline use** ("Required for scheduled and background runs.") stays.
  - **Current guide:** Line 132 covers **Allow offline use** only; nothing mentions **Log in all**.
  - **Text:** Where your deployment enables it, **Log in all** signs you in to every waiting toolset in one run. **Stop** pauses the run, and **Continue with** and a toolset's name resumes it.
  - **Source:** [ai-dial-chat#10190](https://github.com/epam/ai-dial-chat/pull/10190), [`libs/catalog/src/utils/signin-interrupt.ts#L85-L131`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/utils/signin-interrupt.ts#L85-L131), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **45. Replace text.** Catalog → Create → Toolset → Version
  - **What changed:** The toolset version rule changed (1.4.0).
  - **Where:** `3.catalog/3.toolsets.md`, section "Create a toolset", line 146
  - **Conditions:** On create and on **Save as new version** for Quick App, Custom App, schema-app and toolset versions in the editors and the Save panel. Re-saving an existing version unchanged uses a looser stored-version rule (no length limit), so the full rule is not enforced then.
  - **Workflow check:** The rule is `RESOURCE_VERSION_PATTERN`: ASCII letters, digits, `_`, `.`, `+`, `-`, 1 to 64 characters, no trailing dot, no leading underscore, no double underscore; the value is trimmed first. The toolset editor applies it through `validateDeploymentCreationFields`, the Save panel through `useResourceSavePanel`. The guide's Quick App and Custom App **Version** rows (`2.agents.md` lines 174 and 357) name no rule and need no change.
  - **Current guide:** Line 146 says to use only letters, digits, dots, underscores and dashes; it omits plus signs, the 64-character limit and the dot and underscore rules.
  - **Replace:** `Use only letters, digits, dots, underscores, and dashes.` → `Use letters, digits, dots, underscores, plus signs, and hyphens, up to 64 characters. The version cannot end with a dot, start with an underscore, or contain two underscores in a row.`
  - **Source:** [ai-dial-chat#9856](https://github.com/epam/ai-dial-chat/pull/9856), [`libs/chat-shared/src/utils/resource-version.ts#L16`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/utils/resource-version.ts#L16), [`libs/builder-form/src/utils/validate-deployment-creation-fields.ts#L63-L72`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/builder-form/src/utils/validate-deployment-creation-fields.ts#L63-L72), [`libs/chat-hooks/src/catalog/useResourceSavePanel/useResourceSavePanel.ts#L353-L354`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/useResourceSavePanel/useResourceSavePanel.ts#L353-L354), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### File Manager — `4.files.md`

- [ ] **46. Retake a screenshot.** Sidebar → File Manager
  - **What changed:** **Sort** is icon-only in the File Manager (file-manager 0.5.x, 1.4.0).
  - **Where:** `4.files.md`, section "File Manager", line 14
  - **Conditions:** Always. Compact view is a different state; use the normal desktop width.
  - **Workflow check:** The sidebar entries and file icons also changed with the UI kit bump; retake in one pass.
  - **Current guide:** The image shows a labelled "Sort" dropdown button; the alt text still lists Sort and stays accurate.
  - **Image:** `img/files-manager.png`
  - **Image check:** mismatch: the control above the list is a labelled "Sort" button with a chevron; 1.4.12 shows an icon-only **Sort** button.
  - **Capture:** File Manager → **My files** on a desktop-width window with test files only, same crop as now (tabs, folder tree, path, search, **Sort**, **Show hidden files**, **Add**); collapse or filter the real chat list in the sidebar; alt text unchanged.
  - **Source:** [`package.json#L150`](https://github.com/epam/ai-dial-chat/blob/1.4.12/package.json#L150), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **47. Replace text.** Sidebar → File Manager → Sort
  - **What changed:** The File Manager's **Sort** is an icon button with a menu of **Name**, **Modified date**, **Size**, **Ascending** and **Descending** (file-manager 0.5.x, pinned 0.5.6 in 1.4.0).
  - **Where:** `4.files.md`, section "Find a file", line 42
  - **Conditions:** Always. The menu content comes from `@epam/ai-dial-react-file-manager` 0.5.6, read from its public tag because the host pins exactly that version.
  - **Workflow check:** `FileManagerSortDropdown.tsx` at 0.5.6; chat passes no label, so the button is icon-only outside the compact view.
  - **Current guide:** Line 42 says **Sort** changes the order of the list and does not describe the menu.
  - **Replace:** `**Sort** changes the order of the list.` → `The **Sort** icon button opens a menu with **Name**, **Modified date**, and **Size**, then **Ascending** or **Descending**.`
  - **Source:** [`package.json#L150`](https://github.com/epam/ai-dial-chat/blob/1.4.12/package.json#L150), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10), [`FileManagerSortDropdown.tsx`](https://github.com/epam/ai-dial-react-file-manager/blob/0.5.6/src/components/FileManager/components/FileManagerSortDropdown/FileManagerSortDropdown.tsx#L1)

- [ ] **48. Replace text.** File Manager → a file's ··· → Copy to or Move to
  - **What changed:** **Copy to** and **Move to** open a side panel instead of a modal folder browser (1.4.0).
  - **Where:** `4.files.md`, section "File and folder actions", line 69
  - **Conditions:** Always. Copying or moving between **My files**, **Shared** and **Organization** is still unsupported (the page says so elsewhere).
  - **Workflow check:** The panel is titled **Copy file**, **Copy folder** or **Copy N items** (and the move equivalents), has a folder tree and **Add folder**, and a **Copy** or **Move** button. Move opens on the source folder like Copy; the source folder and a moved folder's own subtree are disabled, which is what the rest of line 69 says.
  - **Current guide:** Line 69 calls the destination picker a folder browser.
  - **Replace:** `picked from a folder browser. In the browser, **Add folder** creates a new folder.` → `picked in a side panel that has a folder tree, an **Add folder** button that creates a new folder, and a **Copy** or **Move** button.`
  - **Source:** [ai-dial-chat#9970](https://github.com/epam/ai-dial-chat/pull/9970), [ai-dial-chat#10033](https://github.com/epam/ai-dial-chat/pull/10033), [`libs/chat-shared/src/file-manager/DialFileManagerShell/DialFileManagerShell.tsx#L470-L492`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/file-manager/DialFileManagerShell/DialFileManagerShell.tsx#L470-L492), [`apps/chat/src/pages/DialFileManagerPage/DialFileManagerPage.tsx#L238-L252`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/DialFileManagerPage/DialFileManagerPage.tsx#L238-L252), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **49. Add a screenshot.** File Manager → a file's ··· → Copy to
  - **What changed:** The **Copy to** side panel has no screenshot (1.4.0).
  - **Where:** `4.files.md`, section "File and folder actions", line 69
  - **Conditions:** Always.
  - **Workflow check:** Open the panel from a file in **My files** so that the folder tree and **Add folder** are visible.
  - **Current guide:** The page has only the menu screenshot (`file-actions-menu.png`, which is still correct).
  - **New image:** `img/file-copy-to-panel.png`
  - **Capture:** File Manager → **My files** → a test file's ··· → **Copy to**, showing the side panel with the folder tree, **Add folder** and **Copy**; test files only; alt text: "The Copy to side panel with a folder tree, Add folder, and Copy".
  - **Source:** [ai-dial-chat#9970](https://github.com/epam/ai-dial-chat/pull/9970), [`libs/chat-shared/src/file-manager/DialFileManagerShell/DialFileManagerShell.tsx#L470-L492`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/file-manager/DialFileManagerShell/DialFileManagerShell.tsx#L470-L492), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **50. Replace text.** File Manager → a file's ··· → Download
  - **What changed:** The download queue says "Downloading N files" ("Transferring N files" when mixed with uploads); "Preparing download…" is gone (1.4.0).
  - **Where:** `4.files.md`, section "File and folder actions", line 70
  - **Conditions:** Always.
  - **Workflow check:** "Preparing download…" is absent from `apps/` and `libs/` at 1.4.12 (grep).
  - **Current guide:** Line 70 quotes **Preparing download…**.
  - **Replace:** `A queue shows **Preparing download…** and its progress.` → `A queue titled "Downloading" with the number of files shows its progress; when downloads and uploads run together it says "Transferring" instead.`
  - **Source:** [ai-dial-chat#10033](https://github.com/epam/ai-dial-chat/pull/10033), [`apps/chat/src/pages/DialFileManagerPage/DialFileManagerPage.tsx#L238-L252`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/DialFileManagerPage/DialFileManagerPage.tsx#L238-L252), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Sharing and publishing — `5.sharing-and-publishing.md`

- [ ] **51. Replace text.** Item ··· → Publish → Publish to folder → Choose → Change
  - **What changed:** The Save and Publish destination trees offer folder creation only under **Personal** (1.4.0).
  - **Where:** `5.sharing-and-publishing.md`, section "Publish an item", line 130
  - **Conditions:** Always, no flag. Folders under **Organization** (and organization units) are managed in DIAL Admin.
  - **Workflow check:** `useOrgUnitFolderGuards.ts` limits "Create new folder", "Add child" and "Add sibling" to Personal; saving still lets you create folders under Personal.
  - **Current guide:** Line 130 says you can search or create a folder in the folder view.
  - **Replace:** `There you can search or create a folder.` → `There you can search for a folder. Folders under **Organization** are created by administrators, so you cannot create one here.`
  - **Source:** [`apps/chat/src/hooks/publish/useOrgUnitFolderGuards.ts#L31-L33`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/publish/useOrgUnitFolderGuards.ts#L31-L33), [`apps/chat/src/components/PublishConversationPanelContainer/PublishConversationPanelContainer.tsx#L181`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/PublishConversationPanelContainer/PublishConversationPanelContainer.tsx#L181), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **52. Replace text.** Catalog → Agents → an agent you own → Publish → Before you submit
  - **What changed:** The Publish panel lists an agent's private dependencies under **Dependencies** and publishes them with it (1.4.0).
  - **Where:** `5.sharing-and-publishing.md`, section "Before you submit", line 139
  - **Conditions:** Applications only; conversations and projects keep the private-resources warning.
  - **Workflow check:** Prompts, skills, toolsets, applications and the icon the agent uses are copied in the same request; an existing target is reused; public items and built-in models are not dependencies. A non-administrator whose agent uses a folder of files goes through approval ("A direct save isn't possible: the application uses a folder of files").
  - **Current guide:** Line 139 describes only the warning, for every item type.
  - **Replace:** `if the item uses your private resources, the form lists them here.` → `if a conversation or project uses your private resources, the form lists them here. For an agent, the form shows **Dependencies** instead, and those resources are published together with the agent.`
  - **Source:** [ai-dial-chat#9856](https://github.com/epam/ai-dial-chat/pull/9856), [ai-dial-chat#9903](https://github.com/epam/ai-dial-chat/pull/9903), [`apps/chat/src/utils/publish.ts#L216-L230`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/utils/publish.ts#L216-L230), [`libs/publish-panel/src/components/PublishPanel/PublishPanel.tsx#L760-L766`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/publish-panel/src/components/PublishPanel/PublishPanel.tsx#L760-L766), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **53. Replace text.** Catalog → Agents → an agent you own → Publish
  - **What changed:** Publishing an agent now publishes its first-level private dependencies (1.4.0).
  - **Where:** `5.sharing-and-publishing.md`, section "What is published along with an item", line 177
  - **Conditions:** Applications only.
  - **Workflow check:** `application-publish-preparation.service.ts` copies the dependencies under the public bucket in the same publication request. What the form says about an agent that uses a folder of files was not re-read: the writer confirms it in the Publish panel before keeping or dropping the files remark.
  - **Current guide:** Line 177 says only the agent is published and its files and prompts are not.
  - **Replace:** `**Agent:** only the agent is published. Its files and prompts are **not** published.` → `**Agent:** the agent is published together with the private prompts, skills, toolsets, and applications it uses directly, and its icon. The publish form lists them under **Dependencies**.`
  - **Source:** [ai-dial-chat#9856](https://github.com/epam/ai-dial-chat/pull/9856), [ai-dial-chat#9903](https://github.com/epam/ai-dial-chat/pull/9903), [`apps/chat-api/src/publish/application-publish-preparation.service.ts#L60-L66`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/publish/application-publish-preparation.service.ts#L60-L66), [`apps/chat-api/src/publish/dependencies/publish-dependency.util.ts#L10-L16`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/publish/dependencies/publish-dependency.util.ts#L10-L16), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **54. Replace text.** Catalog → a published item → Unpublish
  - **What changed:** Approvers of the published copy's folder can request unpublishing (1.3.0).
  - **Where:** `5.sharing-and-publishing.md`, section "Unpublish", line 195
  - **Conditions:** Administrators, approvers of the copy's folder and the publisher see **Unpublish**; the API answers 403 to others.
  - **Workflow check:** `useCatalogPublishing.ts` hides the entry when it resolves no unpublishable folder for the user.
  - **Current guide:** Line 195 names the publisher and administrators and omits approvers.
  - **Replace:** `Administrators can also request it.` → `Administrators, and approvers of the published copy's folder, can also request it.`
  - **Source:** [ai-dial-chat#9489](https://github.com/epam/ai-dial-chat/pull/9489), [`apps/chat-api/src/publish/publish.controller.ts#L335-L352`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/publish/publish.controller.ts#L335-L352), [`apps/chat/src/hooks/useCatalogPublishing/useCatalogPublishing.ts#L203-L225`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/useCatalogPublishing/useCatalogPublishing.ts#L203-L225), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.3.0) · 1.3.0 (2026-11-12)

- [ ] **55. Replace text.** Catalog → a published item in an organization unit folder → Unpublish
  - **What changed:** An administrator or approver unpublishing from an organization-unit folder removes the copy for everyone right away (1.4.0).
  - **Where:** `5.sharing-and-publishing.md`, section "Unpublish", line 197
  - **Conditions:** Only when `ORG_UNITS_ENABLED=true`; direct unpublish only for folders inside a unit where the user can approve; a plain public folder is never direct, even for an administrator. The same "requires approval" sentence also appears on the agents, toolsets, skills, prompts and projects pages; leave those unless the owners treat units as part of the guide.
  - **Workflow check:** `unpublish-direct.ts` and `useUnpublishDirectCheck.ts` choose the outcome; direct unpublish for projects was not found (see Needs review).
  - **Current guide:** Line 197 says unpublishing always requires approval before the copy is removed.
  - **Replace:** `Like publishing, it requires approval before the copy is removed.` → `Like publishing, it requires approval before the copy is removed, unless the copy is in an organization unit folder where you are an administrator or approver. In that case DIAL Chat asks you to confirm that it is removed for everyone right away, and shows "Unpublished" afterwards.`
  - **Source:** [ai-dial-chat#9887](https://github.com/epam/ai-dial-chat/pull/9887), [ai-dial-chat#10153](https://github.com/epam/ai-dial-chat/pull/10153), [`libs/chat-hooks/src/org-units/unpublish-direct.ts#L30-L44`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/org-units/unpublish-direct.ts#L30-L44), [`apps/chat/src/hooks/publish/useUnpublishDirectCheck.ts#L43-L50`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/publish/useUnpublishDirectCheck.ts#L43-L50), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Usage and settings — `6.usage-and-settings.md`

- [ ] **56. Replace text.** Sidebar → your name → Settings → Package
  - **What changed:** Settings gets a **Package** tab for users who hold a DIAL Core package (1.4.0).
  - **Where:** `6.usage-and-settings.md`, section "Settings", line 16
  - **Conditions:** Only for a user for whom `GET /api/v1/user/budgets` returns a package; the tab is in the Settings dialog, not the Settings page.
  - **Workflow check:** `useSettingsTabConfig.tsx` builds Package only when `surface === Dialog && hasPackages`; the first tab is selected on open.
  - **Current guide:** Line 16 says Settings contains **Preferences** and, when available, **Extensions**.
  - **Replace:** `Settings contains **Preferences** and, when available, **Extensions**.` → `Settings contains **Package** (only if you hold a DIAL Core package), **Preferences**, and, when available, **Extensions**.`
  - **Source:** [ai-dial-chat#10145](https://github.com/epam/ai-dial-chat/pull/10145), [ai-dial-chat#10179](https://github.com/epam/ai-dial-chat/pull/10179), [`apps/chat/src/hooks/useSettingsTabConfig.tsx#L45-L70`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/useSettingsTabConfig.tsx#L45-L70), [`apps/chat/src/components/SettingsModal/SettingsModal.tsx#L102-L171`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/SettingsModal/SettingsModal.tsx#L102-L171), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **57. Add text.** Sidebar → your name → Settings → Preferences → Save, Cancel
  - **What changed:** **Preferences** edits are drafts applied with **Save** (1.4.0).
  - **Where:** `6.usage-and-settings.md`, section "Preferences", line 20
  - **Conditions:** Dialog only; **Extensions** has only **Close**.
  - **Workflow check:** `SettingsModal.tsx`: the package pick is saved first, then the preferences; a failed save keeps the dialog open; **Cancel**, the close button and Escape discard changes. A user who changes **Theme** and clicks **Close** loses the change, and the guide never said **Save** is needed.
  - **Current guide:** Line 20 lists the settings and says nothing about saving.
  - **Text:** Changes on **Preferences** apply only when you click **Save**. **Cancel**, the close button, and the Escape key discard them.
  - **Source:** [ai-dial-chat#10145](https://github.com/epam/ai-dial-chat/pull/10145), [`apps/chat/src/components/SettingsModal/SettingsModal.tsx#L102-L171`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/SettingsModal/SettingsModal.tsx#L102-L171), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **58. Add text.** Sidebar → your name → Settings → Package
  - **What changed:** The **Package** tab shows each package's usage and lets you pick the one your requests are charged to (1.4.0).
  - **Where:** `6.usage-and-settings.md`, section "Preferences", line 22
  - **Conditions:** Only when you hold at least one DIAL Core package. The composer banner "Select a package in Settings to send messages." appears when packages are mandatory and none is picked, and the day and month limit warnings need `SPENDING_LIMITS_MODE=enforce` (default off). Put this under a new **Package** heading before **Preferences** if the writer prefers to follow the tab order.
  - **Workflow check:** `PackageTab.tsx` shows one selectable card per package: used of total this month, percentage used, "On pace for about ... by ...", "Resets ..." and per-model lines. The picked package is sent as the `X-DIAL-BUDGET` header, shown as a caption under your name in the account menu, and stored with scheduled tasks.
  - **Current guide:** No page describes packages; `6.usage-and-settings.md` lines 85-95 describe the **Usage** page budgets, which already match (see chat:N1).
  - **Text:** **Package** appears only if you hold at least one DIAL Core package. It shows one card per package with what you have used of the total this month, the percentage used, a projection such as "On pace for about ... by ...", when it resets, and the usage of each model. Pick a package and click **Save**: DIAL Chat then charges your requests to it, shows its name under your name in the account menu, and stores it with the scheduled tasks you create. When your administrator requires a package and none is picked, the composer shows "Select a package in Settings to send messages."
  - **Source:** [ai-dial-chat#10145](https://github.com/epam/ai-dial-chat/pull/10145), [ai-dial-chat#10179](https://github.com/epam/ai-dial-chat/pull/10179), [`apps/chat/src/pages/SettingsPage/PackageTab/PackageTab.tsx#L44-L131`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/SettingsPage/PackageTab/PackageTab.tsx#L44-L131), [`libs/chat-hooks/src/usage/useUsageLimitBanner/useUsageLimitBanner.ts#L161-L205`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/usage/useUsageLimitBanner/useUsageLimitBanner.ts#L161-L205), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **59. Add a screenshot.** Sidebar → your name → Settings → Package
  - **What changed:** The **Package** tab has no screenshot (1.4.0).
  - **Where:** `6.usage-and-settings.md`, section "Preferences", line 22
  - **Conditions:** Needs an account that holds a DIAL Core package; capture with a test package.
  - **Workflow check:** The Preferences screenshot (a user with no package) stays as it is.
  - **Current guide:** The page has no image of the tab.
  - **New image:** `img/settings-package.png`
  - **Capture:** Settings dialog with **Package** selected for a test account with two packages, showing the cards, **Cancel** and **Save**; blur names, emails and avatars; alt text: "The Package tab with a card for each package, Cancel, and Save".
  - **Source:** [ai-dial-chat#10145](https://github.com/epam/ai-dial-chat/pull/10145), [`apps/chat/src/pages/SettingsPage/PackageTab/PackageTab.tsx#L44-L131`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/SettingsPage/PackageTab/PackageTab.tsx#L44-L131), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

### Projects — `7.projects.md`

- [ ] **60. Add text.** Sidebar → Projects → New project → Instructions
  - **What changed:** **Instructions** flag text over 32,000 characters (1.4.0).
  - **Where:** `7.projects.md`, section "Create a project", line 38
  - **Conditions:** Projects is a preview feature behind `PROJECTS_ENABLED` (default false). The page's 2026-09-21 start is an assumption because `7.projects.md` has no `last_verified`.
  - **Workflow check:** `ProjectCreateForm.tsx` disables **Create** and **Save** while the text is over the limit; the error text is the UI library's default, so the writer must read it in the UI.
  - **Current guide:** Line 38 says only that **Instructions** are Markdown guidance.
  - **Text:** The text can hold up to 32,000 characters. The field flags longer text, and **Create** and **Save** stay unavailable until you shorten it.
  - **Source:** [ai-dial-chat#10008](https://github.com/epam/ai-dial-chat/pull/10008), [ai-dial-chat#10011](https://github.com/epam/ai-dial-chat/pull/10011), [`libs/projects/src/utils/project-instructions.ts#L2`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/utils/project-instructions.ts#L2), [`libs/projects/src/components/ProjectCreateForm/ProjectCreateForm.tsx#L131-L143`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/components/ProjectCreateForm/ProjectCreateForm.tsx#L131-L143), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **61. Add text.** Sidebar → Projects → New project → Context
  - **What changed:** A project cannot hold more context files than a limit, 100 by default (1.4.0).
  - **Where:** `7.projects.md`, section "Create a project", line 45
  - **Conditions:** `PROJECT_CONTEXT_MAX_FILES` (default 100) is operator-set; projects are a preview feature.
  - **Workflow check:** The error "A project can't have this many context files" comes from the create page (`ProjectCreatePage.tsx`).
  - **Current guide:** Line 45 gives size limits and formats but no file-count limit.
  - **Text:** A project can hold up to 100 context files by default; your administrator can change this limit. DIAL Chat reports "A project can't have this many context files" when you go over it.
  - **Source:** [ai-dial-chat#10137](https://github.com/epam/ai-dial-chat/pull/10137), [`apps/chat/src/pages/ProjectCreatePage/ProjectCreatePage.tsx#L61`](https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/ProjectCreatePage/ProjectCreatePage.tsx#L61), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **62. Add text.** Sidebar → Projects → a project → Details → Instructions
  - **What changed:** Long instructions collapse to five lines with **Show more** and **Show less** (1.4.0).
  - **Where:** `7.projects.md`, section "Open a project", line 51
  - **Conditions:** Projects is a preview feature.
  - **Workflow check:** `ProjectView.tsx` truncates the instructions in the **Details** panel.
  - **Current guide:** Line 51 says the **Details** panel shows the project's instructions.
  - **Text:** In **Details**, long instructions are shortened to five lines. Click **Show more** to read all of them and **Show less** to collapse them again.
  - **Source:** [ai-dial-chat#10011](https://github.com/epam/ai-dial-chat/pull/10011), [`libs/projects/src/components/ProjectView/ProjectView.tsx#L66`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/components/ProjectView/ProjectView.tsx#L66), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

- [ ] **63. Add text.** Sidebar → Projects → a project you lost access to
  - **What changed:** A project you no longer have access to shows a dedicated message (1.4.0).
  - **Where:** `7.projects.md`, section "Open a project", line 51
  - **Conditions:** Projects is a preview feature. Which project pages show the message beyond the project view was not traced.
  - **Workflow check:** `projects.view.accessDenied` replaces a retry state; the message reads "You no longer have access to this project" with the line "The owner may have stopped sharing it or deleted it."
  - **Current guide:** Line 51 describes opening a project and nothing about a lost access.
  - **Text:** If you no longer have access to a project, for example because the owner stopped sharing it or deleted it, DIAL Chat shows "You no longer have access to this project" instead of the project.
  - **Source:** [ai-dial-chat#9967](https://github.com/epam/ai-dial-chat/pull/9967), [`libs/projects/src/components/ProjectView/ProjectView.tsx#L66`](https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/components/ProjectView/ProjectView.tsx#L66), [release notes](https://github.com/epam/ai-dial-chat/releases/tag/1.4.0) · 1.4.0 (2026-12-10)

## Changes in the releases

- Settings → **Package** tab, **Save**/**Cancel** for Preferences, package shown in the account menu, banners in enforce mode. _chat 1.4.0._ chat:F1 (items 56, 57, 58, 59); platform:P8 (items 56, 58).
- Onboarding tour: **Close tour**, **Skip tour**, step counter, **Reset tour progress**; preview and operator-configured. _chat 1.4.0._ chat:F2 (items 1, 2).
- "(draft)" mark on sidebar conversations with an unsent draft. _chat 1.4.10._ chat:F3 (item 4).
- Icon-only **Sort** button on Catalog, Scheduled tasks, Projects and File Manager. _chat 1.4.0._ chat:F4 (items 8, 9, 18, 19, 46, 47).
- Catalog filter redesign: **Filter by topic**, applied-topic tags, **Folders** tree; **My** removed. _chat 1.4.0 and 1.4.10._ chat:F5 (items 13, 14, 15, 16, 17, 23); text:T3 (items 14, 16).
- Repeated stage runs are no longer grouped with a count and **Attempt N**. _chat 1.4.0._ chat:F6 (item 7); text:T1 (items 7, 39, 41, 43, 50).
- The slash menu searches skills outside **My Collection**. _chat 1.4.0._ chat:F7 (items 5, 6).
- Toolset sign-in dialog redesign (**Sign in to**, **Connect**, **Skip toolset**, **Log in all**); needs `LIVE_CHAT_INTERACTION_ENABLED`. _chat 1.4.0._ chat:F8 (items 39, 40, 41, 42, 43, 44); chat:NS1; text:T1 (items 7, 39, 41, 43, 50).
- Toolset **Repair** for dynamically registered OAuth clients. _chat 1.4.0._ chat:F9 (item 38).
- **Connect** tab with Responses, Anthropic Messages and custom routes. _chat 1.4.0._ chat:F10 (items 20, 21).
- Scheduled task time-zone picker (**Change timezone**). _chat 1.4.0._ chat:F11 (item 10).
- Creating a Quick App skips the **Save** panel. _chat 1.4.0._ chat:F12 (item 22).
- Publishing an agent publishes its first-level private dependencies; no folder creation under Organization; org-unit direct save and unpublish (off by default). _chat 1.4.0._ chat:F13 (items 52, 53); chat:F14 (item 51); chat:F15 (items 37, 55); platform:P7 (items 37, 55).
- File Manager **Copy to** / **Move to** side panel and download queue wording. _chat 1.4.0._ chat:F16 (items 48, 49, 50).
- Projects: instruction and context-file limits, **Show more**, lost-access message (preview). _chat 1.4.0._ chat:F17 (items 60, 61, 62, 63); platform:P6.
- External Markdown images are blocked unless the origin is allowed. _chat 1.4.11._ chat:F18 (item 3).
- Toolset version rule: ASCII letters, digits, `_`, `.`, `+`, `-`, up to 64 characters, no trailing dot, no leading or double underscore. _chat 1.4.0._ chat:F19 (item 45).
- "This agent is no longer available" error after sending to a removed agent. _chat 1.4.3._ chat:F20.
- Failed scheduled-task runs are expandable rows with **Open conversation**; no every-N-weeks control exists. _chat 1.2.20, 1.3.0._ platform:P2 (items 11, 12).
- Unpublish limited to administrators, folder approvers and the publisher. _chat 1.3.0._ platform:P11 (item 54).
- Quick App editor: add-on rows and details windows (red line, logged-out marking, organization-credentials banner, tabs), MCP agents in **Add toolsets**, **Add** button, attachment type groups, Code Interpreter condition. _quickapps-frontend 0.3.0 to 0.5.1._ qf:F1 (items 27, 32); qf:F2 (item 24); qf:F3 (items 28, 30); qf:F4 (item 29); qf:F5 (items 34, 36); qf:F6 (item 35); qf:F7 (items 25, 26, 31, 33).
- Quick App runtime: file tools on by default, time zone from Chat, nested stages, project chats (preview), tool discovery, add-attachment tool on by default, richer error steps. _quickapps-backend 0.12.0 to 0.15.1._ qb:F1; qb:F2; qb:F3; qb:F4; qb:F10; qb:F11; qb:F13.

## Reviewed, no guide impact

- `chat:F26` (no-guide-impact): UI kit bump restyles every screenshot. Whole-UI drift (UI kit 0.17.x, Tailwind v4, flat file-type icons) is noted once in the Summary; only screenshots with a demonstrated mismatch are retaken.
- `chat:N1` (already-covered): Usage page budgets and spending limits. `6.usage-and-settings.md` lines 85-95 match the code.
- `chat:N2` (already-covered): Seasonal celebrations switch. Lines 20 and 36-38 match the code.
- `chat:N3` (already-covered): Skills and prompts: Created by, replace-or-duplicate text. `4.skills.md` lines 35 and 95 and `5.prompts.md` line 32 already say "Created by" and "Replace or duplicate it?".
- `qf:F9` (already-covered): Edit JSON window. The guide already matches (see the finding); images read where noted show no mismatch.
- `qf:F10` (already-covered): Settings column and Advanced settings window. The guide already matches (see the finding); images read where noted show no mismatch.
- `qf:F11` (already-covered): Conversation starters window. The guide already matches (see the finding); images read where noted show no mismatch.
- `qf:F12` (already-covered): Toolsets defined only in JSON, Tools tab search. The guide already matches (see the finding); images read where noted show no mismatch.
- `qf:F13` (already-covered): Built-in file tools switch removed. The guide already matches (see the finding); images read where noted show no mismatch.
- `qf:F17` (already-covered): Other pages that mention Quick Apps. No mismatch on the toolsets, skills, models, index, projects, files and prompts pages.
- `qb:F1` (already-covered): Quick Apps work in project chats (preview). `7.projects.md` line 61 and "View outputs" are generic and accurate; the detail needs preview setup the notes call unconfirmed.
- `qb:F2` (already-covered): File tools are on by default. `2.agents.md` lines 306-309 already describe the default and `read_only`.
- `qb:F3` (already-covered): Time awareness follows the user's time zone. Line 295 matches; the screenshot shows the toggle on.
- `qb:F4` (already-covered): A called Quick App's stages nest under Calling X. `1.conversations.md` line 212 already says so.
- `qb:F5` (no-guide-impact): Temperature dropped for models that do not support it. Line 293 ("available only for models that allow it") is consistent.
- `qb:F6` (no-guide-impact): Initialization issues level filter. Default `warning` shows everything; no guide text depends on a hidden issue.
- `qb:F11` (already-covered): Add attachment tool on by default. The frontend research settled the open question: the editor toggle always writes `representation_tooling` explicitly (`{"add_attachment": true}` or `null`), so the default change affects only apps whose JSON omits the key; lines 297 and 300 stay correct.
- `qb:F14` (no-guide-impact): dial_rag no longer sees earlier calls. Only an image alt names the document search step; no text describes the history behavior.
- `platform:P1` (already-covered): File Preview from a File Manager row. `4.files.md` line 71 already says clicking a row opens a preview and lists the formats; the unsupported-file message text is not quoted (optional).
- `platform:P3` (already-covered): Custom viewers. `0.index.md` line 61 already says some applications display their own interface in the chat area.
- `platform:P4` (already-covered): Controlled creation (CATALOG_CREATION_ROLES). `3.catalog/0.index.md` line 73 already says Create is hidden if you cannot create any of the available items.
- `platform:P6` (already-covered): Projects (preview). `7.projects.md` exists; the new limits are items under chat:F17.
- `platform:P9` (already-covered): Seasonal celebrations default (UI_EVENT_ENABLED_BY_DEFAULT). Lines 20 and 36-38 match (operator default until the user picks); see chat:N2.
- `platform:P10` (already-covered): ENABLED_UI_FEATURES: hide-conversation-import, hide-usage-page, hide-user-menu-identity, hide-starter-icon. `1.conversations.md` line 403, `6.usage-and-settings.md` line 100 and `0.index.md` line 37 already say deployments can hide these; the other two are operator-level.
- `platform:P12` (already-covered): Scheduled tasks Limited access banner. `2.scheduled-tasks.md` lines 29-33 document the banner.
- `platform:P13` (already-covered): Conversation attachments published with the conversation. `5.sharing-and-publishing.md` line 175 already says so; the file-count cap (1000) is operator-set and its user-facing error text is not settled.
- `platform:P14` (no-guide-impact): Completion preparation timeout (503). Operator setting; the client shows the generic "Couldn't finish this response" banner and the guide has no error-message section.
- `platform:P15` (no-guide-impact): Usage token rows need DIAL Core 0.49. Deployment requirement; the guide describes the popover without version dependencies.
- `platform:P16` (no-guide-impact): ADDITIONAL_CONTENT_LOCALES. Feeds only the editors' **Locales** field; the metadata tables list no Locales row. Owners may add one.
- `platform:P17` (no-guide-impact): Role-gated features follow the configured roles claim. Operator-level; the guide already says features depend on deployment settings and permissions.
- `platform:P18` (no-guide-impact): Toasts move to the bottom-end corner. No page states where toasts appear.
- `text:T2` (already-covered): Apply changes (1.conversations.md line 307). Still correct: `chatSettings.saveLabel` is "Apply changes"; the removed `buttons.apply` was the old catalog filter button.
- `text:T4` (already-covered): Author in the Publish panel. The Publish panel field is still **Author** (`publish.authorLabel`); only the catalog details row became **Created by**. The field is hidden when the host passes no author handler or the save is a direct write into a unit (see Needs review under chat:F15).
- `text:T5` (already-covered): Remove from My List. Still the label (`buttons.removeFromMyList`).
- `text:T6` (no-guide-impact): Scheduled task label. `scheduledTasks.typeLabel` is unused at 1.4.12 and the three sentences are prose, not quotes of it.
- `text:T8` (no-guide-impact): Apply in the DIAL Loop JSON editor (`2.agents.md` lines 1034 and 1036). Describes the DIAL Loop editor (`loop-json-editor.png`), which none of the three researched repositories ships; the removed `buttons.apply` was the DIAL Chat catalog filter button.
- `text:T9` (no-guide-impact): Weak quickapps-frontend hits (details, "External tools and services...") on `2.agents.md`. Prose, not quotes; the lines that need edits (217, 219, 222, 234) are covered by qf:F1, F3 and F4.

## Needs review

### Research unfinished

- `chat:F4` — Sort is an icon-only button on Catalog, Scheduled tasks, Projects and File Manager. Lines 51, 58 and 42 of three pages, and three screenshots, show the labelled dropdown.
  - Required; recommendation: Not inspected: `7.projects.md` line 24 ("the sort menu") with `img/projects.png`, and `catalog-search-list-view.png`. Compare both with the 1.4.12 UI; no edit is claimed.
- `chat:F25` — Deployments with no sign-in (anonymous mode). Operator setting only; no page covers sign-in and what a user sees was not traced.
  - Optional; recommendation: Defer; operator-level and not documented anywhere in the guide.
  - Follow-up: Trace the anonymous-mode UI (no user menu, no Settings, sharing) before any page work.
- `chat:F27` — Model Limits tab footer note. The Limits tab ends with "Model-specific limits only..."; the existing screenshot shows no footer note but may be cropped.
  - Optional; recommendation: Retake only if the tab differs from the image; if so, also add that rows show used/total with a progress bar (see text:T7).
  - Follow-up: Compare `3.catalog/img/catalog-model-limits-tab.png` with the current tab.
- `chat:NS1` — Toolset sign-in: Initialization issues step and re-prompt at 1.4.12. Line 131 says a skipped toolset leaves an **Initialization issues** step "with a warning" and that DIAL Chat asks you to sign in again with every message. The backend research found the step is marked failed, not a warning, at 0.15.1, and neither researcher re-traced the re-prompt at 1.4.12.
  - Required; recommendation: Required: settle before the second half of `3.catalog/3.toolsets.md` line 131 is edited; the first half is covered by the item that replaces **Decline**.
  - Follow-up: With `LIVE_CHAT_INTERACTION_ENABLED` on, skip a toolset in a test conversation, then read the **Initialization issues** step status in the response and send a second message to see whether the dialog opens again.
- `chat:NS2` — Direct unpublish for projects in organization units. Projects unpublish strings still say "submitted for admin approval"; direct unpublish was found only for catalog items.
  - Optional; recommendation: Optional; settle before `7.projects.md` line 136 is changed.
  - Follow-up: Read the project unpublish container at 1.4.12.
- `chat:NS3` — Chat screenshots not inspected by the research. `projects.png`, `project-details.png`, `catalog-model-connect-tab.png`, `catalog-connect-tab.png`, `scheduled-task-custom-repeat.png` and `scheduled-tasks-editor.png` were not compared with 1.4.12.
  - Optional; recommendation: Optional; comparison list for the writers.
  - Follow-up: Compare each image with the 1.4.12 UI; retake only on a demonstrated mismatch.
- `qf:F7` — Pickers confirm with Add, not Confirm. Lines 209, 217, 232 and 242 say "3. Confirm."
  - Required; recommendation: Optional: the shared picker footer JSX (`libs/catalog/src/components/CatalogPickerModal` at ai-dial-chat 1.4.1) was not read; the label wiring and its doc comment were. A writer sees the button while capturing and confirms it.
- `qb:F8` — A Quick App rejects a typed system prompt. The system prompt field can show for a Quick App, but sending text there fails with HTTP 400; the guide says conversation settings vary by agent.
  - Optional; recommendation: Optional; predates the page's date. If confirmed, extend the note at `1.conversations.md` lines 311-312.
  - Follow-up: Confirm in a running Chat whether the field shows for a Quick App and what the user sees.
- `qb:F9` — Declining a toolset sign-in leaves a failed Initialization issues step. The backend marks the step failed; the guide says "with a warning". Same question as chat:NS1.
  - Optional; recommendation: See chat:NS1.
  - Follow-up: Settled by chat:NS1: decline a sign-in in a running Chat and look at the step.
- `qb:F12` — Interactive forms from a called deployment. Off by default and set per tool in JSON; no page describes a form in a response, and what Chat draws was not established.
  - Optional; recommendation: Optional; no action until the Chat side is traced.
  - Follow-up: Read how ai-dial-chat renders a form schema in a response.
- `platform:P2` — Scheduled tasks: weekdays, every few weeks, failed-run reasons. The failed-run lines 109 and 116 are wrong (the reason is in the expanded row); weekday repeat is already documented. An "every few weeks" control does not exist at 1.4.12: the form has no interval field and the trigger parser rejects a week cron field, so nothing is added for it.
  - Required; recommendation: Optional: the 1.3.0 note says "every-N-weeks"; PRs #9359, #9495 or #9564 would settle where it went. Optional text for the card badges (`Every N minutes`, `Once on` a date, a zone suffix) and for the missing **Custom** in line 12.

### Owner decisions

- `chat:F2` — Onboarding tour Close vs Skip, counter, Reset tour progress. Line 74 and the account menu on line 40 lack the new buttons and outcomes.
  - Required; recommendation: Decision requested: mark the onboarding tour as a preview feature on the page? The 1.3.4 and 1.4.0 release notes mark it `[Preview]`; the page does not. Recommendation: add a preview note, as `7.projects.md` does for Projects.
- `chat:F15` — Org-unit direct save, direct publish and direct unpublish. Line 197 and the agents page line 330 say approval is always needed.
  - Required; recommendation: Decision requested: the same "requires approval" sentence also appears in `3.catalog/2.agents.md` lines 78-81, `3.toolsets.md` line 78, `4.skills.md` line 49, `5.prompts.md` line 46 and `7.projects.md` line 136. Recommendation: treat organization units (a preview, off by default) as a deployment detail and add the exception on the sharing page only, as the items do.
- `chat:F17` — Projects: instruction limit, file-count limit, Show more, lost-access message, pin notice. `7.projects.md` lacks these limits and states.
  - Required; recommendation: Decision requested: mark Projects as a preview feature in the note at lines 13-15 of `7.projects.md`? The 1.3.0 and 1.4.0 release notes mark it `[Preview]`; the note says only that administrators can disable it. Recommendation: add the preview label. Also not inspected: `project-details.png` and `projects.png`; compare them with the 1.4.12 UI.
- `qb:F10` — Tool discovery and the Searching tools step. JSON-only author setting off by default; no page mentions tool discovery or the step.
  - Optional; recommendation: Decision requested: add a short list of response step names to the Stages section, or leave them out. Recommendation: defer; only authors who edit the JSON enable it.
  - Follow-up: Owner decision whether the guide lists step names such as **Searching tools** and **Reading Skill**.
- `platform:P5` — Quick Apps agent capabilities GA, save panel with folder, version and publish. The save panel is already described (`2.agents.md` line 328). The capabilities are author-level JSON settings; the user-visible parts are accounted for in qb:F2, F7, F10 and F11.
  - Optional; recommendation: Decision requested: see qb:F10. Recommendation: defer.
  - Follow-up: Owner decision whether the guide should list the generally available capabilities (see qb:F10).

### Optional improvements

- `chat:F1` — Settings Package tab, Save/Cancel footer, package header and banners. The guide describes only Preferences and Extensions with no Save step.
  - Required; recommendation: Compare `img/settings-preferences.png` with the final dialog: the existing image is cropped above any footer, so a missing **Save**/**Cancel** row cannot be claimed as a mismatch. Retake it only if the footer is part of the crop the writer wants. The new **Package** screenshot is already an item.
- `chat:F7` — Slash menu searches the whole skill catalog. Lines 118 and 122 say both entries open the same My Collection list.
  - Required; recommendation: Compare `img/skill-in-conversation.png` (alt: "The skill menu opened by typing a slash, with My Collection and Browse") with a slash menu that lists a non-favorite skill. Retake only if the final menu differs from the image.
- `chat:F10` — Connect tab lists Chat Completions, Responses, Anthropic Messages and custom routes. Lines 89 (models) and 60 (agents) name only the chat completions endpoint.
  - Required; recommendation: Compare `3.catalog/img/catalog-model-connect-tab.png` and `catalog-connect-tab.png` (single-endpoint state): both stay valid for deployments with only Chat Completions. Add a screenshot of the endpoint selector only if the owners want one.
- `chat:F11` — Scheduled task time-zone picker. Line 80 says the browser's time zone is used and cannot be changed.
  - Required; recommendation: Compare `img/scheduled-task-custom-repeat.png` and `scheduled-tasks-editor.png` with the 1.4.12 form (they show the zone summary on the Time field) and add a time-zone picker screenshot if wanted. Not inspected by research.
- `chat:F20` — Agent no longer available message after sending. Line 52 already says you must select a new agent; the new message is an error banner after sending.
  - Optional; recommendation: Include. Add one clause to `1.conversations.md` line 52 (section "Select an agent"): sending to an agent that was unpublished or deleted shows "This agent is no longer available. It may have been unpublished or deleted." Low cost, verified at 1.4.12.
  - Follow-up: Owner decision whether to quote the message.
- `chat:F21` — Preferences rows are conditional (older than the window). Default agent for new chats needs a pinned default agent (since 1.1.0, before the page's 2026-10-29 date); Theme, Language and Keyboard shortcuts also depend on deployment; line 20 lists three settings unconditionally.
  - Optional; recommendation: Defer or include a short note on `6.usage-and-settings.md` line 20 that some rows depend on your deployment. Older than the page date, so not a new release finding.
  - Follow-up: Owner decision whether to document the conditions.
- `chat:F22` — Add menu Tools item (older than the window). For agents that define input tools the + menu has **Tools** (since 1.1.0); `composer-plus-menu.png` and lines 67-79 omit it.
  - Optional; recommendation: Defer unless the owners want it: it applies only to agents whose schema declares tools.
  - Follow-up: Owner decision whether to document Tools; needs an agent with input tools to capture.
- `chat:F23` — Prompt name rules message. Prompt names may use non-Latin characters; the page states no rule, so nothing is wrong.
  - Optional; recommendation: Defer. The Name row on `5.prompts.md` line 76 states no rule; adding one is an improvement, not a correction.
  - Follow-up: Owner decision whether to list the forbidden characters.
- `chat:F24` — Versions history in Save and Publish panels. Application and toolset Save and Publish panels list other versions with status; `2.agents.md` line 328, `3.toolsets.md` line 188 and the sharing lines 135-141 do not mention the list.
  - Optional; recommendation: Include one sentence on the Save panel in `2.agents.md` line 328 ("Versions history" with **In review** and **Published**); defer the screenshot.
  - Follow-up: Owner decision whether to add a sentence and a screenshot.
- `qf:F8` — Knowledge base picker window. Behavior predates the window; lines 240-244 say only "The File Manager opens. Select the files..."; the window has a title, tabs, search, an **Add** menu and **Show hidden files**.
  - Optional; recommendation: Include: rewrite lines 240-244 to name the window ("Add knowledge base file"), its tabs **All**, **My files**, **Shared**, **Organization** (it opens on **My files**), the search box, the **Add** menu (**Upload files**, **New folder**) and **Show hidden files**, and add one screenshot. Attached files are pre-checked, a checked folder is added as the folder, and hidden files cannot be attached.
  - Follow-up: Owner decision whether to rewrite lines 240-244 and add a screenshot of the window.
- `qf:F14` — Overview rows Deprecation date and End of service. The Specification table lists neither (nor Context window, Max output tokens or Input modalities in the same table).
  - Optional; recommendation: Include once, for all catalog pages that show the Specification table; verify the row set in the Catalog UI first.
  - Follow-up: Owner decision whether to extend the Specification table.
- `qf:F15` — Default model picker lists only models that support tools. Unchanged since before 0.1.4; the page does not say only tool-capable models are listed ("Selected model does not support tools").
  - Optional; recommendation: Include one sentence; check line 274 against the picker when capturing.
  - Follow-up: Owner decision whether to add one sentence at line 273 or 275. Also confirm whether the model picker uses the new topic filter and **Folders** (line 274 says to filter with **My** or **Topics**).
- `qf:F16` — Skill details window and missing screenshots. A skill's details window has **Details** and **Overview**, no **About**; the page has no picker, details or organization-credentials screenshot.
  - Optional; recommendation: Defer, or add the add-on picker, a toolset details window with the organization banner, and the **Attachment types** suggestions.
  - Follow-up: Owner decision whether to add the screenshots.
- `qb:F7` — A message honors only 5 skills by default. `1.conversations.md` says you can add several skills; the limit is a deployment value (default 5) and the ignored-skills message is not mentioned. Predates the page's 2026-10-29 date.
  - Optional; recommendation: Include a note that a deployment limits the skills per message, without a number, in "Use a skill in a message" (`1.conversations.md` near line 128).
  - Follow-up: Owner decision on naming the default of 5.
- `qb:F13` — Error steps show more detail. Failed steps show an error reference, the upstream message and clearer errors for rate limits and context overflow; the Stages section describes status and counts, not error text.
  - Optional; recommendation: Defer; no change unless the owners want a list of agent errors.
  - Follow-up: Owner decision whether to list agent error messages.
- `text:T7` — Limits tab "tokens used". Line 77 stays accurate but omits the used/total value with a progress bar for capped rows and "Follows cost limit" for unlimited rows.
  - Optional; recommendation: Defer with chat:F27; include one sentence if the screenshot is retaken.
  - Follow-up: Compare `catalog-model-limits-tab.png` first (see chat:F27).

## Coverage and readiness

```json
{
  "research_cutoff": "2026-12-15",
  "coverage": "complete",
  "readiness": "needs-research",
  "gaps": [],
  "sources": {
    "component-diffs": [
      "epam/ai-dial-chat 1.0.18..1.4.12, 1.2.17..1.4.12 and 1.3.7..1.4.12 by ui_changes.py (strings, files, specs, routes, feature flags, packages) plus the code at tag 1.4.12",
      "epam/ai-dial-quickapps-frontend 0.1.4..0.5.1, 0.3.0..0.5.1 and 0.4.0..0.5.1 by ui_changes.py plus tag file trees at 0.5.1",
      "epam/ai-dial-quickapps-backend 0.11.1..0.15.1, 0.13.2..0.15.1 and 0.14.2..0.15.1 by ui_changes.py plus the code at 0.15.1",
      "epam/ai-dial-react-file-manager 0.5.6 (the version ai-dial-chat 1.4.12 pins), read from its public tag"
    ],
    "component-release-notes": [
      "ai-dial-chat release notes 1.1.0 to 1.4.12, read from the github.com release pages (73 stable releases)",
      "ai-dial-quickapps-frontend release notes 0.2.0 to 0.5.1 (7 releases)",
      "ai-dial-quickapps-backend release notes 0.12.0 to 0.15.1 (11 releases)"
    ],
    "platform-release-notes": [
      "docs/releases/1.50/1.50-release-notes.md at development 936b349",
      "docs/releases/1.50/upgrade-to-1.50.md at development 936b349 (DIAL Chat 1.3.1, quickapps-backend 0.14.0, quickapps-frontend 0.4.0 pins)"
    ]
  },
  "expected_ids": [
    "chat:F1",
    "chat:F2",
    "chat:F3",
    "chat:F4",
    "chat:F5",
    "chat:F6",
    "chat:F7",
    "chat:F8",
    "chat:F9",
    "chat:F10",
    "chat:F11",
    "chat:F12",
    "chat:F13",
    "chat:F14",
    "chat:F15",
    "chat:F16",
    "chat:F17",
    "chat:F18",
    "chat:F19",
    "chat:F20",
    "chat:F21",
    "chat:F22",
    "chat:F23",
    "chat:F24",
    "chat:F25",
    "chat:F26",
    "chat:F27",
    "chat:N1",
    "chat:N2",
    "chat:N3",
    "chat:NS1",
    "chat:NS2",
    "chat:NS3",
    "qf:F1",
    "qf:F2",
    "qf:F3",
    "qf:F4",
    "qf:F5",
    "qf:F6",
    "qf:F7",
    "qf:F8",
    "qf:F9",
    "qf:F10",
    "qf:F11",
    "qf:F12",
    "qf:F13",
    "qf:F14",
    "qf:F15",
    "qf:F16",
    "qf:F17",
    "qb:F1",
    "qb:F2",
    "qb:F3",
    "qb:F4",
    "qb:F5",
    "qb:F6",
    "qb:F7",
    "qb:F8",
    "qb:F9",
    "qb:F10",
    "qb:F11",
    "qb:F12",
    "qb:F13",
    "qb:F14",
    "platform:P1",
    "platform:P2",
    "platform:P3",
    "platform:P4",
    "platform:P5",
    "platform:P6",
    "platform:P7",
    "platform:P8",
    "platform:P9",
    "platform:P10",
    "platform:P11",
    "platform:P12",
    "platform:P13",
    "platform:P14",
    "platform:P15",
    "platform:P16",
    "platform:P17",
    "platform:P18",
    "text:T1",
    "text:T2",
    "text:T3",
    "text:T4",
    "text:T5",
    "text:T6",
    "text:T7",
    "text:T8",
    "text:T9"
  ],
  "entries": [
    {
      "id": "chat:F1",
      "summary": "Settings Package tab, Save/Cancel footer, package header and banners",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "The guide describes only Preferences and Extensions with no Save step.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/useSettingsTabConfig.tsx#L45-L70",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        56,
        57,
        58,
        59
      ]
    },
    {
      "id": "chat:F2",
      "summary": "Onboarding tour Close vs Skip, counter, Reset tour progress",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 74 and the account menu on line 40 lack the new buttons and outcomes.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/onboarding-tour/src/components/OnboardingTour/OnboardingTour.tsx#L290-L330",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        1,
        2
      ]
    },
    {
      "id": "chat:F3",
      "summary": "Sidebar (draft) mark for conversations with an unsent draft",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 61 does not mention the sidebar mark.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/conversation-panel/src/components/ConversationRow/ConversationRow.tsx#L274-L291",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.10"
      ],
      "required": true,
      "items": [
        4
      ]
    },
    {
      "id": "chat:F4",
      "summary": "Sort is an icon-only button on Catalog, Scheduled tasks, Projects and File Manager",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 51, 58 and 42 of three pages, and three screenshots, show the labelled dropdown.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/components/SortMenuButton/SortMenuButton.tsx#L56-L80",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        8,
        9,
        18,
        19,
        46,
        47
      ]
    },
    {
      "id": "chat:F5",
      "summary": "Catalog filter redesign: topic filter, Folders, My removed",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 47, 54, 56, 198 of two pages and `catalog-filter-dropdown.png` describe the removed **My** filter.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Toolbar/Rows/TitleRow.tsx#L195-L203",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        13,
        14,
        15,
        16,
        17,
        23
      ]
    },
    {
      "id": "chat:F6",
      "summary": "Stages no longer group repeated runs with a count and Attempt",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 214 describes the removed grouping.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/conversation-stages/src/components/StageList/StageList.tsx#L118-L124",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        7
      ]
    },
    {
      "id": "chat:F7",
      "summary": "Slash menu searches the whole skill catalog",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 118 and 122 say both entries open the same My Collection list.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/skills/src/hooks/useSkillSelectorOverlay/useSkillSelectorOverlay.tsx#L541-L544",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        5,
        6
      ]
    },
    {
      "id": "chat:F8",
      "summary": "Toolset sign-in dialog redesign",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 124-132, the alt text and `toolset-sign-in-chat.png` describe the removed dialog.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L196-L238",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        39,
        40,
        41,
        42,
        43,
        44
      ]
    },
    {
      "id": "chat:F9",
      "summary": "Toolset Repair action",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "The OAuth section never mentions Repair.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Details/Header/hooks/useManageActions.tsx#L139-L150",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        38
      ]
    },
    {
      "id": "chat:F10",
      "summary": "Connect tab lists Chat Completions, Responses, Anthropic Messages and custom routes",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 89 (models) and 60 (agents) name only the chat completions endpoint.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/deployment-endpoint-url.ts#L168-L222",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        20,
        21
      ]
    },
    {
      "id": "chat:F11",
      "summary": "Scheduled task time-zone picker",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 80 says the browser's time zone is used and cannot be changed.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/scheduled-tasks/useScheduledTaskTimezone.ts#L18-L80",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        10
      ]
    },
    {
      "id": "chat:F12",
      "summary": "Creating a Quick App skips the Save panel",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 139 says the Save panel opens on create.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/application-editor/useApplicationSavePanel.ts#L128-L132",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        22
      ]
    },
    {
      "id": "chat:F13",
      "summary": "Publishing an agent publishes its first-level private dependencies",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 139 and 177 of the sharing page say only the agent is published.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/publish/application-publish-preparation.service.ts#L60-L66",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        52,
        53
      ]
    },
    {
      "id": "chat:F14",
      "summary": "No folder creation under Organization in Save and Publish panels",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 130 says you can create a folder.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/publish/useOrgUnitFolderGuards.ts#L31-L33",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        51
      ]
    },
    {
      "id": "chat:F15",
      "summary": "Org-unit direct save, direct publish and direct unpublish",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 197 and the agents page line 330 say approval is always needed.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/org-units/unpublish-direct.ts#L30-L44",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        37,
        55
      ]
    },
    {
      "id": "chat:F16",
      "summary": "File Manager Copy to / Move to side panel and download queue wording",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 69 and 70 describe a folder browser and \"Preparing download…\".",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/file-manager/DialFileManagerShell/DialFileManagerShell.tsx#L470-L492",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        48,
        49,
        50
      ]
    },
    {
      "id": "chat:F17",
      "summary": "Projects: instruction limit, file-count limit, Show more, lost-access message, pin notice",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "`7.projects.md` lacks these limits and states.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/utils/project-instructions.ts#L2",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        60,
        61,
        62,
        63
      ]
    },
    {
      "id": "chat:F18",
      "summary": "External images in Markdown are blocked",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 59 says nothing about images.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/context/MarkdownImagePolicyHost.tsx#L24-L36",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.11"
      ],
      "required": true,
      "items": [
        3
      ]
    },
    {
      "id": "chat:F19",
      "summary": "Toolset version rule",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 146 gives a shorter rule than the shipped one.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/utils/resource-version.ts#L16",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": true,
      "items": [
        45
      ]
    },
    {
      "id": "chat:F20",
      "summary": "Agent no longer available message after sending",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Line 52 already says you must select a new agent; the new message is an error banner after sending.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/conversation/useConversationStream/stream-errors.ts#L44-L52",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.3"
      ],
      "required": false,
      "follow_up": "Owner decision whether to quote the message."
    },
    {
      "id": "chat:F21",
      "summary": "Preferences rows are conditional (older than the window)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Default agent for new chats needs a pinned default agent (since 1.1.0, before the page's 2026-10-29 date); Theme, Language and Keyboard shortcuts also depend on deployment; line 20 lists three settings unconditionally.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/Settings/PreferencesFields/PreferencesFields.tsx#L76-L103",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.1.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to document the conditions."
    },
    {
      "id": "chat:F22",
      "summary": "Add menu Tools item (older than the window)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "For agents that define input tools the + menu has **Tools** (since 1.1.0); `composer-plus-menu.png` and lines 67-79 omit it.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/conversation-input/src/components/AddAttachmentButton/AddAttachmentButton.tsx#L1",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.1.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to document Tools; needs an agent with input tools to capture."
    },
    {
      "id": "chat:F23",
      "summary": "Prompt name rules message",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Prompt names may use non-Latin characters; the page states no rule, so nothing is wrong.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/PromptEditor/PromptEditor.tsx#L134-L146",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to list the forbidden characters."
    },
    {
      "id": "chat:F24",
      "summary": "Versions history in Save and Publish panels",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Application and toolset Save and Publish panels list other versions with status; `2.agents.md` line 328, `3.toolsets.md` line 188 and the sharing lines 135-141 do not mention the list.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/ResourceSavePanelContainer/ResourceSavePanelContainer.tsx#L351-L361",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to add a sentence and a screenshot."
    },
    {
      "id": "chat:F25",
      "summary": "Deployments with no sign-in (anonymous mode)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Operator setting only; no page covers sign-in and what a user sees was not traced.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.10",
        "https://github.com/epam/ai-dial-chat/pull/10282"
      ],
      "required": false,
      "follow_up": "Trace the anonymous-mode UI (no user menu, no Settings, sharing) before any page work."
    },
    {
      "id": "chat:F26",
      "summary": "UI kit bump restyles every screenshot",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Whole-UI drift (UI kit 0.17.x, Tailwind v4, flat file-type icons) is noted once in the Summary; only screenshots with a demonstrated mismatch are retaken.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/releases/tag/1.3.0",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.4.0"
      ],
      "required": false
    },
    {
      "id": "chat:F27",
      "summary": "Model Limits tab footer note",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "The Limits tab ends with \"Model-specific limits only...\"; the existing screenshot shows no footer note but may be cropped.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/catalog/src/components/Details/TabsContent/Limits/Limits.tsx#L56-L67",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.3.0"
      ],
      "required": false,
      "follow_up": "Compare `3.catalog/img/catalog-model-limits-tab.png` with the current tab."
    },
    {
      "id": "chat:N1",
      "summary": "Usage page budgets and spending limits",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "`6.usage-and-settings.md` lines 85-95 match the code.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/SettingsPage/UsageTab/UsageTab.tsx#L73-L143",
        "https://github.com/epam/ai-dial-chat/releases/tag/1.3.5"
      ],
      "required": false
    },
    {
      "id": "chat:N2",
      "summary": "Seasonal celebrations switch",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "Lines 20 and 36-38 match the code.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/celebration/useCelebrationPreference.ts#L11-L53"
      ],
      "required": false
    },
    {
      "id": "chat:N3",
      "summary": "Skills and prompts: Created by, replace-or-duplicate text",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "`4.skills.md` lines 35 and 95 and `5.prompts.md` line 32 already say \"Created by\" and \"Replace or duplicate it?\".",
      "evidence": [
        "strings in research/ai-dial-chat/strings_1029.txt"
      ],
      "required": false
    },
    {
      "id": "chat:NS1",
      "summary": "Toolset sign-in: Initialization issues step and re-prompt at 1.4.12",
      "sources": [
        "component-diffs",
        "component-release-notes",
        "platform-release-notes"
      ],
      "disposition": "unverified",
      "reason": "Line 131 says a skipped toolset leaves an **Initialization issues** step \"with a warning\" and that DIAL Chat asks you to sign in again with every message. The backend research found the step is marked failed, not a warning, at 0.15.1, and neither researcher re-traced the re-prompt at 1.4.12.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/components/SigninInterruptDialog/SigninInterruptDialog.tsx#L76-L82",
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/mcp_tooling/_mcp_tool_initializer.py#L238-L249"
      ],
      "required": true,
      "follow_up": "With `LIVE_CHAT_INTERACTION_ENABLED` on, skip a toolset in a test conversation, then read the **Initialization issues** step status in the response and send a second message to see whether the dialog opens again."
    },
    {
      "id": "chat:NS2",
      "summary": "Direct unpublish for projects in organization units",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "unverified",
      "reason": "Projects unpublish strings still say \"submitted for admin approval\"; direct unpublish was found only for catalog items.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/org-units/unpublish-direct.ts#L30-L44"
      ],
      "required": false,
      "follow_up": "Read the project unpublish container at 1.4.12."
    },
    {
      "id": "chat:NS3",
      "summary": "Chat screenshots not inspected by the research",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "unverified",
      "reason": "`projects.png`, `project-details.png`, `catalog-model-connect-tab.png`, `catalog-connect-tab.png`, `scheduled-task-custom-repeat.png` and `scheduled-tasks-editor.png` were not compared with 1.4.12.",
      "evidence": [
        "research/ai-dial-chat/findings.md, Not settled"
      ],
      "required": false,
      "follow_up": "Compare each image with the 1.4.12 UI; retake only on a demonstrated mismatch."
    },
    {
      "id": "qf:F1",
      "summary": "Add toolsets lists MCP agents; Connect via decides the row",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 211-217 and 234 say nothing of this.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Toolsets/AddToolsetsModal/AddToolsetsModal.tsx#L53-L75",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0"
      ],
      "required": true,
      "items": [
        27,
        32
      ]
    },
    {
      "id": "qf:F2",
      "summary": "Removed or unshared add-on shows a red line in its row",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 201 attributes the text to the row.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/get-entity-status.ts#L107-L114",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.2"
      ],
      "required": true,
      "items": [
        24
      ]
    },
    {
      "id": "qf:F3",
      "summary": "Logged-out toolset marking and organization-credentials banner",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 219 quotes the hover text as the row text; no mention of organization credentials.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/utils/get-entity-status.ts#L76-L81",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.1"
      ],
      "required": true,
      "items": [
        28,
        30
      ]
    },
    {
      "id": "qf:F4",
      "summary": "Toolset details window tabs and header sign-in",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 222 lists Authentication as a tab.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/AddOnDetailsPopup/AddOnDetailsPopup.tsx#L221-L248",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0"
      ],
      "required": true,
      "items": [
        29
      ]
    },
    {
      "id": "qf:F5",
      "summary": "Attachment type groups and default maximum of 10",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 281 and 294 mention neither.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/constants/attachment-types.ts#L17-L33",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0"
      ],
      "required": true,
      "items": [
        34,
        36
      ]
    },
    {
      "id": "qf:F6",
      "summary": "Code Interpreter shown only when the deployment enables it",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Line 282 has no condition.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Orchestrator/ModelConfigurationSection/ModelConfigurationSection.tsx#L98-L103",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.2"
      ],
      "required": true,
      "items": [
        35
      ]
    },
    {
      "id": "qf:F7",
      "summary": "Pickers confirm with Add, not Confirm",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "Lines 209, 217, 232 and 242 say \"3. Confirm.\"",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-picker-shared-props.ts#L29-L47",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0"
      ],
      "required": true,
      "items": [
        25,
        26,
        31,
        33
      ]
    },
    {
      "id": "qf:F8",
      "summary": "Knowledge base picker window",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Behavior predates the window; lines 240-244 say only \"The File Manager opens. Select the files...\"; the window has a title, tabs, search, an **Add** menu and **Show hidden files**.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/common/FileManagerModal/FileManagerModal.tsx#L429-L458",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to rewrite lines 240-244 and add a screenshot of the window."
    },
    {
      "id": "qf:F9",
      "summary": "Edit JSON window",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The guide already matches (see the finding); images read where noted show no mismatch.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F9",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.4.0"
      ],
      "required": false
    },
    {
      "id": "qf:F10",
      "summary": "Settings column and Advanced settings window",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The guide already matches (see the finding); images read where noted show no mismatch.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F10",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.4.0"
      ],
      "required": false
    },
    {
      "id": "qf:F11",
      "summary": "Conversation starters window",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The guide already matches (see the finding); images read where noted show no mismatch.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F11",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.4.0"
      ],
      "required": false
    },
    {
      "id": "qf:F12",
      "summary": "Toolsets defined only in JSON, Tools tab search",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The guide already matches (see the finding); images read where noted show no mismatch.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F12",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.4.0"
      ],
      "required": false
    },
    {
      "id": "qf:F13",
      "summary": "Built-in file tools switch removed",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The guide already matches (see the finding); images read where noted show no mismatch.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F13",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.4.0"
      ],
      "required": false
    },
    {
      "id": "qf:F14",
      "summary": "Overview rows Deprecation date and End of service",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "The Specification table lists neither (nor Context window, Max output tokens or Input modalities in the same table).",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/hooks/use-catalog-details-labels.ts#L165-L166",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.5.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to extend the Specification table."
    },
    {
      "id": "qf:F15",
      "summary": "Default model picker lists only models that support tools",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Unchanged since before 0.1.4; the page does not say only tool-capable models are listed (\"Selected model does not support tools\").",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Orchestrator/ModelCatalogModal/ModelCatalogModal.tsx#L50-L61"
      ],
      "required": false,
      "follow_up": "Owner decision whether to add one sentence at line 273 or 275. Also confirm whether the model picker uses the new topic filter and **Folders** (line 274 says to filter with **My** or **Topics**)."
    },
    {
      "id": "qf:F16",
      "summary": "Skill details window and missing screenshots",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "A skill's details window has **Details** and **Overview**, no **About**; the page has no picker, details or organization-credentials screenshot.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/components/Skills/SkillDetailsPopup/SkillDetailsPopup.tsx#L25-L77",
        "https://github.com/epam/ai-dial-quickapps-frontend/releases/tag/0.3.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to add the screenshots."
    },
    {
      "id": "qf:F17",
      "summary": "Other pages that mention Quick Apps",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "No mismatch on the toolsets, skills, models, index, projects, files and prompts pages.",
      "evidence": [
        "research/ai-dial-quickapps-frontend/findings.md F17"
      ],
      "required": false
    },
    {
      "id": "qb:F1",
      "summary": "Quick Apps work in project chats (preview)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "`7.projects.md` line 61 and \"View outputs\" are generic and accurate; the detail needs preview setup the notes call unconfirmed.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/project/project_module.py#L14-L28",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.15.0"
      ],
      "required": false
    },
    {
      "id": "qb:F2",
      "summary": "File tools are on by default",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "`2.agents.md` lines 306-309 already describe the default and `read_only`.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/config/application.py#L238-L242",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.14.0"
      ],
      "required": false
    },
    {
      "id": "qb:F3",
      "summary": "Time awareness follows the user's time zone",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "Line 295 matches; the screenshot shows the toggle on.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/timestamp_tooling/timestamp_module.py#L44-L46",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.14.0"
      ],
      "required": false
    },
    {
      "id": "qb:F4",
      "summary": "A called Quick App's stages nest under Calling X",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "`1.conversations.md` line 212 already says so.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/dial_deployment_tooling/base_deployment_tool.py#L159",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.13.0"
      ],
      "required": false
    },
    {
      "id": "qb:F5",
      "summary": "Temperature dropped for models that do not support it",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Line 293 (\"available only for models that allow it\") is consistent.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/common/deployment_parameter_support.py",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.14.2"
      ],
      "required": false
    },
    {
      "id": "qb:F6",
      "summary": "Initialization issues level filter",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Default `warning` shows everything; no guide text depends on a hidden issue.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/core/application/_initialization_error_handler.py#L122-L126",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.15.0"
      ],
      "required": false
    },
    {
      "id": "qb:F7",
      "summary": "A message honors only 5 skills by default",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "`1.conversations.md` says you can add several skills; the limit is a deployment value (default 5) and the ignored-skills message is not mentioned. Predates the page's 2026-10-29 date.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/skills/invocation/_settings.py#L10-L38",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.13.0"
      ],
      "required": false,
      "follow_up": "Owner decision on naming the default of 5."
    },
    {
      "id": "qb:F8",
      "summary": "A Quick App rejects a typed system prompt",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "The system prompt field can show for a Quick App, but sending text there fails with HTTP 400; the guide says conversation settings vary by agent.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/core/application/_messages_validator.py#L127-L141",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.12.1"
      ],
      "required": false,
      "follow_up": "Confirm in a running Chat whether the field shows for a Quick App and what the user sees."
    },
    {
      "id": "qb:F9",
      "summary": "Declining a toolset sign-in leaves a failed Initialization issues step",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "unverified",
      "reason": "The backend marks the step failed; the guide says \"with a warning\". Same question as chat:NS1.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/mcp_tooling/_mcp_tool_initializer.py#L238-L249"
      ],
      "required": false,
      "follow_up": "Settled by chat:NS1: decline a sign-in in a running Chat and look at the step."
    },
    {
      "id": "qb:F10",
      "summary": "Tool discovery and the Searching tools step",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "JSON-only author setting off by default; no page mentions tool discovery or the step.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/tool_discovery/_tool_configs.py#L50",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.14.1"
      ],
      "required": false,
      "follow_up": "Owner decision whether the guide lists step names such as **Searching tools** and **Reading Skill**."
    },
    {
      "id": "qb:F11",
      "summary": "Add attachment tool on by default",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The frontend research settled the open question: the editor toggle always writes `representation_tooling` explicitly (`{\"add_attachment\": true}` or `null`), so the default change affects only apps whose JSON omits the key; lines 297 and 300 stay correct.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-frontend/blob/0.5.1/src/form/build-quick-app-config.ts#L156-L161",
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/config/application.py#L264-L272"
      ],
      "required": false
    },
    {
      "id": "qb:F12",
      "summary": "Interactive forms from a called deployment",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "unverified",
      "reason": "Off by default and set per tool in JSON; no page describes a form in a response, and what Chat draws was not established.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/dial_deployment_tooling/base_deployment_tool.py#L178",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.15.0"
      ],
      "required": false,
      "follow_up": "Read how ai-dial-chat renders a form schema in a response."
    },
    {
      "id": "qb:F13",
      "summary": "Error steps show more detail",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Failed steps show an error reference, the upstream message and clearer errors for rate limits and context overflow; the Stages section describes status and counts, not error text.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/core/application/_exception_message_resolver.py#L103-L123",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.15.0"
      ],
      "required": false,
      "follow_up": "Owner decision whether to list agent error messages."
    },
    {
      "id": "qb:F14",
      "summary": "dial_rag no longer sees earlier calls",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Only an image alt names the document search step; no text describes the history behavior.",
      "evidence": [
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/config/predefined/tool/dial_rag.json#L10-L15",
        "https://github.com/epam/ai-dial-quickapps-backend/releases/tag/0.13.1"
      ],
      "required": false
    },
    {
      "id": "platform:P1",
      "summary": "File Preview from a File Manager row",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`4.files.md` line 71 already says clicking a row opens a preview and lists the formats; the unsupported-file message text is not quoted (optional).",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/files/useDialFilePreview.ts#L13-L56",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P2",
      "summary": "Scheduled tasks: weekdays, every few weeks, failed-run reasons",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "update",
      "reason": "The failed-run lines 109 and 116 are wrong (the reason is in the expanded row); weekday repeat is already documented. An \"every few weeks\" control does not exist at 1.4.12: the form has no interval field and the trigger parser rejects a week cron field, so nothing is added for it.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/scheduled-tasks/src/components/ScheduledTaskRunHistoryList/ScheduledTaskRunHistoryList.tsx#L266-L305",
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/scheduled-task/scheduled-task-trigger.ts#L240-L249",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": true,
      "items": [
        11,
        12
      ]
    },
    {
      "id": "platform:P3",
      "summary": "Custom viewers",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`0.index.md` line 61 already says some applications display their own interface in the chat area.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/utils/custom-viewer.ts#L33-L57",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P4",
      "summary": "Controlled creation (CATALOG_CREATION_ROLES)",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`3.catalog/0.index.md` line 73 already says Create is hidden if you cannot create any of the available items.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/useCatalogEditNavigation/useCatalogEditNavigation.ts#L168-L199",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P5",
      "summary": "Quick Apps agent capabilities GA, save panel with folder, version and publish",
      "sources": [
        "component-diffs",
        "component-release-notes",
        "platform-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "The save panel is already described (`2.agents.md` line 328). The capabilities are author-level JSON settings; the user-visible parts are accounted for in qb:F2, F7, F10 and F11.",
      "evidence": [
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349",
        "https://github.com/epam/ai-dial-quickapps-backend/blob/0.15.1/src/quickapp/tool_discovery/_tool_configs.py#L50"
      ],
      "required": false,
      "follow_up": "Owner decision whether the guide should list the generally available capabilities (see qb:F10)."
    },
    {
      "id": "platform:P6",
      "summary": "Projects (preview)",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`7.projects.md` exists; the new limits are items under chat:F17.",
      "evidence": [
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349",
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/components/ProjectCreateForm/ProjectCreateForm.tsx#L131-L143"
      ],
      "required": false
    },
    {
      "id": "platform:P7",
      "summary": "Organization units (preview)",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "update",
      "reason": "The org-unit direct save and unpublish exceptions are items; the note on `5.sharing-and-publishing.md` line 113 already matches.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/org-units/unpublish-direct.ts#L30-L44",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": true,
      "items": [
        37,
        55
      ]
    },
    {
      "id": "platform:P8",
      "summary": "Budgets and spending policies (preview), packages for coding-agent users",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "update",
      "reason": "The Settings **Package** tab is new; the Usage page budgets (lines 85-95) already match.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/SettingsPage/PackageTab/PackageTab.tsx#L44-L131",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": true,
      "items": [
        56,
        58
      ]
    },
    {
      "id": "platform:P9",
      "summary": "Seasonal celebrations default (UI_EVENT_ENABLED_BY_DEFAULT)",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "Lines 20 and 36-38 match (operator default until the user picks); see chat:N2.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/hooks/celebration/useCelebrationPreference.ts#L11-L53",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P10",
      "summary": "ENABLED_UI_FEATURES: hide-conversation-import, hide-usage-page, hide-user-menu-identity, hide-starter-icon",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`1.conversations.md` line 403, `6.usage-and-settings.md` line 100 and `0.index.md` line 37 already say deployments can hide these; the other two are operator-level.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/app-config/known-ui-features.constants.ts#L62",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P11",
      "summary": "Unpublish restricted to administrator, folder approver or publisher",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "update",
      "reason": "Line 195 names the publisher and administrators and omits approvers.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/publish/publish.controller.ts#L335-L352",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": true,
      "items": [
        54
      ]
    },
    {
      "id": "platform:P12",
      "summary": "Scheduled tasks Limited access banner",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`2.scheduled-tasks.md` lines 29-33 document the banner.",
      "evidence": [
        "docs_v2/8.chat-user-guide/2.scheduled-tasks.md#L29",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P13",
      "summary": "Conversation attachments published with the conversation",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "already-covered",
      "reason": "`5.sharing-and-publishing.md` line 175 already says so; the file-count cap (1000) is operator-set and its user-facing error text is not settled.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/conversations/conversation-publish-attachments.service.ts#L29",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P14",
      "summary": "Completion preparation timeout (503)",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "no-guide-impact",
      "reason": "Operator setting; the client shows the generic \"Couldn't finish this response\" banner and the guide has no error-message section.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat-api/src/conversations/streaming/conversation-streaming.service.ts#L88",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P15",
      "summary": "Usage token rows need DIAL Core 0.49",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "no-guide-impact",
      "reason": "Deployment requirement; the guide describes the popover without version dependencies.",
      "evidence": [
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P16",
      "summary": "ADDITIONAL_CONTENT_LOCALES",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "no-guide-impact",
      "reason": "Feeds only the editors' **Locales** field; the metadata tables list no Locales row. Owners may add one.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/pages/ApplicationEditor/ApplicationFormEditor.tsx#L154-L160",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P17",
      "summary": "Role-gated features follow the configured roles claim",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "no-guide-impact",
      "reason": "Operator-level; the guide already says features depend on deployment settings and permissions.",
      "evidence": [
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "platform:P18",
      "summary": "Toasts move to the bottom-end corner",
      "sources": [
        "platform-release-notes",
        "component-diffs"
      ],
      "disposition": "no-guide-impact",
      "reason": "No page states where toasts appear.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-shared/src/components/NotificationStack/NotificationStack.tsx#L69-L81",
        "docs/releases/1.50/1.50-release-notes.md and upgrade-to-1.50.md at development 936b349"
      ],
      "required": false
    },
    {
      "id": "text:T1",
      "summary": "Strong hits on removed or changed strings: Attempt, Sign-in required, Decline, Decline all, Preparing download…",
      "sources": [
        "component-diffs",
        "component-release-notes",
        "platform-release-notes"
      ],
      "disposition": "update",
      "reason": "Each is a line an item replaces or removes.",
      "evidence": [
        "/exchange/work/text_hits.txt"
      ],
      "required": true,
      "items": [
        7,
        39,
        41,
        43,
        50
      ]
    },
    {
      "id": "text:T2",
      "summary": "Apply changes (1.conversations.md line 307)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "Still correct: `chatSettings.saveLabel` is \"Apply changes\"; the removed `buttons.apply` was the old catalog filter button.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/apps/chat/src/i18n/locales/en.json#L873",
        "libs/conversation-input ChatSettingsModal.tsx#L78 at 1.4.12"
      ],
      "required": false
    },
    {
      "id": "text:T3",
      "summary": "From, Clear and Apply in the filter text",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "update",
      "reason": "The line 54 and screenshot items replace the **From**, **My** and **Clear** wording; the other hits (`3.catalog/0.index.md` line 22, `3.toolsets.md` line 132, `2.agents.md` line 678, `5.prompts.md` line 20) are ordinary words.",
      "evidence": [
        "/exchange/work/text_hits.txt"
      ],
      "required": true,
      "items": [
        14,
        16
      ]
    },
    {
      "id": "text:T4",
      "summary": "Author in the Publish panel",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "The Publish panel field is still **Author** (`publish.authorLabel`); only the catalog details row became **Created by**. The field is hidden when the host passes no author handler or the save is a direct write into a unit (see Needs review under chat:F15).",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/publish-panel/src/components/PublishPanel/PublishPanel.tsx#L696-L707"
      ],
      "required": false
    },
    {
      "id": "text:T5",
      "summary": "Remove from My List",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "already-covered",
      "reason": "Still the label (`buttons.removeFromMyList`).",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/projects/src/components/ProjectView/ProjectView.tsx#L245-L250"
      ],
      "required": false
    },
    {
      "id": "text:T6",
      "summary": "Scheduled task label",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "`scheduledTasks.typeLabel` is unused at 1.4.12 and the three sentences are prose, not quotes of it.",
      "evidence": [
        "/exchange/work/text_hits.txt"
      ],
      "required": false
    },
    {
      "id": "text:T7",
      "summary": "Limits tab \"tokens used\"",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "decision-required",
      "reason": "Line 77 stays accurate but omits the used/total value with a progress bar for capped rows and \"Follows cost limit\" for unlimited rows.",
      "evidence": [
        "https://github.com/epam/ai-dial-chat/blob/1.4.12/libs/chat-hooks/src/catalog/map-deployment-limits-to-catalog.ts#L1-L60"
      ],
      "required": false,
      "follow_up": "Compare `catalog-model-limits-tab.png` first (see chat:F27)."
    },
    {
      "id": "text:T8",
      "summary": "Apply in the DIAL Loop JSON editor (`2.agents.md` lines 1034 and 1036)",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Describes the DIAL Loop editor (`loop-json-editor.png`), which none of the three researched repositories ships; the removed `buttons.apply` was the DIAL Chat catalog filter button.",
      "evidence": [
        "/exchange/work/text_hits.txt"
      ],
      "required": false
    },
    {
      "id": "text:T9",
      "summary": "Weak quickapps-frontend hits (details, \"External tools and services...\") on `2.agents.md`",
      "sources": [
        "component-diffs",
        "component-release-notes"
      ],
      "disposition": "no-guide-impact",
      "reason": "Prose, not quotes; the lines that need edits (217, 219, 222, 234) are covered by qf:F1, F3 and F4.",
      "evidence": [
        "/exchange/work/text_hits.txt"
      ],
      "required": false
    }
  ]
}
```
