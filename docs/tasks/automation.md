# Automation

Rules that people write themselves: when something happens to a task, and conditions hold, do these things. Code: `Modules/Tasks/Automation`. Tables: `M202612241830_TaskRules.cs`. Right: `Tasks:Automate`.

## A rule

- **One trigger**: task added, status changed, assigned, priority changed, due date comes close (0 to 30 days before), overdue, completed, approval asked for, approval rejected, what it waited for is finished, subtask completed. For the last one the rule works on the task above.
- **Up to ten conditions**, which hold together: project, status category, priority, kind, category, owner, assignee, team, tag. One of several values is enough, no value means "has none", and each can be turned round.
- **One to ten actions**, in order: assign, change the status, change the priority, set the due date, add followers, add a task, add a subtask, comment, internal notice, ask for approval. `{title}` and `{number}` in a text are those of the task.

There is no script, no letter to the outside and no call to another server.

## How it runs

1. `TaskRuleListener` writes a run down in the transaction of the change. The change is not slower for it, and a rule that fails cannot stop it.
2. The job `task-rules` looks once a minute. It also finds what became due: on the morning of the owner of the rule, or at the moment when the task has a time.
3. `TaskRuleRunner` carries out each run in a transaction of its own, together with the note that it is done. All its actions happen, or none.

| Danger | What stops it |
| --- | --- |
| Twice after a restart | The run and its note are one transaction. An event or a due date starts a rule once (`UQ_TaskRuleRuns_Key`) |
| A circle | Each run knows the rules behind it. A rule that is among them does not run again |
| A long chain | It ends after 5 rules |
| Too much at once | 200 runs an hour for a rule, the rest waits. More than 1,000 waiting turn the rule off |
| A rule that never works | 10 refusals in a row turn it off, and its owner gets a notice |
| Faults such as two changes that wait for each other | Up to 5 tries, later each time |
| Working through the past | A rule sees only what happens after it was turned on or changed, and at most 7 days back when the server stood still |

## Whose rights

A rule acts as its owner, with the rights they have at that moment, through the same `TaskDesk`, `TaskComments` and `ApprovalDesk` as a page. What the owner may not do is refused. A task that the owner does not see starts nothing, and runs with a task that the reader does not see are in no history, no count and no last run. Without `Tasks:Automate`, or when the account is closed, the rule is turned off.

Only the owner changes a rule or turns it on. Whoever has `Tasks:All` sees all rules, turns them off and removes them. Every change of a rule is in the audit log of its owner's account. The history of a task says which rule acted (`ruleActed`), and a comment says that a rule wrote it.

## Services: `/Services/Tasks/Rule/…`

| Service | Asks for | Answers |
| --- | --- | --- |
| `List`, `Retrieve` | `RuleId` for one | Rules, with `MayEdit`, `StopReason`, the last run |
| `Templates` | | Six ready rules for the editor |
| `Save` | `RequestId` for a new one, `RuleId` and `Version` for a change, `Rule` | `RuleId` |
| `Switch`, `Remove` | `RuleId`, `IsOn` | |
| `Try` | `TaskId`, `Rule` as it is in the editor | `Holds`, and for each action whether it would work. Everything is taken back |
| `Runs` | `RuleId`, `Before` | 50 runs, the newest first. Kept for 90 days |

Codes: `NameNeeded`, `TriggerNeeded`, `WrongCondition`, `WrongAction`, `ActionsNeeded`, `TooManyConditions`, `TooManyRules` (50 for a person), and in the history also `Circle`, `TooDeep`, `NoLonger`, `NobodyFound`, `NoSuchStatus`, `Technical`.
