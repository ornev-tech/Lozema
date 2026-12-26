# Approvals and stand-ins

`Modules/Approvals` asks, decides and remembers for anything in the application. It knows no tasks. `Modules/Tasks/Approvals` makes tasks something that can be approved. Tables: `M202612241820_Approvals.cs`.

## How it goes

1. Somebody who may change the task asks one to twenty people, in order or all at once, with a note.
2. Each of them approves, rejects, or asks for changes. The last two need a reason and end the whole approval at once.
3. When everybody has approved, the approval holds. A status with "needs an approval" can be chosen only then, by whatever way a task changes: a page, the board, many at once, a rule.
4. When the finished task is opened again, the approval is used up and stays in the history. The next completion needs a new one.

At most one approval of a thing waits at a time. The person who asked, or whoever may change the task, takes it back. A task that is archived, completed or cancelled no longer waits for an answer.

## Who decides

All of these are asked again at the moment of the decision:

- The person has `Tasks:Approve`.
- They see the task. Whoever does not is made a reviewer when they are asked, and this needs `Tasks:Assign`. A private task is never opened that way.
- The step is theirs, or they stand in today for the person it belongs to.
- With separated duties, which is on until the company turns it off: neither the one who asks nor the people the task is assigned to decide, and nobody decides twice in one approval, not even for somebody else.

A decision can be handed over for good by the person it belongs to. The history names who decided, for whom, and who handed it over.

## Stand-ins

A person names somebody who decides for them from one day to another, both included, in their own time zone. It begins and ends by itself. The stand-in gets no right and sees nothing new: without the right to approve, or without seeing the task, they cannot decide.

## Services: `/Services/Approvals/Approval/…`

All of them, stand-ins too, are refused with `AccessDenied` to whoever has no right to see any kind of thing that can be approved. For tasks that is `Tasks:View`.

| Service | Asks for | Answers |
| --- | --- | --- |
| `List` | `Subject` such as `task`, `SubjectId` | `Approvals` with their steps, `MayAsk` |
| `People` | The same | Who can be asked |
| `Ask` | `RequestId`, `Subject`, `SubjectId`, `UserIds`, `InOrder`, `Note` | As `List`. The same `RequestId` again asks once |
| `Decide` | `ApprovalId`, `Position`, `Decision`, `Comment` | |
| `Pass` | `ApprovalId`, `Position`, `UserId` | |
| `Withdraw` | `ApprovalId` | |
| `Waiting` | | What the person can decide now, for themselves and as a stand-in |
| `StandIns`, `AddStandIn`, `RemoveStandIn` | `StandInUserId`, `FromDate`, `ToDate`, `TimeZone` | Own stand-ins, and for whom the person stands in |
| `Policy`, `SetPolicy` | `SeparateDuties`. Needs `Settings:System` | The same |

Codes: `AlreadyAsked`, `AlreadyDecided`, `AlreadyEnded`, `NotYourTurn`, `CannotApprove`, `OwnWork`, `SamePerson`, `CommentNeeded`, `PeopleNeeded`, `CannotSee`, `WrongDays`, `Overlap`, `TooManyStandIns`, and `ApprovalNeeded` from the task.

## For another module

Write one class for `IApprovalSubject` and register it: the key and the name of the thing, the right to approve, who sees it, who may ask, who did the work, and what to do when something was decided. `TaskApprovalSubject` is an example of about sixty lines. The state that still holds is `ApprovalDesk.StateOf(connection, key, id)`.
