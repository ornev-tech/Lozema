# Who may do what

Two questions are always asked: does the person have the right at all, and does it hold for this task? The second is answered only by `Modules/Tasks/TaskAccess.cs`. The browser hides what is not allowed, and the server refuses it.

## Rights

| Right | Allows |
| --- | --- |
| `Tasks:View` | Opening the task management and seeing what concerns the person. Every other right contains it |
| `Tasks:Create` | New tasks and personal projects |
| `Tasks:EditOwn` | Changing tasks that the person owns or that are assigned to them |
| `Tasks:EditTeam` | Changing tasks of their teams |
| `Tasks:EditProject` | Changing tasks of projects in which they are a member |
| `Tasks:Assign` | Giving a task to somebody else |
| `Tasks:Archive`, `Tasks:Restore` | Putting away and bringing back what they may change |
| `Tasks:Delete` | Removing an archived task for good: its owner, or a manager of its project |
| `Tasks:Export` | A file of the tasks they see |
| `Tasks:Projects` | New shared projects, and changing those they manage |
| `Tasks:Teams` | Keeping the teams |
| `Tasks:Settings` | Statuses, workflows, categories, fields of the company and settings |
| `Tasks:Templates` | Shared templates. Whoever has `Tasks:Create` keeps own ones without it |
| `Tasks:All` | Seeing and managing everything except private tasks and personal projects |

After an update no existing role has any of them, except the administrator, who has every right. An administrator gives them on the page of the roles. Rights of later parts, such as comments, time or approvals, are added here by those parts.

## Who sees a task

| Who | private | people | team | project | company |
| --- | --- | --- | --- | --- | --- |
| Owner | yes | yes | yes | yes | yes |
| Assigned to it, or reviewer | cannot happen | yes | yes | yes | yes |
| Follower | no | yes | only as below | only as below | yes |
| Member of its team | no | no | yes | no | yes |
| Whoever sees its project | no | no | no | yes | yes |
| Everybody else in the company with `Tasks:View` | no | no | no | no | yes |
| `Tasks:All`, and so the administrator | **no** | yes | yes | yes | yes |
| Another company | no | no | no | no | no |

- Having created a task gives nothing. Whoever gives a task away and does not follow it sees it no more, unless it is open to them in another way.
- Following never keeps an access: whoever leaves the team or the project no longer sees the task.
- Somebody without `Tasks:View` sees nothing, and nothing can be assigned to them.

## Who sees a project

| Who | personal | private | team | company |
| --- | --- | --- | --- | --- |
| Owner | yes | yes | yes | yes |
| Manager, member, viewer | cannot happen | yes | yes | yes |
| Member of one of its teams | no | no | yes | yes |
| Everybody else in the company | no | no | no | yes, only looking |
| `Tasks:All` | **no** | yes | yes | yes |

Tasks of a personal project are private or for named people. A shared task in a project is not opened by the project alone: it has its own visibility.

## Who changes a task

| Action | Who, together with the right |
| --- | --- |
| Change | Owner and assigned people with `EditOwn`; the team with `EditTeam`; members of the project with `EditProject`; managers of the project; `Tasks:All` |
| Change who sees it | Owner, manager of the project, `Tasks:All` |
| Give it to others | Whoever may change it, with `Assign` |
| Remove it | Owner or manager, with `Delete`, and only from the archive |

## Folders, workflows, templates and own fields

- Folders and categories have no secret names: everybody who opens the tasks reads them. The number of projects in a folder counts only those the reader sees.
- What was changed in a project itself is read by its members, not by those who only look because the project is open to the company: an older name could be from a time when it was closed.
- A copy and a template are made with the rights of the person who makes them. They hold no task that this person does not see, and make nothing that this person could not make by hand. People who cannot open the tasks any more are left out, and their number is told.
- A shared template takes only tasks that its maker could have opened to everybody: tasks of the whole company, their own, and those of projects they manage. A private task goes in only when it was chosen by itself. A template with anything else stays with its owner.
- When a status is taken away, all its tasks move, also private ones that the person at the settings does not see. The refusal and the answer name the status, never a task.
- The fields of a project are known only to those who see the project. Somebody else who sees one of its tasks sees neither the name nor the value, and a filter or an order by it answers as for a field that does not exist.

## What is never told

- A task that does not exist and one that the person may not see give the same answer.
- Names of a project, a section, a milestone or a task above, and the numbers of subtasks, are empty or smaller for whoever may not see them. A filter or an order by them uses the same value, so nothing can be guessed from the order of a list.
- A record of another module needs its own right. A task opens no record, and a record opens no task.
- The audit log names a private task only with its number, and says that something changed, not what.
- `TaskEvents` holds keys. Names are read when somebody looks, with the rights of that moment.

Rights are read for each request, so a right that is taken away ends at the next one.
