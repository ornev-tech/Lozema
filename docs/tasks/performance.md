# Speed of the task management

**Nothing here has been measured yet.** These budgets were written on 2026-12-24, before the first measurement (TM-19). A budget is not raised because a measurement misses it; a miss is repaired or named in [limitations.md](limitations.md).

## Budgets

Time of the server for one request, measured at the service, 95 of 100 requests. A person with ordinary rights, 50 projects and 10 teams, and an administrator, each apart.

| Request | 10,000 and 100,000 tasks | 500,000 and 1,000,000 tasks |
| --- | --- | --- |
| List, 50 rows, any filter and order of the page | 100 ms | 300 ms |
| Search with words or `T-1042` | 200 ms | 500 ms |
| Counts of "My tasks" | 100 ms | 300 ms |
| Board, first cards of all columns with totals | 250 ms | 500 ms |
| One task with everything the panel shows | 100 ms | 100 ms |
| Create, change, move | 100 ms | 150 ms |
| 200 tasks at once | 2 s | 3 s |
| One part of the dashboard | 250 ms | 1 s |
| One report over a year | 1 s | 3 s |
| Timeline, 500 rows | 300 ms | 500 ms |

The middle of all requests stays below half of these, and 99 of 100 below twice.

| In the browser | Budget |
| --- | --- |
| Largest content of a page, 390 by 844, as in [ACCESSIBILITY-AND-SPEED.md](../ACCESSIBILITY-AND-SPEED.md) | 2,500 ms |
| Movement of the layout | 0.1 |
| Answer to a press, slowed to a weak phone | 200 ms |
| Board with 8 columns and 400 cards ready | 500 ms |
| Timeline with 500 rows ready | 500 ms |
| Longest single piece of work while dragging | 50 ms |
| Scripts of a page | 102,400 bytes |
| Styles of a page | 30 KB |
| Growth of memory after 50 tasks were opened and closed | 10 MB |

Questions to the database: at most 12 for a request, and the same number for 1 row and for 100.

## Conditions

Every measurement names processor, memory, disk, PostgreSQL and its settings, the number of tasks, how many people ask at once, and the first request after a start apart from the others. The data is invented, the same each time, and stands in a database of its own. The program refuses any other. It never runs against staging or production.
