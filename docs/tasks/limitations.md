# Known limits

State of 2026-12-24.

- The overview, "My tasks", one task and adding a task are the only pages so far. Lists, board, projects, calendar and the others are being built.
- The own order in "My tasks" is changed by the menu or with Alt and the arrow keys, not by dragging.
- Comments, files, notices, reminders, approvals and rules exist as tables and services, and no page shows them yet. No page turns "needs an approval" on for a status.
- Rules act up to a minute after the change that starts them.
- Checklists, dependencies, time and recurrence are planned and do not exist, neither as a table nor as a service.
- Workflows, templates, own fields, categories and folders have services and no page yet.
- A copy takes no files, no comments and no hours, and moves days by one distance without asking which are working days. It takes up to 500 tasks; 500 took about 6 seconds in a cloud container.
- The activity of a project shows what is in the audit log, without what has moved to the archive.
- When a status or a workflow is replaced, no notice goes out and no rule runs for the moved tasks. Each has a line in its history.
- Own fields cannot be typed into the search as `name:value`, and boards and lists are not grouped by them.
- A project can be put away, not removed.
- Speed is not measured beyond the tests. See [performance.md](performance.md).
- Never tried on staging, nor with a copy of real data.
- An installation with several companies has never been run. The border between companies is tested with a second company in the database of the tests.
- Modules in packages cannot name records yet, see [integration.md](integration.md).
- Comments and files have services and no page. What they leave out: [comments-files.md](comments-files.md).
- Notices and reminders work without a page of their own for the choices. What they leave out: [notices.md](notices.md).
