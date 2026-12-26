# How many rows the lists carry

Measured on 2026-12-25 in Chromium without a window, on a cloud machine with four cores. Each number is the middle one of three runs. Rows from a server and rows that the page holds are measured apart, because they fail in different ways.

- **Desktop** is 1280 x 900.
- **Phone** is a window of 390 x 844 whose processor is made four times slower. That plays a phone of the middle class; it is no phone. No real device was measured.

## In short

| Records | From a server | All of them in the page |
| --- | --- | --- |
| 10,000 | Quick on both screens | Quick on both screens |
| 100,000 | Quick on both screens | Good on a desktop. On a phone a sort takes 0.7 seconds and the first search 0.8 |
| 500,000 | Quick on both screens | A desktop waits 1 second for a sort and 0.8 for the first search. Not for phones: 5 and 2.4 seconds |
| 1,000,000 | Quick. A word that fits very many records takes half a second, on a phone 0.9 | It works, but a desktop waits 2.1 and 1.2 seconds, a phone 11 and 4.3, and the page stands still meanwhile |

So a list asks its server from a few thousand records on. Local data is for what is small by nature, such as warehouses and categories.

## Records from a real server

The products page of the application, with its own service and PostgreSQL on the same machine, so without the way through a network. A person waits the first number, in milliseconds: from the press until the new rows stand there, which includes the moment that the search waits for the next letter. In brackets is the part of the server and the database.

```sh
node tests/budgets/grid-server-limits.mjs
```

The top of that file says what it needs. It writes up to a million products into a database made for it, and refuses every other one.

Desktop:

| Action | 10,000 | 100,000 | 500,000 | 1,000,000 |
| --- | --- | --- | --- | --- |
| Opening the page | 221 (9) | 208 (14) | 241 (27) | 229 (34) |
| By price | 96 (10) | 96 (13) | 110 (29) | 141 (36) |
| By name | 109 (10) | 100 (15) | 111 (24) | 121 (32) |
| By stock | 114 (12) | 95 (14) | 120 (29) | 118 (32) |
| Searching a word that one of eight has | 239 (13) | 212 (28) | 390 (143) | 457 (270) |
| Searching one code | 207 (11) | 188 (9) | 192 (14) | 190 (12) |
| A filter that one of five fits | 218 (14) | 210 (23) | 276 (51) | 413 (187) |
| The last page | 127 (10) | 136 (24) | 236 (78) | 316 (181) |

Phone:

| Action | 10,000 | 100,000 | 500,000 | 1,000,000 |
| --- | --- | --- | --- | --- |
| Opening the page | 706 (11) | 580 (13) | 682 (30) | 583 (39) |
| Searching a word that one of eight has | 637 (12) | 596 (27) | 865 (135) | 899 (267) |
| Searching one code | 634 (9) | 588 (11) | 726 (16) | 627 (14) |
| A filter that one of five fits | 617 (12) | 575 (25) | 686 (64) | 787 (211) |
| The last page | 205 (9) | 235 (24) | 305 (68) | 418 (183) |

- The page holds 100 rows at most, so its memory does not grow with the records.
- The last page is slower than the first: the database passes over all records before it. The same holds for a word that very many records have, because they are counted.
- One person asked at a time. How many people a server carries is another question, and was not measured here.

## All records in the page

The lists of the component library (`DataGrid` with local data): every row is in the page, without pages. Making and loading the records is not in these numbers; a million of them would be hundreds of megabytes to send.

```sh
node build/build.mjs && node tests/budgets/grid-limits.mjs
```

Desktop:

| Rows | Sort, ms | First search, ms | Next search, ms | Scroll, ms per frame | Longest frame, ms | Memory, MB |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 9 | 287 | 273 | 17.6 | 27.2 | 6 |
| 10,000 | 29 | 296 | 270 | 20.1 | 30.7 | 8 |
| 100,000 | 161 | 395 | 281 | 21.2 | 23.6 | 24 |
| 500,000 | 1,002 | 765 | 295 | 18.7 | 21.4 | 98 |
| 1,000,000 | 2,146 | 1,198 | 312 | 19.6 | 23.3 | 189 |

Phone:

| Rows | Sort, ms | First search, ms | Next search, ms | Scroll, ms per frame | Longest frame, ms | Memory, MB |
| --- | --- | --- | --- | --- | --- | --- |
| 200 | 25 | 350 | 303 | 42.3 | 77.1 | 6 |
| 10,000 | 114 | 403 | 305 | 43.9 | 53.1 | 8 |
| 100,000 | 720 | 783 | 363 | 54 | 64.3 | 24 |
| 500,000 | 5,072 | 2,352 | 429 | 44.1 | 74.1 | 98 |
| 1,000,000 | 11,365 | 4,324 | 500 | 44 | 56.7 | 189 |

- **Search** starts with the last letter, and 250 ms of it is the wait for the next one. The first search reads the text of every record once, later ones use that again. In Firefox that first search of 100,000 records took 3 to 4 seconds until 2026-12-25, and 0.4 since: it no longer keeps for each letter where it came from.
- **Scroll** is the time between two pictures that 95 of 100 stay below, at 240 pixels for each picture. 16.7 ms is the least on this screen. It hardly grows with the rows, because only those in sight are in the page (about 850 elements on a desktop, 370 on a phone).
- **The last row was reached in every run.** Browsers limit the height of a page, and the framework goes over that limit in steps.
- **Memory** is what the whole page of the example uses after cleaning up.
- Sorting and the first search happen in one piece: until they end the page does not answer.

## Cards, and loading while scrolling

The server of these two is played in the page and waits 250 ms before each answer, which is in the numbers.

| List | Rows | Sort, ms | First search, ms | Next search, ms | Scroll, ms per frame | Longest frame, ms | Memory, MB |
| --- | --- | --- | --- | --- | --- | --- | --- |
| cards, desktop | 200 | - | - | - | 16.9 | 17 | 7 |
| endless, desktop | 100,000 | 300 | 950 | 542 | 18 | 29.8 | 28 |
| endless, phone | 100,000 | 370 | 2,281 | 634 | 30.7 | 68.1 | 28 |

- **cards**: 100 cards of one page, all of them drawn (3,236 elements).
- **endless**: 100,000 results, of which 200 at a time are loaded.

## What follows

| Rows | Advice |
| --- | --- |
| up to 100 | `SimpleTable`, or `DataGrid` when columns are arranged or many rows are chosen |
| up to about 10,000 | `DataGrid` with local data (`@lozema/bridge/list-local`) is quick in every measured action, also on the played phone |
| up to about 100,000 | Local data still works on a desktop. On phones ask the server |
| more | Pages from the server |
| cards | At most a page of 100: every card is drawn |

## Not measured

- Real phones and tablets, and slow desktop computers.
- Firefox and Safari's engine, apart from the first search in Firefox above. The tests of the lists run there.
- The way through a network, and many people at once.
