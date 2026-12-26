# Checks on staging

Delivered is not verified. A line is ticked only by somebody who did it there, with the day and the version. Staging stands behind a password that only the owner has, so automatic tests on GitHub do not count here.

| Check | Delivered | Verified |
| --- | --- | --- |
| The update ran, `/health` is well, and every older page opens | | |
| On the page of the roles the group "Task management" can be given, and no role has it by itself | | |
| `/tasks`: each number opens a list with as many tasks | | |
| `/tasks/mine`: a new task with Alt+N, completing it and undoing that | | |
| `/tasks/{id}`: changing a field in both layouts, and saving in two windows at once | | |

Each phase adds its lines when it is delivered.

Invented data comes only with the command `demo-data`, which needs the owner's own words.
