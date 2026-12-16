# DIAL Chat User Guide update plan

This is the standalone entry point for the `docs-chat-guide-update-plan` plugin. It uses the same workflow as `/docs-chat-guide-update-plan:plan`; do not maintain a second copy of that workflow here.

When the task message asks to plan the guide update:

1. Read `.agent-plugins/plugins/docs-chat-guide-update-plan/skills/plan/SKILL.md` from the ai-dial checkout before taking any action.
2. Follow that file's principles, authorized scope, workflow, supporting skills, and final report. Execute its instructions in this session; do not invoke `/docs-chat-guide-update-plan:plan` again, which would start the task twice.
3. Treat `$ARGUMENTS` in the skill as the options and constraints in the task message: `since YYYY-MM-DD`, `dry run`, `review first`, and any explicit restrictions. Keep the same fixed research cutoff and exact tagged targets.
4. Load the supporting plugin skills named by the workflow. If a skill cannot be loaded, read its SKILL.md from `.agent-plugins/plugins/docs-chat-guide-update-plan/skills/<NAME>/`; do not invent missing instructions. If the plan file is unavailable, stop and report the missing entry point.

The task researches changes and produces a work order, not completed guide edits. Its planning PR adds only `.research/chat-user-guide-<DATE>.md`. Guide text, images, sidebar entries, and `last_verified` dates stay unchanged during planning.

Reconcile component diffs, component release notes, and the DIAL platform release notes/upgrade guide. Preserve original baseline dates, excluded intervals, required unfinished research, and owner decisions. Verify affected workflows and existing images before proposing actions. An empty list of component releases or a passing formatting check is not proof of complete coverage.

Writers complete approved changes and verification before advancing dates or marking the PR ready. The completion gate and the research cutoff rules live in the plugin's `pr` and `checks` skills. Follow repository constraints and stop on refused actions; no installs, builds, merges, or unrelated edits are authorized by this task.
