# Decisions and assumptions

Made without asking, as the owner wished. Each can be changed later; the last column says what that would cost.

| Decision | Why | To change it |
| --- | --- | --- |
| Beside the other modules of the application, not a package | Every installation has it, and other pages show it | Large |
| The number of a task is its key, `T-1042`, the same everywhere; a project has a code of its own | A number stays when a task moves to another project | Large |
| Eight fixed meanings behind free statuses | Reports stay right with own workflows | Large |
| Teams belong to the application, not to the tasks | Other modules will need them | Medium |
| Private means one person. Even the administrator does not see such a task on a page | The order asks for it. Whoever can read the database can read everything | A right of its own |
| Creating a task gives no lasting access | Otherwise nobody could give work away confidentially. A creator can follow it | One condition |
| Following keeps no access after leaving | Otherwise everybody could keep access | One condition |
| One order of the cards for the whole company | A card has the same place on the board of the project and on every other | Medium |
| Subtasks follow the project of the task above | A tree in two projects has two workflows | Medium |
| At most ten levels, 200 tasks at once, 50 people, 20 tags, 50 records for one task | Limits against mistakes, for everybody alike, not for selling more | A number in the code |
| Progress is written by hand and does not change with the status | A completed task with 40 percent says something true. TM-08.2 adds the calculated way | Setting of the project |
| Tags are shared by the company | One word for one thing. A list of tags may name only those of visible tasks | Medium |
| Archive first, remove afterwards | Nothing is lost by one press | Small |
| Reminders follow the zone of the person, then of their device, then of the company, then Africa/Cairo | The owner works from Cairo and the first companies are in Egypt | One constant, and a setting of the company |
| Morning reminders at 08:00, overdue tasks named once, no summaries at first | Little noise before somebody asks for more | Setting of the person |
| Managers hear of overdue tasks only after the company turns it on | Reporting on people is a decision of the company | Setting of the company |
| Nobody approves their own work, and nobody decides twice | The careful way. A small company can turn it off | Setting of the company |
| Rules act with the rights of their owner, at most 5 behind each other and 200 an hour | A rule is no way around a right, and mistakes end by themselves | Numbers in the code |
| No existing role gets a new right | An update must not open anything | An administrator gives them |
| A status in use keeps its meaning, and goes only with another in its place | Reports of the past would change without anybody working on a task | Small |
| Moving tasks to another status in the settings tells no listener | Nobody worked on those tasks, and hundreds of notices help nobody | Small |
| Own fields with values are switched off, not deleted | Nothing is lost by one press | Small |
| The history names an own field and not its value | A value of a field of a project could reach somebody who does not see the project. The audit log has it | Small |
| A copy or template without a day for its beginning counts from its first day | Days have to begin somewhere | Small |

## What other products do

Read on 2026-12-24, their public help pages only. Nothing was copied.

| Product | Seen | Here |
| --- | --- | --- |
| [Linear](https://linear.app/docs/peek) | The space key opens a small view of the chosen line, and it follows the arrow keys. It cannot be opened with the pointer | The same for the preview, and also with the pointer |
| [Asana](https://help.asana.com/s/article/my-tasks) | "My tasks" has own sections, what is new arrives in one of them, and a mark says who sees each task | Sections by date and own order; private tasks are marked |
| [Jira](https://confluence.atlassian.com/jirasoftware/configuring-columns-1688898410.html) | A column can hold several statuses. Its limit only colors it, and counts what a filter hides | Columns by meaning on a board without a project; a limit warns or refuses, and says so in words |
| [OpenProject](https://www.openproject.org/docs/user-guide/gantt-chart/scheduling/) | Dates are set by hand or follow the task before, for each task | Nothing moves by itself: the consequences are shown first and confirmed |
| [ClickUp](https://help.clickup.com/hc/en-us/articles/6309944875671-Task-Overview) | Number, title, status, people and dates above, everything else in parts that fold | The same order, with tabs instead of a long page |
| [Trello](https://support.atlassian.com/trello/docs/butler-overview), [monday.com](https://support.monday.com/hc/en-us/articles/360011415800-Move-Items-within-a-board-with-Automations) | Rules are sentences with a trigger and an action, begun from ready ones, with a log | The same, with a trial run and without a limit for sale |
| [Microsoft Planner](https://support.microsoft.com/en-us/planner/create-buckets-to-sort-your-tasks) | One board, grouped by what the person chooses | "Group by" on board and list with the same choices |

The page of Odoo about new tasks could not be opened that day, so nothing is said about it.
