# Backlog of the task management

<!-- Made by docs/tasks/make.mjs from docs/tasks/backlog/. Change those files, then run: pnpm tasks:docs -->

Ordered by the owner on 2026-12-24. 73 tasks in 21 phases, apart from the 54 build tasks and not counted among them. Their states, one by one: [matrix.md](matrix.md).

## Critical path

The longest chain of tasks that wait for each other. Size S counts 1, M 2 and L 4; it is an order of work, not a number of days. Together 36.

1. **TM-00.1** Audit of what exists
1. **TM-00.2** Architecture and decision record
1. **TM-01.1** Tables of teams, projects and tasks
1. **TM-01.2** Rights and visibility
1. **TM-02.1** Create, change, move, archive, restore, delete
1. **TM-02.4** Events and listeners
1. **TM-09.1** Comments
1. **TM-15.1** Rules and their engine
1. **TM-15.2** Pages of the rules
1. **TM-19.3** Accessibility, themes and sizes
1. **TM-20.1** Twenty-five scenarios
1. **TM-20.2** Demonstration project
1. **TM-20.4** Staging and final package

## TM-00 Audit of the system and architecture

Workstream 1.

### TM-00.1 Audit of what exists

Read the application, its rules, jobs, notices, audit log, search, lists and tests, and say what the tasks reuse.

- **State:** Merged. **Size:** S
- **Depends on:** nothing
- **Done when:**
  - Every existing part that the tasks use is named with its file
  - Nothing that exists is built a second time
- **Source:** `docs/tasks/architecture.md`
- **Tests:** none, a document
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** none yet
- **Limits:** none known

### TM-00.2 Architecture and decision record

Borders of the module, its contracts and the decisions that are hard to change later.

- **State:** Merged. **Size:** M
- **Depends on:** TM-00.1
- **Done when:**
  - ADR-17 is in the architecture proposal
  - Each contract for other modules has an example
- **Source:** `docs/tasks/architecture.md`, `docs/tasks/integration.md`, `study/v1/results/architecture-proposal.md`
- **Tests:** none, a document
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** none yet
- **Limits:** none known

### TM-00.3 Backlog, matrix and critical path

One file for each phase, from which the readable backlog, the matrix and the critical path are made.

- **State:** Merged. **Size:** M
- **Depends on:** TM-00.2
- **Done when:**
  - Every phase of the order has tasks with every field that the owner asked for
  - A check fails for an unknown dependency, a circle, a missing field or a file that is gone
  - The 54 build tasks and their matrix are untouched
- **Source:** `docs/tasks/backlog/`, `docs/tasks/make.mjs`
- **Tests:** `pnpm check:tasks`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** none yet
- **Limits:** none known

### TM-00.4 Study of other products

Read how nine products solve the same, for the way of working and not for the look.

- **State:** Merged. **Size:** S
- **Depends on:** TM-00.1
- **Done when:**
  - What was read is linked, and what was not read is named
- **Source:** `docs/tasks/decisions.md`
- **Tests:** none, a document
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** none yet
- **Limits:** The page of Odoo could not be opened

## TM-01 Database, migrations and permissions

Workstream 1.

### TM-01.1 Tables of teams, projects and tasks

Teams, workflows, statuses, folders, projects, members, sections, milestones, tasks, people, tags, links and events, each inside a company.

- **State:** Merged. **Size:** L
- **Depends on:** TM-00.2
- **Done when:**
  - Going back removes exactly what going forward made
  - The database itself refuses a private task with other people, a status of a wrong category, a section of another project and an end before the beginning
  - Version grows with every change of the task and not with a new order of cards
- **Source:** `examples/Lozema.Admin/Migrations/M202612241000_Tasks.cs`, `docs/tasks/database.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/DatabaseTests.cs`, `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-01.2 Rights and visibility

Fourteen rights, and one place that decides who sees which task and project.

- **State:** Merged. **Size:** M
- **Depends on:** TM-01.1
- **Done when:**
  - Private tasks are seen by their owner alone, also against the right to all tasks
  - Another company sees nothing
  - Leaving a team or project ends the access at the next request, also for somebody who follows
  - A migration gives nobody a new right
- **Source:** `examples/Lozema.Admin/Modules/Tasks/TaskKeys.cs`, `examples/Lozema.Admin/Modules/Tasks/TaskAccess.cs`, `docs/tasks/permissions.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`, `tests/dotnet/Lozema.Admin.Tests/AccessTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-01.3 Cleaner for rich text

SEC-09: text with formatting is cleaned on the server before it is stored, for every module.

- **State:** Merged. **Size:** S
- **Depends on:** TM-00.2
- **Done when:**
  - Scripts, event attributes, styles and unknown addresses are removed, the words stay
  - A plain text for the search is made from the same source
- **Source:** `examples/Lozema.Admin/Host/Services/RichText.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

## TM-02 Services of the tasks

Workstream 1.

### TM-02.1 Create, change, move, archive, restore, delete

One place for every change of a task, whoever makes it: page, rule or job.

- **State:** Merged. **Size:** L
- **Depends on:** TM-01.2
- **Done when:**
  - A repeated request makes one task
  - A change of an old version is refused and names the conflict
  - Up to 200 tasks at once; one that is refused is named and does not stop the others
  - Circles and more than ten levels are refused
- **Source:** `examples/Lozema.Admin/Modules/Tasks/TaskDesk.cs`, `examples/Lozema.Admin/Modules/Tasks/TaskOrder.cs`, `examples/Lozema.Admin/Modules/Tasks/TaskEndpoint.cs`, `docs/tasks/api.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-02.2 List, counts, history and export

One list behind every view, filtered and sorted by the server.

- **State:** Merged. **Size:** M
- **Depends on:** TM-01.2
- **Done when:**
  - Names of a project, a section and a task above are hidden from those who may not see them, also as filter and order
  - Counts hold only what the person sees
  - Today is the day of the reader
- **Source:** `examples/Lozema.Admin/Modules/Tasks/TaskListHandler.cs`, `examples/Lozema.Admin/Modules/Tasks/TaskLists.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-02.3 Services of projects, teams and workflows

Create, change, archive and read projects with members, teams, sections and milestones; keep teams; read workflows.

- **State:** Merged. **Size:** M
- **Depends on:** TM-01.2
- **Done when:**
  - Only a manager changes a project
  - A project with shared tasks cannot become personal
  - A team is switched off, never removed
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Projects/ProjectDesk.cs`, `examples/Lozema.Admin/Modules/Tasks/Teams/TeamDesk.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-02.4 Events and listeners

Every change is stored as an event and told to registered listeners in the same transaction.

- **State:** Merged. **Size:** S
- **Depends on:** TM-02.1
- **Done when:**
  - A listener can refuse a change
  - An event never holds a name or a title
- **Source:** `examples/Lozema.Admin/Modules/Tasks/TaskEvents.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

## TM-03 Projects and teams

Workstream 3.

### TM-03.1 Project list and folders

Page of all projects as list and cards, with folders, filters, views and the archive.

- **State:** In progress. **Size:** M
- **Depends on:** TM-04.1, TM-02.3
- **Done when:**
  - Folders can be added, renamed, ordered and removed by those with the right
  - A project shows progress, dates, manager and open tasks, counted from what the reader sees
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Projects/`
- **Tests:** `tests/app/tasks-projects.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskProjectTests.cs`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskProjectTests.cs`: folders, filters and numbers that count what the reader sees, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows

### TM-03.2 Project page

Overview, tasks, sections, milestones, members and teams, files and activity, in the layouts of the application.

- **State:** In progress. **Size:** L
- **Depends on:** TM-03.1
- **Done when:**
  - All fields of the order can be read and changed, with a warning before typed text is lost
  - Estimated and actual hours are shown
  - Tags and linked records of a project can be changed
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Projects/`
- **Tests:** `tests/app/tasks-projects.test.ts`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskProjectTests.cs`: linked records and activity, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows; Files of a project come from stream 5, hours from TM-13

### TM-03.3 Copy, archive and restore a project

Make a new project from another, put a project away and bring it back, from the page.

- **State:** In progress. **Size:** M
- **Depends on:** TM-03.2
- **Done when:**
  - A copy takes sections, milestones, members, and tasks when asked, moves the dates by one distance, and takes nothing the person may not see
  - A repeated request makes one copy
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Projects/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskProjectTests.cs`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskProjectTests.cs`: copies, also a repeated request and 500 tasks, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows; A copy takes no files and does not ask for working days

### TM-03.4 Team pages

Teams with members and leads, their open work and projects.

- **State:** In progress. **Size:** M
- **Depends on:** TM-04.1, TM-02.3
- **Done when:**
  - Members come from the people of the application, no second list of people
  - Somebody without the right sees teams and cannot change them
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Teams/`
- **Tests:** `tests/app/tasks-teams.test.ts`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskProjectTests.cs`: the work of a team, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows

## TM-04 My tasks and quick creation

Workstream 1.

### TM-04.1 Menu, client and shared parts

Menu group "Task Management", the typed client of the services, and the small parts that every page of the tasks uses: status, priority, person, due day.

- **State:** Built, not merged. **Size:** M
- **Depends on:** TM-02.1, TM-02.2
- **Done when:**
  - Somebody without the right sees no menu group
  - Status and priority say their name and have an icon beside the color
  - No page grows over 102,400 bytes of scripts
- **Source:** `examples/Lozema.Admin/Host/MainMenu.cs`, `examples/Lozema.Admin/Modules/Tasks/client.ts`, `examples/Lozema.Admin/Modules/Tasks/parts.tsx`
- **Tests:** `tests/app/tasks-mine.test.ts`, `pnpm check:size`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** Heaviest page 102,279 bytes, 2026-12-24
- **Limits:** none known

### TM-04.2 Quick creation from everywhere

A button in the header, a key and a command open one small form over the page that is open.

- **State:** Built, not merged. **Size:** M
- **Depends on:** TM-04.1
- **Done when:**
  - Only the title is needed; other fields are shown on request
  - The page behind keeps its place, its filters and typed text
  - The key does not collide with the application or the browsers, and works in Arabic keyboard layout
  - It loads only when it is opened
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Quick/`
- **Tests:** `tests/app/tasks-mine.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskMarkTests.cs`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `tasks-mine.test.ts`: 5 tests in Chromium, 2026-12-24
- **Limits:** Opened from lists, boards, the calendar and business records when those pages are built

### TM-04.3 My tasks

The fifteen views of the order, with sections that fold, own order and several at once.

- **State:** Built, not merged. **Size:** L
- **Depends on:** TM-04.1
- **Done when:**
  - Today, overdue, tomorrow, this week, upcoming, without a date, assigned, created, delegated, watching, waiting for my approval, blocked, completed, favorites and last seen
  - Complete, priority, date, delegate and archive for one and for several
  - A private task is marked as private
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Mine/`
- **Tests:** `tests/app/tasks-mine.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskMarkTests.cs`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `tasks-mine.test.ts`: 5 tests in Chromium, 2026-12-24
- **Limits:** "Waiting for my approval" fills with TM-14, snoozing with TM-10; The own order is changed by the menu and Alt with the arrow keys, not by dragging; Saved views come with TM-06

### TM-04.4 Personal marks

Favorites, own order, last seen and muted, for each person.

- **State:** Built, not merged. **Size:** S
- **Depends on:** TM-02.1
- **Done when:**
  - Nobody sees the marks of another person
  - A mark of a task that is no longer visible shows nothing
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Marks/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskMarkTests.cs`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `TaskMarkTests.cs`: 3 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-04.5 Overview page

What is due, what is new and how projects stand, for the person who looks.

- **State:** Built, not merged. **Size:** M
- **Depends on:** TM-04.3
- **Done when:**
  - Each number opens the list it counts, with the same number
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Overview/`
- **Tests:** `tests/app/tasks-overview.test.ts`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `tasks-overview.test.ts`: every number equals the rows of its list, 2026-12-24
- **Limits:** The names of projects become links when the pages of projects exist (TM-03)

## TM-05 Task details and editing

Workstream 1.

### TM-05.1 Panel beside the list

The task opens in a panel at the side, can be read and edited there, and the list keeps its place.

- **State:** Built, not merged. **Size:** L
- **Depends on:** TM-04.1
- **Done when:**
  - Each field is saved with the version; a conflict shows both values and loses nothing
  - The address names the open task and tab, so a link opens the same
  - Escape closes the inner thing first and the focus returns to the row
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Page/`
- **Tests:** `tests/app/task-page.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskChoiceTests.cs`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `task-page.test.ts`: 4 tests in Chromium, 2026-12-24
- **Limits:** none known

### TM-05.2 Full page, tabbed and classic

Page of one task with tabs for overview, subtasks, checklist, comments, files, dependencies, time, approvals, records and activity.

- **State:** Built, not merged. **Size:** L
- **Depends on:** TM-05.1
- **Done when:**
  - Tabbed at first, then what the person chose
  - Typed text stays when the tab or the layout changes, and leaving asks first
  - A summary of errors leads to each wrong field
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Page/`
- **Tests:** `tests/app/task-page.test.ts`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `task-page.test.ts`: 4 tests in Chromium, 2026-12-24
- **Limits:** The tabs for subtasks, checklist, comments, files, dependencies, time and approvals come with their phases

### TM-05.3 Preview beside a link

A small card for a number such as T-1042, opened by pointer and keyboard.

- **State:** Built, not merged. **Size:** S
- **Depends on:** TM-05.1
- **Done when:**
  - A task that the reader may not see gives nothing but the number
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Page/`
- **Tests:** `tests/app/tasks-overview.test.ts`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** `tasks-overview.test.ts`: by pointer and keyboard, and nothing but the number of a hidden task, 2026-12-24
- **Limits:** Not by touch, where a press opens the task

### TM-05.4 Formatted description

Editor of the component library for the description, cleaned by the server.

- **State:** Built, not merged. **Size:** S
- **Depends on:** TM-05.1, TM-01.3
- **Done when:**
  - A stored script never runs, in any view
  - Direction follows the words of each paragraph
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Page/`
- **Tests:** `tests/app/task-page.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** Cleaned before it is stored, see `TaskTests.cs`
- **Limits:** none known

### TM-05.5 Activity

History of the task in words, in pages.

- **State:** Built, not merged. **Size:** S
- **Depends on:** TM-05.1, TM-02.4
- **Done when:**
  - Every kind of event has a sentence in both languages
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Page/`
- **Tests:** `tests/app/task-page.test.ts`
- **Pull request:** [#182](https://github.com/ornev-tech/Lozema/pull/182)
- **Evidence:** none yet
- **Limits:** Kinds of events of later phases bring their sentences with them

## TM-06 Lists, search and saved views

Workstream 2.

### TM-06.1 List of all tasks

Grid of the application with groups, subtasks that unfold, columns, density and cards on a phone.

- **State:** Planned. **Size:** L
- **Depends on:** TM-04.1
- **Done when:**
  - Groups by status, person, project, priority, due day, team, milestone and tag, counted by the server
  - Columns can be sized, moved, hidden and kept
  - Order by several columns; filters, order and view stand in the address, one button empties them
- **Source:** `examples/Lozema.Admin/Modules/Tasks/List/`
- **Tests:** `tests/app/tasks-list.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-06.2 Change in the row and several at once

Edit a cell in its place, and one change for all chosen tasks.

- **State:** Planned. **Size:** M
- **Depends on:** TM-06.1
- **Done when:**
  - Status, person, priority and dates in the row and for up to 200 tasks
  - Refused ones are named and stay chosen
- **Source:** `examples/Lozema.Admin/Modules/Tasks/List/`
- **Tests:** `tests/app/tasks-list.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-06.3 Search expressions

status:open priority:high assignee:me due:today project:marketing created:me blocked:true has:attachment has:subtasks, also in Arabic words.

- **State:** Planned. **Size:** M
- **Depends on:** TM-02.2
- **Done when:**
  - Each expression of the order works in both languages, with and without other words
  - A wrong one is named, not ignored
  - The server reads the expression; a hidden project gives the same answer as a missing one
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Search/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskSearchTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-06.4 Saved and shared views

Views of the person and views for everybody, with the existing service.

- **State:** Planned. **Size:** S
- **Depends on:** TM-06.1
- **Done when:**
  - A shared view shows each reader only their own tasks
- **Source:** `examples/Lozema.Admin/Modules/Tasks/List/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/SavedViewTests.cs`, `tests/app/tasks-list.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-06.5 Tasks in the search of the application

Group "Tasks" and "Projects" in the command palette.

- **State:** Planned. **Size:** S
- **Depends on:** TM-02.2
- **Done when:**
  - T-1042 finds the task
  - Titles of others are never shown
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Search/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskSearchTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-06.6 Archive page

Archived tasks with restore and final removal.

- **State:** Planned. **Size:** S
- **Depends on:** TM-06.1
- **Done when:**
  - Final removal asks first and is written to the audit log
- **Source:** `examples/Lozema.Admin/Modules/Tasks/List/`
- **Tests:** `tests/app/tasks-list.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-07 Kanban board

Workstream 2.

### TM-07.1 Board

Columns of a workflow with cards, totals, loading further cards, folding and limits.

- **State:** Planned. **Size:** L
- **Depends on:** TM-04.1
- **Done when:**
  - A board without a project puts statuses of the same meaning into one column
  - The most cards of a column are a setting; going over it warns or refuses, as chosen
  - Cards show what the person chose, compact or detailed
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Board/`
- **Tests:** `tests/app/tasks-board.test.ts`, `tests/dotnet/Lozema.Admin.Tests/TaskBoardTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-07.2 Move cards

By pointer, finger and keyboard, between columns and inside one.

- **State:** Planned. **Size:** L
- **Depends on:** TM-07.1
- **Done when:**
  - A failed move puts the card back and says why
  - Two people who move at the same time lose nothing
  - A menu "Move to" does the same without dragging, and a screen reader hears the new place
  - Right to left: dragging and scrolling follow the reading direction
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Board/`
- **Tests:** `tests/app/tasks-board.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-07.3 Lanes, filters and quick card

Lanes by person, priority or project; the filters of the list; a new task in a column.

- **State:** Planned. **Size:** M
- **Depends on:** TM-07.1, TM-06.3
- **Done when:**
  - A new card has the status of its column and the value of its lane
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Board/`
- **Tests:** `tests/app/tasks-board.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-08 Subtasks and dependencies

Workstream 4.

### TM-08.1 Tree of subtasks

Add, order, make a task a subtask, make it independent again.

- **State:** Planned. **Size:** M
- **Depends on:** TM-05.1
- **Done when:**
  - Each has its own people, dates and priority
  - A tree of 1,000 tasks opens inside the budget
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Subtasks/`
- **Tests:** `tests/app/tasks-subtasks.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-08.2 Rules for the task above

Progress from the subtasks or by hand, and what happens when somebody completes a task with open subtasks: allow, warn or refuse.

- **State:** Planned. **Size:** M
- **Depends on:** TM-08.1
- **Done when:**
  - The rule is a setting of the project
  - Automation and bulk changes follow the same rule
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Subtasks/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskSubtaskTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-08.3 Checklists

Points with a person, required points, and ready lists.

- **State:** Planned. **Size:** M
- **Depends on:** TM-02.4
- **Done when:**
  - A task with an open required point cannot be completed
  - A list can be saved and used again
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Checklists/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskChecklistTests.cs`, `tests/app/tasks-subtasks.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-08.4 Dependencies

Four kinds with a distance in days, before or after.

- **State:** Planned. **Size:** M
- **Depends on:** TM-02.4
- **Done when:**
  - Every circle is refused, also when two people build it at the same time
  - Somebody sees that a task waits for something hidden, never its title
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Dependencies/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskDependencyTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-09 Comments and files

Workstream 5.

### TM-09.1 Comments

Formatted comments with answers, mentions, reactions, pinning, editing with its history, and internal notes.

- **State:** In progress. **Size:** L
- **Depends on:** TM-02.4, TM-01.3
- **Done when:**
  - Only people who see the task can be mentioned
  - Internal notes need a right of their own, also in search, notices and export
  - Removing leaves a trace without the words
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Comments/`, `docs/tasks/comments-files.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskCommentTests.cs`, `tests/app/tasks-comments.test.ts`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskCommentTests.cs`: 11 tests on PostgreSQL 18, 2026-12-24
- **Limits:** No page yet

### TM-09.2 Files

Several at once, by dragging and from the clipboard, with preview of pictures and PDF.

- **State:** In progress. **Size:** L
- **Depends on:** TM-02.4
- **Done when:**
  - Every download asks the rights of that moment; no address works for others
  - Size and kinds are settings, the content is checked and not only the name
  - Names and bytes of a file cannot run anything in the browser
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Files/`, `docs/tasks/comments-files.md`, `examples/Lozema.Admin/Host/Files/FileScanner.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskFileTests.cs`, `tests/app/tasks-files.test.ts`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskFileTests.cs`: 5 tests on PostgreSQL 18, 2026-12-24
- **Limits:** No page yet; Without ClamAV on the server only pictures are accepted; never tried with ClamAV itself

### TM-09.3 Read marks

What is new since the last visit.

- **State:** In progress. **Size:** S
- **Depends on:** TM-09.1
- **Done when:**
  - Only the person sees what they have read
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Comments/`, `docs/tasks/comments-files.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskCommentTests.cs`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskCommentTests.What_is_new_is_counted_for_each_person_alone`, 2026-12-24
- **Limits:** No page yet

## TM-10 Notices and reminders

Workstream 5.

### TM-10.1 Notices of tasks

Twelve events of the order, to those who are concerned and still see the task.

- **State:** In progress. **Size:** M
- **Depends on:** TM-02.4
- **Done when:**
  - Nobody is told about what they did themselves
  - One change tells a person once
  - Access is asked again when the notice is read
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Notices/`, `docs/tasks/notices.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskNoticeTests.cs`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskNoticeTests.cs`: 6 tests on PostgreSQL 18, 2026-12-24
- **Limits:** The notice about a completed dependency comes with TM-11

### TM-10.2 Reminders

At, before and after the due day, own times, repeated while overdue, put off, and to a manager when set.

- **State:** In progress. **Size:** M
- **Depends on:** TM-10.1
- **Done when:**
  - A job that runs twice, or on two servers, reminds once
  - Days are those of the person
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Reminders/`, `docs/tasks/notices.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskReminderTests.cs`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskReminderTests.cs`: 6 tests on PostgreSQL 18, 2026-12-24
- **Limits:** No page yet; Letters of the job have no link

### TM-10.3 Choices of a person

Each event on or off, daily and weekly summary, quiet hours, muted tasks.

- **State:** In progress. **Size:** M
- **Depends on:** TM-10.1
- **Done when:**
  - Notices during quiet hours come afterwards, together
  - Without a mail server everything inside works
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Notices/`, `docs/tasks/notices.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskNoticeTests.cs`, `tests/app/tasks-notices.test.ts`
- **Pull request:** [#181](https://github.com/ornev-tech/Lozema/pull/181)
- **Evidence:** `TaskNoticeTests.cs`: quiet hours, mute and choices, 2026-12-24
- **Limits:** No page yet

## TM-11 Calendar and recurrence

Workstream 4.

### TM-11.1 Work calendar

Work days, holidays and first day of the week of the company.

- **State:** Planned. **Size:** S
- **Depends on:** TM-02.1
- **Done when:**
  - Friday and Saturday can be the weekend
  - Used by calendar, Gantt, recurrence and workload alike
- **Source:** `examples/Lozema.Admin/Modules/Tasks/WorkDays/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/WorkDayTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-11.2 Calendar page

Day, week, month and agenda, for a person, a team or a project, with tasks without a date beside it.

- **State:** Planned. **Size:** L
- **Depends on:** TM-04.1, TM-11.1
- **Done when:**
  - Drag, stretch and create on a day, each also by keyboard
  - A day stays the same day in every zone; tested where clocks change
  - A phone gets the agenda first
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Calendar/`
- **Tests:** `tests/app/tasks-calendar.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-11.3 Recurring tasks

All rules of the order, with exceptions, pause, end and count.

- **State:** Planned. **Size:** L
- **Depends on:** TM-11.1, TM-02.4
- **Done when:**
  - Month ends, leap years and clock changes are tested
  - Two jobs at the same time make one task
  - Change of one, of the following and of all
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Recurrence/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskRecurrenceTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-12 Gantt and timeline

Workstream 4.

### TM-12.1 Timeline

Own component without a paid part: bars, hierarchy, milestones, progress, today, four scales.

- **State:** Planned. **Size:** L
- **Depends on:** TM-04.1, TM-11.1
- **Done when:**
  - 500 rows scroll inside the budget, more are loaded by the server
  - Right to left the time runs as the approved calendar does
  - A list stands beside it for keyboard, screen reader and phone
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Timeline/`
- **Tests:** `tests/app/tasks-timeline.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-12.2 Dependencies and new dates

Lines, dragging and stretching, and a preview of what moves with it.

- **State:** Planned. **Size:** M
- **Depends on:** TM-12.1, TM-08.4
- **Done when:**
  - No other task moves before the person has confirmed the list of changes
  - Tasks that the person may not change are named without their title when hidden
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Timeline/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskScheduleTests.cs`, `tests/app/tasks-timeline.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-12.3 Critical path and baseline

Calculate which tasks decide the end of the project, and compare with dates that were kept earlier.

- **State:** Planned. **Size:** M
- **Depends on:** TM-12.2
- **Done when:**
  - The path is right for all four kinds of dependencies, checked against examples worked out by hand
  - A baseline is kept and compared
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Timeline/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskScheduleTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-13 Time and workload

Workstream 1.

### TM-13.1 Timer and time entries

Start, pause, go on and stop, kept by the server; entries by hand; with or without a bill.

- **State:** Planned. **Size:** M
- **Depends on:** TM-02.4
- **Done when:**
  - One running timer for each person, refused by the database
  - Closing the browser changes nothing
  - Every change of an entry is in the audit log
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Time/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTimeTests.cs`, `tests/app/tasks-time.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-13.2 Time sheets

Day and week of a person, handing in, approval and correction.

- **State:** Planned. **Size:** M
- **Depends on:** TM-13.1
- **Done when:**
  - An approved entry changes only with the right to it
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Time/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTimeTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-13.3 Workload

Planned work of each person against their hours.

- **State:** Planned. **Size:** M
- **Depends on:** TM-13.1, TM-11.1
- **Done when:**
  - Needs its own right
  - Hidden work is one sum without titles
  - No order of rank between people
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Workload/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskWorkloadTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-14 Approvals and delegation

Workstream 5.

### TM-14.1 Approvals

Ask, approve, refuse, ask for changes; one after the other or all at once; needed before completion when the status says so.

- **State:** In progress. **Size:** L
- **Depends on:** TM-02.4
- **Done when:**
  - The contract does not know tasks, so other modules can use it
  - Nobody approves their own work when the rule is on
  - The history names who acted and for whom
- **Source:** `examples/Lozema.Admin/Modules/Approvals/`, `examples/Lozema.Admin/Modules/Tasks/Approvals/`, `docs/tasks/approvals.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/ApprovalTests.cs`, `tests/app/tasks-approvals.test.ts`
- **Pull request:** none yet
- **Evidence:** `ApprovalTests.cs`: 6 tests on PostgreSQL 18, 2026-12-24
- **Limits:** No page yet

### TM-14.2 Stand-in

Somebody else decides during an absence.

- **State:** In progress. **Size:** S
- **Depends on:** TM-14.1
- **Done when:**
  - It begins and ends by itself, and gives no other right
- **Source:** `examples/Lozema.Admin/Modules/Approvals/`, `docs/tasks/approvals.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/ApprovalTests.cs`
- **Pull request:** none yet
- **Evidence:** `ApprovalTests.cs`: 6 tests on PostgreSQL 18, 2026-12-24
- **Limits:** No page yet

## TM-15 Automation

Workstream 5.

### TM-15.1 Rules and their engine

Eleven triggers, conditions and ten actions, run by a job.

- **State:** In progress. **Size:** L
- **Depends on:** TM-02.4, TM-09.1, TM-10.1, TM-14.1
- **Done when:**
  - A rule acts with the rights of its owner and stops when they lose them
  - A chain of rules ends, a circle is found, and nothing runs twice after a restart
  - No script and no message to the outside
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Automation/`, `docs/tasks/automation.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskAutomationTests.cs`
- **Pull request:** none yet
- **Evidence:** `TaskAutomationTests.cs`: 8 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-15.2 Pages of the rules

List, editor, ready rules, trial run and history.

- **State:** Planned. **Size:** M
- **Depends on:** TM-15.1, TM-04.1
- **Done when:**
  - A trial changes nothing and says what would happen
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Automation/`
- **Tests:** `tests/app/tasks-automation.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-16 Tasks of every business record

Workstream 1.

### TM-16.1 Contract for records

Providers for products and orders, links in both directions.

- **State:** Built, not merged. **Size:** M
- **Depends on:** TM-02.1
- **Done when:**
  - An unknown kind and a record that the person may not see get the same answer
  - A task opens no record, and a record opens no task
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Records/`, `docs/tasks/integration.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTests.cs`
- **Pull request:** [#179](https://github.com/ornev-tech/Lozema/pull/179)
- **Evidence:** `TaskTests.cs`: 52 tests on PostgreSQL 18, 2026-12-24
- **Limits:** none known

### TM-16.2 Part for record pages

Open and overdue tasks of a record, a new one, a link to an existing one, on products, orders, returns and refunds.

- **State:** Planned. **Size:** M
- **Depends on:** TM-16.1, TM-04.2, TM-05.1
- **Done when:**
  - One line of code adds it to a page
  - Counts hold only what the reader sees
  - From the task back to the record
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Records/`
- **Tests:** `tests/app/tasks-records.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-16.3 Modules of the module kit

The same for a module in a package.

- **State:** Planned. **Size:** M
- **Depends on:** TM-16.1
- **Done when:**
  - A module that runs apart gives its records through data only
  - A working example is built by the tests
- **Source:** `docs/tasks/integration.md`, `examples/modules/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/ModuleTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-17 Dashboard and reports

Workstream 3.

### TM-17.1 Parts of the dashboard

Thirteen parts that a person can add to the dashboard.

- **State:** Planned. **Size:** M
- **Depends on:** TM-02.2
- **Done when:**
  - Each part counts only what the reader sees and opens the same list
  - Styles of the dashboard stay inside 30 KB
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Reports/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskReportTests.cs`, `tests/app/dashboard.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** Time and approvals fill with TM-13 and TM-14

### TM-17.2 Reports

Sixteen reports of the order, each with its formula, filters, way to the tasks and export.

- **State:** Planned. **Size:** L
- **Depends on:** TM-02.4, TM-13.1, TM-14.1, TM-08.4
- **Done when:**
  - Every number equals one that is counted by hand from known data
  - No ranking of people
  - Every formula is in the document and on the page
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Reports/`, `docs/tasks/metrics.md`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskReportTests.cs`, `tests/app/tasks-reports.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-18 Templates and settings

Workstream 3.

### TM-18.1 Workflows and statuses

Own names in two languages, order, steps, needed fields and approval, for each project.

- **State:** In progress. **Size:** M
- **Depends on:** TM-02.3
- **Done when:**
  - A status in use can be taken away only with another in its place
  - The number of tasks before and after is the same
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Settings/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskSettingTests.cs`, `tests/app/tasks-settings.test.ts`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskSettingTests.cs`: 7 tests, the number of tasks before and after is the same, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows

### TM-18.2 Templates

Of tasks, projects and checklists.

- **State:** In progress. **Size:** M
- **Depends on:** TM-03.3, TM-08.3
- **Done when:**
  - Dates of a template are distances from the beginning
  - A template never holds what its reader may not see
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Templates/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskTemplateTests.cs`, `tests/app/tasks-templates.test.ts`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskTemplateTests.cs`: 5 tests, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows; Templates of checklists come with TM-08.3

### TM-18.3 Own fields and categories

Text, number, date, choice, person and yes or no, for a project or everywhere.

- **State:** In progress. **Size:** M
- **Depends on:** TM-02.1
- **Done when:**
  - They can be filtered, sorted and exported
  - A value of a wrong kind is refused by the server
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Fields/`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/TaskFieldTests.cs`
- **Pull request:** [#183](https://github.com/ornev-tech/Lozema/pull/183)
- **Evidence:** `TaskFieldTests.cs`: 7 tests, on PostgreSQL 18, 2026-12-24
- **Limits:** Server side only, the page follows; Not in the typed search and not for groups

### TM-18.4 Settings page

One page for workflows, categories, own fields, work days, rules for files and for the task above.

- **State:** Planned. **Size:** S
- **Depends on:** TM-18.1, TM-11.1
- **Done when:**
  - Every default stands beside its setting
  - Without the right the page is not in the menu and its services refuse
- **Source:** `examples/Lozema.Admin/Modules/Tasks/Settings/`
- **Tests:** `tests/app/tasks-settings.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-19 Speed and accessibility

Workstream 2.

### TM-19.1 Invented data in four sizes

10,000, 100,000, 500,000 and 1,000,000 tasks with people, rights, comments and dependencies, the same each time.

- **State:** Planned. **Size:** M
- **Depends on:** TM-01.1
- **Done when:**
  - A command that refuses any database that is not for tests
- **Source:** `tests/performance/tasks/`
- **Tests:** `tests/performance/tasks/`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-19.2 Measure and repair

P50, P95 and P99 against the budgets that were written down before.

- **State:** Planned. **Size:** L
- **Depends on:** TM-19.1, TM-06.1, TM-07.1, TM-12.1, TM-17.2
- **Done when:**
  - Every budget of the performance document is measured, machine and conditions are named
  - No list asks the database once for each row
- **Source:** `docs/tasks/performance.md`
- **Tests:** `tests/performance/tasks/`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-19.3 Accessibility, themes and sizes

Every page by keyboard, with the automatic rules, in six themes, two languages and eight window sizes.

- **State:** Planned. **Size:** L
- **Depends on:** TM-06.2, TM-07.2, TM-11.2, TM-12.2, TM-15.2, TM-18.4, TM-17.2, TM-03.2, TM-03.4, TM-05.2, TM-13.2, TM-13.3, TM-09.2, TM-10.3
- **Done when:**
  - No finding stays open without a line in the list of limits
  - What only people with devices can test is named as not tested
- **Source:** `docs/tasks/accessibility.md`
- **Tests:** `tests/app-pictures/pages.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

## TM-20 Together, staging and evidence

Workstream 1.

### TM-20.1 Twenty-five scenarios

The scenarios of the order from end to end, against the real server and PostgreSQL.

- **State:** Planned. **Size:** L
- **Depends on:** TM-19.3, TM-16.2, TM-16.3, TM-18.2, TM-11.3, TM-12.3, TM-14.2, TM-04.5, TM-05.3, TM-05.4, TM-05.5, TM-06.4, TM-06.5, TM-06.6, TM-07.3, TM-08.2, TM-09.3, TM-10.2, TM-17.1, TM-18.3, TM-03.3, TM-04.4, TM-08.1
- **Done when:**
  - All 25 pass in Chromium, Firefox and WebKit
  - One of them runs without anything of the private repository
- **Source:** `tests/app/tasks-story.test.ts`
- **Tests:** `tests/app/tasks-story.test.ts`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-20.2 Demonstration project

Invented teams, projects, dependencies, comments, deadlines, approvals and recurring tasks, in both languages.

- **State:** Planned. **Size:** M
- **Depends on:** TM-20.1
- **Done when:**
  - Only with the command for invented data; it can be told from real data and taken away
- **Source:** `examples/Lozema.Admin/Host/Database/DemoData.cs`
- **Tests:** `tests/dotnet/Lozema.Admin.Tests/DatabaseTests.cs`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-20.3 Documents for people and administrators

Arabic and English.

- **State:** Built, not merged. **Size:** M
- **Depends on:** TM-20.1
- **Done when:**
  - Each page of the tasks has a part in both languages
- **Source:** `docs/tasks/`
- **Tests:** none, a document
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known

### TM-20.4 Staging and final package

Deployment, the check list, and one package with the twenty parts of the order.

- **State:** Planned. **Size:** M
- **Depends on:** TM-19.2, TM-20.2, TM-20.3
- **Done when:**
  - Delivered and verified are two different marks
  - Everything that waits for the owner is in one list
- **Source:** `docs/tasks/staging.md`
- **Tests:** `docs/tasks/staging.md`
- **Pull request:** none yet
- **Evidence:** none yet
- **Limits:** none known
