# Architecture of the task management

The decision itself is ADR-17 in the [architecture proposal](../../study/v1/results/architecture-proposal.md).

## Where it stands

In the admin application, beside sales and stock: `examples/Lozema.Admin/Modules/Tasks`. It is not a package of the module kit, because every installation has it, it may not be switched off by a missing package, and other parts of the application refer to it. It keeps a border of its own all the same: other modules use only the contracts in [integration.md](integration.md), and nothing outside reads its tables.

A background job is not a task. `Modules/Jobs` runs work of the server at a time. A task is work of a person. Reminders, recurrence and automation are jobs that act on tasks.

## Parts

| Part | Does |
| --- | --- |
| `TaskAccess` | The only place that says who sees and may change a task or a project. Every query contains its condition |
| `TaskDesk` | The only place that writes tasks: for pages, bulk changes, rules, templates and jobs |
| `TaskListHandler` | The one list behind every page, search, count and file |
| `TaskOrder` | The place of a card, one order for the whole company |
| `TaskEvents` | What happened, stored and told to every `ITaskListener` in the same transaction |
| `TaskRecords` | Links to records of other modules, through `ITaskRecordProvider` |
| `ProjectDesk`, `TeamDesk` | The same for projects and teams |

A method gets the person who acts, `TaskActor`, as an argument. So a job can act for a person with exactly the rights of that person at that moment.

Locks are taken in one order, so that two requests never wait for each other: the tree of subtasks, the order of the cards, then tasks by their number.

## What is reused

| Need | Used |
| --- | --- |
| People, roles, rights, sessions | `Modules/Administration` |
| Company | `Companies`; the current one is `CompanyRow.FirstId`, as everywhere |
| Lists with Arabic search, order and pages | `SearchListHandler`, `src/Lozema.AspNetCore/search/` |
| A request that is sent twice | `HandledRequests` |
| Audit log | `AuditLog` |
| Bell, notice page, email of a notice | `Modules/Notices` |
| Work at a time | `Modules/Jobs` |
| Saved views, file of a list | `SavedViews`, `ListExport` |
| Grid, fields, calendar, comments, tree, formatted text | `src/Lozema.React`, `src/Lozema.Bridge` |

New for the whole application, not only for tasks: teams, and the cleaner for formatted text `Host/Services/RichText.cs`.

## Pages

The fifteen pages are views of the same tasks. The filter language, the panel of a task, the choice of a person and the look of status and priority exist once.

A task opens in a panel beside every view and on a page of its own. Both are made of the same parts. A part, such as comments, stands in the folder of its stream and is named in one list, `Page/parts.ts`, with an `import()`, so it loads only when its tab opens. The style of a status is a tone of the badge and the color of a project one of the five chart colors, so there is no color of its own.

## Workstreams

| Stream | Phases | Owns | Numbers of migrations |
| --- | --- | --- | --- |
| 1 Core and shared parts | TM-00, 01, 02, 04, 05, 13, 16, 20 | The files directly in `Modules/Tasks`, `Quick/`, `Mine/`, `Marks/`, `Overview/`, `Page/`, `Time/`, `Workload/`, `Records/` | 202612241000 to 1159 |
| 2 Lists and boards | TM-06, 07, 19 | `List/`, `Search/`, `Board/`, `tests/performance/tasks/` | 202612241200 to 1359 |
| 3 Projects, settings, reports | TM-03, 18, 17 | `Projects/`, `Teams/`, `Settings/`, `Templates/`, `Fields/`, `Reports/` | 202612241400 to 1559 |
| 4 Structure and time line | TM-08, 11, 12 | `Subtasks/`, `Checklists/`, `Dependencies/`, `WorkDays/`, `Calendar/`, `Recurrence/`, `Timeline/` | 202612241600 to 1759 |
| 5 Working together | TM-09, 10, 14, 15 | `Comments/`, `Files/`, `Notices/`, `Reminders/`, `Automation/`, `Approvals/`, `Modules/Approvals/` | 202612241800 to 1959 |

The last two digits of a number stay below 60. Numbers from 2000 to 2359 are kept free.

Rules between the streams:

- A stream writes only in its folders, in its tests, and in its files of `backlog/`.
- `TaskAccess`, `TaskDesk`, `TaskListHandler`, `TaskEvents`, `Page/parts.ts`, `client.ts` and `parts.tsx` belong to stream 1. Another stream adds a line to a list there, or asks for a change of the contract.
- `Host/MainMenu.cs`, `Host/ModuleStates.cs`, `Host/PageTexts.cs`, `tests/app-pictures/pages.ts`, `docs/STAGING-MAP.md` and the English texts are changed by adding lines, named in the pull request.
- A stream has rights of its own in its folder, a class like `TaskPermissions`. It never gives a right to an existing role in a migration.
- A table of a stream refers to `Tasks` and is removed with the task. A migration never changes a table of another stream.
- Everything that shows a task, a count or a name asks `TaskAccess`, and has a test with a person who may not see it.
