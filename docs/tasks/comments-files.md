# Comments and files

Services of `Modules/Tasks/Comments` and `Modules/Tasks/Files`, tables of `M202612241800_TaskComments.cs`. The answers and refusals work as in [api.md](api.md).

## Rights

| Right | Allows |
| --- | --- |
| `Tasks:Comment` | Writing comments, reacting and adding files on every task the person sees. Without it they only read |
| `Tasks:InternalNotes` | Reading and writing internal notes. Contains `Tasks:Comment` |

| Action | Who |
| --- | --- |
| Read | Whoever sees the task; an internal note only with `Tasks:InternalNotes` as well |
| Change a comment | Only the person who wrote it |
| Remove a comment | The person who wrote it, the owner of the task, a manager of its project, `Tasks:All` |
| Pin a comment | Whoever may change the task, five at most |
| Remove a file | The person who added it, and whoever may change the task |

An archived task, or a task of an archived project, takes no comments, reactions or files. What is there stays readable.

## Services

| Service | Asks for | Answers |
| --- | --- | --- |
| `Comment/List` | `TaskId`, `Before` | The newest 50 `Comments`, the `Pinned` ones, `HasOlder`, `Counts` with what is new for the reader, `Tasks` that are named in the text and that the reader sees |
| `Comment/Add` | `RequestId`, `TaskId`, `Comment` with `Html`, `ParentId`, `IsInternal`, `Mentions`, `FileIds` | `Comment`. The same `RequestId` again gives the same comment |
| `Comment/Edit` | `CommentId`, `Version`, `Html`, `Mentions` | `Comment` |
| `Comment/Remove`, `Comment/Pin`, `Comment/React` | `CommentId` and `Pin`, or `Reaction` with `On` | |
| `Comment/Versions` | `CommentId` | The earlier texts |
| `Comment/MarkRead` | `CommentId` | Everything up to this one is read |
| `Comment/People` | `TaskId` | Who can be mentioned |
| `File/List` | `TaskId`, `WithRemoved` | `Files` |
| `File/Add?taskId=&isDraft=` | One file as `multipart/form-data` | `File`. A draft belongs to a comment that is still being written |
| `File/Remove` | `FileId` | |
| `File/Limits`, `File/SetLimits` | Largest file, most files of a task, kinds. Changing needs `Tasks:Settings` | |

`GET /tasks/files/{id}` saves a file. `GET /tasks/files/{id}/view` shows a picture or a PDF. Both ask the rights at that moment and are never kept by the browser. An address that somebody passes on opens nothing for a person who does not see the task.

| Code | Means |
| --- | --- |
| `TextNeeded` | Nothing is left of the text after cleaning, or it is too long |
| `CannotMention` | The person does not see the comment |
| `IsRemoved` | The comment above has been removed |
| `OnlyFirst` | Answers cannot be pinned, and only five comments can |
| `NoSuchFile` | Not a draft of this person for this task |
| `NoScanner`, `ScannerSilent`, `Virus` | The file was not checked, or something was found |
| `WrongKind`, `FileTooLarge`, `FileEmpty`, `TooManyFiles`, `WrongLimits` | The limits of the files |

## What holds always

- The text is cleaned by `RichText` on the server. Nothing that runs is stored.
- Mentions are keys that the request names, not words in the text. Only somebody who sees the comment can be mentioned, asked by `TaskAccess.WhoSees`. A test compares it with `TaskAccess.SeesTask` for each kind of visibility.
- `T-1042` in a text becomes a link with a title only for readers who see that task.
- An internal note is not in a count, not in the history of the task and not in the list of files for whoever may not read it, and an address of its file answers as if there were none. The audit log says only that a comment was written.
- Removing a comment removes its text, its earlier texts, its reactions and the content of its files at once. A trace stays only when it has answers. Removing a file keeps its name and who removed it.
- How far somebody has read is told only to that person.
- A file is what its bytes say. The ending has to belong to them, the type that the browser claims is not used, and a page, an SVG, a program and a document with macros are refused whatever they are called. A text is always sent as plain text. Content stands in the database, so a backup holds it and no folder of the server serves it.

## The virus scanner

Only pictures are accepted until the server has a scanner. `Files:Scanner` (in the environment `Lozema_Files__Scanner`) is the address of [ClamAV](https://www.clamav.net/), a free program that runs beside the application, such as `127.0.0.1:3310`. A file is checked before it is stored. When the scanner finds something, or gives no answer within 30 seconds, the file is refused and the journal of the server says why. `StreamMaxLength` in `clamd.conf` has to be at least as large as the largest file that is allowed. Another scanner takes the place of this one with a class for `IFileScanner`.

## Not there

- A file that was clean when it came is not checked again when the scanner learns something new.

- Internal notes do not tell the history of the task that they exist, on purpose.
