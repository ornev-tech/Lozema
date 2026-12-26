# Notices and reminders

Services of `Modules/Tasks/Notices` and `Modules/Tasks/Reminders`, tables of `M202612241810_TaskNotices.cs` and `M202612241840_TaskZones.cs`. The bell, its page, the choice of kinds and the email are those of the whole application (`Modules/Notices`).

## Who hears what

| Kind | Who |
| --- | --- |
| `TaskAssigned`, `TaskReview` | The person who gets the task, or is asked to review it |
| `TaskMentioned` | The person who is named in a comment, also when a later change names them |
| `TaskCommented` | Everybody whom the task concerns, and whoever wrote in the same thread |
| `TaskCompleted`, `TaskReopened`, `TaskStatus`, `TaskPriority`, `TaskDue`, `TaskUnblocked` | Owner, assigned people, reviewers and followers |
| `TaskProject` | Whoever is named in a project for the first time. Members of a team that joins are not told |
| `TaskDueSoon`, `TaskOverdue` | The people who work on the task, or its owner when there are none |
| `TaskEscalated` | The manager of the project, after the number of days that the company chose. Off at first |
| `TaskReminder` | Whoever set the reminder |
| `TaskDaily`, `TaskWeekly` | Whoever wants a summary |

- Nobody is told about what they did themselves.
- One change tells a person once, with what concerns them most: assigned, review, reopened, completed, status, free to begin, priority, due day.
- Only people who see the task are told. A notice keeps the number of the task and no title; the title is read when the notice is, with the rights of that moment. Whoever has lost the task sees neither the notice nor its number in the count. The same holds for a letter.
- A muted task is silent except for an assignment, a review, a mention and own reminders.
- A notice and the change that caused it stand in one transaction.

## The clock

- A task with a time is due at that moment. A task with only a day is due on the morning of that day where the person is. Every task is overdue on the morning after.
- A person sets the zone, the morning, how long before they want to know, after how many days an overdue task is named again, summaries and quiet hours. Without a choice: 08:00, on the day itself, overdue once, no summary, no quiet hours.
- The zone of a person is the one they chose, or else where their device was when they last opened a page of the tasks, or else that of the company, or else Africa/Cairo.
- Own reminders are so many minutes before or after the task is due, or a moment, which can come again after some days. Putting off is a new moment. Up to ten for each task.
- What comes in quiet hours waits, in a table of its own, and arrives together when they end, by email as one letter. A reminder that somebody set for themselves does not wait.
- More than five overdue tasks on one morning become one summary.
- The job `task-reminders` looks once a minute at the time since its last look. The mark of how far it came moves in the transaction of the notices and under a lock, so two servers, or a run that fails, remind once. After a stop of more than a day only the last day is made up.

## Services

| Service | Asks for | Answers |
| --- | --- | --- |
| `Notice/Settings`, `Notice/SaveSettings` | `Settings` | `Settings` of the person (`TimeZone` is null when they leave it to the device), `ZoneNow`, `CompanyZone`, `EscalateAfter` of the company, `MaySetCompany` |
| `Notice/SetEscalation` | `Days`, or null for never. Needs `Tasks:Settings` | The same |
| `Notice/SetCompanyZone` | `TimeZone`. Needs `Tasks:Settings` | The same |
| `Notice/See` | `TimeZone` of the device | |
| `Notice/Mute` | `TaskId`, `Mute` | |
| `Reminder/List` | `TaskId` | Own `Reminders`, `IsMuted` |
| `Reminder/Add` | `TaskId`, `Reminder` with `MinutesBefore`, or `NextDate` with `RepeatDays` | The same |
| `Reminder/Remove` | `ReminderId` | |

Codes: `WrongTime`, `WrongQuiet`, `WrongReminder`, `WrongDays`, `TooManyReminders`, `InvalidTimeZone`.

## For another module

A notice about something that not everybody may read names an `INoticeSubject`: a key and one expression that gives the name for a person, or nothing. `TaskSubject` is an example.

## Not there

- A letter that the job writes has no link, because no address of the server is set anywhere.
- No push notice on a phone, and no message through another service.
