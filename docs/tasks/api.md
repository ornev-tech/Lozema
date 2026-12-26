# Services of the task management

All are `POST` with JSON under `/Services/Tasks/`, need a session, the key against forged requests, and `Tasks:View`. They are the services of the pages, not a public interface for programs outside. The shapes are the classes in `Modules/Tasks/**/…Endpoint.cs`.

An answer without an error has the fields below. A refusal has `Error.Code`, `Error.Message` in the language of the person, and `Error.Arguments` with the name of the field when there is one.

## Tasks: `Task/…`

| Service | Asks for | Answers |
| --- | --- | --- |
| `List` | The usual list request (`Take`, `Skip`, `Sort`, `ContainsText`, `EqualityFilter`, `Criteria`, `TimeZone`) and `Filter` | `Entities`, `TotalCount`, `People` with the name of each number in the lists. At most 1,000 rows |
| `Retrieve` | `TaskId` | `Entity`, `Rights`, `People`, `Records` that the person may see |
| `Create` | `RequestId`, `Entity`, `Records` | `TaskId`. The same `RequestId` again gives the same task |
| `Update` | `TaskId`, `Version`, `Entity` with only the changed fields | `TaskId` |
| `UpdateMany` | `TaskIds`, `Entity` | `Failed` |
| `Move` | `Move`: `TaskId`, `StatusId` with `Version`, `AfterId` or `BeforeId` | `TaskId` |
| `Archive`, `Restore`, `Delete` | `TaskIds` | `Failed` |
| `Follow` | `TaskId`, `Follow` | |
| `History` | `TaskId`, `Before` | 50 `Events`, the newest first, and `People` |
| `Count` | `TimeZone` | The numbers beside the views of "My tasks" |
| `Link`, `Unlink` | `TaskId`, `RecordType`, `RecordId` | |
| `People` | | Everybody a task can be given to |
| `Export` | The list request | An Excel file. Needs `Tasks:Export` |

`Filter`:

| Field | Values |
| --- | --- |
| `Scope` | `assigned`, `created`, `delegated`, `watching`, `reviewing`, `teams`, seen from the signed-in person |
| `Due` | `overdue`, `today`, `tomorrow`, `week`, `upcoming`, `none`, in the zone of the reader. `week` is today and the six days after it |
| `Open` | True for what is to do, false for completed and cancelled |
| `Archived` | Without it the archive is left out, true shows only the archive |
| `TopOnly` | Without subtasks |
| `PersonId`, `Tags`, `RecordType` with `RecordId` | |

Only named fields of `Entity` are written, so a field that is sent as `null` is emptied and a field that is missing stays. `AssigneeIds`, `ReviewerIds`, `FollowerIds` and `Tags` replace the whole list. Fields that follow from others are refused.

A change of several tasks takes up to 200. Each stands for itself: `Failed` has `TaskId`, `ErrorCode`, `Message`, and `Title` only when the person sees the task.

## Projects, teams, workflows

| Service | Asks for | Answers |
| --- | --- | --- |
| `Project/List` | List request, `Archived` | Projects that the person sees, with tasks and completed tasks as far as they see those |
| `Project/Retrieve` | `ProjectId` | `Entity`, `MayManage`, `MayAddTasks` |
| `Project/Create`, `Project/Update` | As for tasks | `ProjectId` |
| `Project/Archive`, `Project/Restore` | `ProjectId` | `ProjectId` |
| `Project/Copy` | `RequestId`, `ProjectId`, `Entity` with `Code`, `Name` and what is different, `WithTasks`, `WithPeople` | `ProjectId`, `PeopleLeftOut` |
| `Project/SetWorkflow` | `ProjectId`, `Version`, `WorkflowId`, `Replace` with the new status for each old one | `ProjectId` |
| `Project/Link`, `Project/Unlink` | `ProjectId`, `RecordType`, `RecordId` | |
| `Project/Changes` | `ProjectId`, `Before`. Members only | 50 `Changes` of the project itself, from the audit log |
| `Project/TaskEvents` | `ProjectId`, `Before` | 50 `Events` of the tasks that the reader sees, with `People` |
| `ProjectFolder/List`, `Save`, `Delete`, `Sort` | `FolderId`, `Name`, or `FolderIds` in their new order. Changes need `Tasks:Projects` | All `Folders` |
| `Team/List`, `Team/Retrieve` | | Teams |
| `Team/Save` | `TeamId` for a change, `Version`, `Entity`. Needs `Tasks:Teams` | `Entity` |
| `Team/Work` | `TeamId`, `TimeZone` | Open and overdue tasks of each member, in the order of their names, as far as the reader sees them |
| `Workflow/List` | | Workflows with statuses, steps and `Reopen` |
| `Workflow/Save` | `WorkflowId` for a change, `Version`, `Entity`, `Replace`. Needs `Tasks:Settings` | All `Workflows`, `SavedId` |
| `Workflow/Delete`, `Workflow/MakeDefault` | `WorkflowId`, `Replace` | All `Workflows` |
| `Category/List`, `Save`, `Delete` | `CategoryId`, names, `ReplaceId` for the tasks of a deleted one | All `Categories` |

`Project/List` also takes `Filter` with `Mine`, `TeamId` and `Tags`, and counts overdue tasks when the request has a `TimeZone`.

`Workflow/Save` takes the whole workflow. Each status has a `Key`, a word of the page, by which `Steps` (`From`, `To`, `Needs`) and `Replace` name it, because a new status has no number yet. A status that is missing is taken away. If it has tasks, `Replace` says for its number the `Key` of the status that takes them.

`Sections` and `Milestones` of a project replace the whole list. One with an `Id` keeps its tasks; one that is missing is removed and its tasks stay in the project.

## Templates: `Template/…`

| Service | Asks for | Answers |
| --- | --- | --- |
| `List` | | `Templates`: own ones and shared ones. `MayShare` |
| `Retrieve` | `TemplateId` | `Entity`, `Content`, `People` |
| `Create`, `Update` | `RequestId` for a new one, `TemplateId` and `Version` for a change, `Entity`: `Kind`, `Name`, `Note`, `IsShared`, `Content` | `TemplateId` |
| `Take` | `RequestId`, `TaskId` or `ProjectId`, `Name`, `IsShared`, `WithTasks`, `WithPeople` | `TemplateId`, `TasksLeftOut` |
| `Use` | `RequestId`, `TemplateId`, `StartDate`, and `Task` or `Project` with what the person chose. A template of a project needs `Project` with `Code` and `Name` | `Kind`, `Id`, `PeopleLeftOut` |
| `Delete` | `TemplateId` | |

`Content` holds `Tasks` (the first is the task, the others are under it) or `Project`. The shapes are in `Templates/TaskPlan.cs`. Days are distances from `StartDate`; without a `StartDate` the new tasks have none.

## Own fields: `Field/…`

| Service | Asks for | Answers |
| --- | --- | --- |
| `List` | `WithInactive` | `Fields` of the company and of the projects that the reader sees, with `Choices` |
| `Save`, `Delete`, `Sort` | `FieldId`, `Version`, `Entity`, or `ProjectId` and `FieldIds` | All `Fields`, `SavedId` |
| `OfTask` | `TaskId` | The `Fields` that this task has, `Values`, `People` |
| `SetValues` | `TaskId`, `Version`, `Values` by the number of the field | The same |

A value in JSON is a text, a number, a day as `2027-01-31`, true or false, or the number of a choice or person. `null` empties the field.

Every answer with tasks has `OwnValues`: by the number of the task, then of the field. A list is filtered with `Filter.Fields`, each with `FieldId`, `Operator` and `Value`, and ordered by `Own:12`:

| Kind | Operators |
| --- | --- |
| `text` | `contains`, `is`, `empty`, `filled` |
| `number`, `date` | `is`, `from`, `to`, `empty`, `filled` |
| `choice`, `person`, `yesno` | `is` with one value or a list, `empty`, `filled` |

## Codes of refusals

| Code | Means |
| --- | --- |
| `EntityNotFound` | It does not exist, or the person may not see it |
| `AccessDenied` | It is seen and may not be changed, or a right is missing |
| `ConcurrencyConflict` | Somebody changed it since. Read it again and show both values |
| `IsArchived`, `ProjectIsArchived` | It has to be restored first |
| `WrongStatus`, `WrongStep`, `StepNeeds` | The workflow does not allow it. `StepNeeds` names the fields |
| `Circle`, `TooDeep`, `FollowsParent`, `HasSubtasks` | The tree of subtasks |
| `OnlyArchived` | Only an archived task can be removed |
| `WorkflowInUse` | The project has tasks: use `Project/SetWorkflow`. Or a project uses the workflow, so it cannot be deleted |
| `StatusInUse`, `MeaningStays`, `DefaultStays` | The status has tasks and needs another in its place, or keeps its meaning. The default workflow stays until another is the default |
| `FieldInUse`, `ChoiceInUse`, `KindStays` | Values would be lost |
| `NoSuchField`, `WrongKind` | The task does not have the field, or the value is not of its kind |
| `TemplateStaysOwn` | It was taken from tasks that its maker may not show to others |
| `NotAMember`, `NotInTeam` | The person sees the project or team and does not belong to it |
| `PrivateStays`, `PersonalStays`, `SharedTasks` | It has to be shared, or made private, first |
| `PersonCannotOpen`, `NoSuchPerson` | The person cannot get a task |
| `BoardChanged` | The neighbour card is gone. Load the column again |
| `NoSuchRecord` | Unknown kind, missing record, or no right to it |

The others name a wrong field: `TitleNeeded`, `NameNeeded`, `NameTaken`, `CodeTaken`, `WrongCode`, `WrongDates`, `WrongTime`, `WrongValue`, `NotInProject`, `NoSuchProject`, `NoSuchTeam`, `NoSuchMember`, `TooMany`, `TooManyTags`, `TooManyRecords`, `TooManyTasks`, `TooManyFields`, `WrongStatuses`, `WrongReplacement`, `WrongOrder`, `WrongContent`, `EmptyTemplate`, `ChoicesNeeded`, `InvalidFilter`.

## Personal marks, `Services/Tasks/Mark/…`

They change no task and no version. A task that the person may not see answers `EntityNotFound`.

| Method | Request | What happens |
| --- | --- | --- |
| `Favorite`, `Mute` | `TaskId`, `On` | Set or taken away for the signed-in person |
| `Seen` | `TaskId` | Remembers the moment, for "last seen" |
| `Arrange` | `TaskIds`, at most 200 | The own order. Tasks that the person may not see are left out |

## What the forms offer

| Method | Request | Answer |
| --- | --- | --- |
| `Services/Tasks/Quick/Form` | nothing | Words, projects and people for the form that opens over every page. Needs the right to create |
| `Services/Tasks/Choices/List` | `ProjectId`, may be missing | Projects in which the person may work, sections and milestones of the project, teams, categories and people. A project that the person may not see gives empty lists |
