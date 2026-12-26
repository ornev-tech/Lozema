# How the library site stays quick

The component library loaded one script of 444 KB (compressed) on every page: all components, all examples, the text editor and the theme editor. Since DS-25 each page has a script of its own.

## What a page loads now

| Kind of page | Limit for scripts | Heaviest now | Why this limit |
| --- | ---: | ---: | --- |
| Start, areas, lists | 20,000 | 11,972 | Only the header, the menu and the search are alive |
| Guides | 100,000 | 90,374 | The copy buttons are React components |
| Components | 150,000 | 133,658 | The target of the owner for ordinary pages, with example, playground and its frame |
| Page patterns | 165,000 | 148,540 | The frame holds a whole page of an application |
| Data grid | 175,000 | 152,915 | Without the files of the admin framework (309 KB with their styles), which only the frame loads and which come as the framework ships them |
| Text editor | 290,000 | 261,275 | The editor itself is 142 KB |
| Theme editor, completeness | 150,000 | 126,938 | One tool, no example |
| All components at once | 400,000 | 343,092 | The frame of the theme editor |

Bytes, compressed with gzip. The limits stand in `tests/budgets/library.json`, and `pnpm check:size` fails when a page passes one. It also fails when the page of the button loads the grid, the board, the charts, the text editor or the calendar of events. The 150,000 for ordinary pages came first, from the order of the owner. The others were set from what is left once a page holds only what it shows. A limit is not raised to make a change pass.

## How it works

- `docs/library/site/entries.mjs` writes a starting point for each page: its example, its states, its component and the rare controls of its playground. A new component needs no line there.
- The builder divides whole files among pages. So the build first cuts out of `samples.tsx` what one page shows, and then shares what several pages use. Components come from their own source files and not from the file of the package.
- The page names all its scripts in its head, so the browser asks for them at once.
- The page with every component opens without the large ones, those with `later` in their catalog. It fetches them, 29 KB, as soon as the others stand there, and draws them at the end.
- Code boxes in guides are drawn by the build. They no longer push the text down when the script arrives.
- Styles of a group stand on its pages only. The search loads its list when somebody searches first, as before. Icons come with the core, 10 KB with everything else in it.
- On staging the host compresses the files of the library, which it did not do before. A file whose name or address holds a hash is kept for a year, a font for a week, a page is asked for again each time.

Tried and left out, because it brought nothing: loading the main font early (the first paint of a phone came 200 ms later), and loading the frame of the playground only when it comes near (the browser loaded it at once anyway). The fonts are now the largest part of an ordinary page, 246 KB: Arabic in four weights and Latin in four. Fewer weights would change the approved look, so they stay.

## Before and after

`node tests/budgets/library-speed.mjs`, Chromium, Arabic pages, 24 December 2026, the middle of three visits. Before is develop at 4efc0e34. Both sites were measured one after the other on the same machine, by a server that compresses and keeps files as the staging host does now. So the gain of compression on staging is not in these numbers. The phone is simulated: a processor four times slower, 1.6 Mbit/s, 150 ms. No real device was measured, nor staging itself, whose password this check does not have.

"Ready for a press" is the end of the last task that holds the page for more than 50 ms, or the first paint where there is none. "Moved" is the layout shift, good below 0.1. What a frame inside of the page loads and does counts for the page.

### Sizes, first visit

| Page | Scripts, KB | Styles, KB | Fonts, KB | Page, KB | All, KB |
| --- | ---: | ---: | ---: | ---: | ---: |
| index | 446 → 13 | 33 → 31 | 174 → 174 | 13 → 13 | 666 → 231 |
| guides/react | 446 → 90 | 33 → 31 | 225 → 225 | 16 → 17 | 720 → 363 |
| Button | 446 → 128 | 33 → 31 | 246 → 246 | 21 → 21 | 746 → 426 |
| TextInput | 446 → 123 | 33 → 31 | 246 → 246 | 19 → 19 | 744 → 419 |
| Dialog | 446 → 126 | 33 → 31 | 246 → 246 | 20 → 20 | 745 → 423 |
| LineChart | 446 → 131 | 33 → 31 | 246 → 246 | 20 → 20 | 745 → 428 |
| RichTextEditor | 446 → 262 | 33 → 31 | 246 → 246 | 18 → 18 | 743 → 557 |
| Kanban | 447 → 131 | 34 → 33 | 246 → 246 | 25 → 25 | 751 → 434 |
| DataGrid | 739 → 452 | 125 → 124 | 340 → 340 | 25 → 26 | 1230 → 943 |
| theme-editor | 446 → 455 | 33 → 39 | 194 → 194 | 13 → 13 | 719 → 733 |
| coverage | 446 → 98 | 33 → 31 | 246 → 246 | 23 → 23 | 747 → 398 |

### Phone, first visit

| Page | First paint, ms | Largest paint, ms | Ready for a press, ms | Blocked, ms | Scripts ran, ms | Layout and style, ms | Moved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| index | 808 → 768 | 808 → 768 | 4090 → 768 | 104 → 0 | 151 → 23 | 309 → 210 | 0.004 → 0.004 |
| guides/react | 852 → 884 | 4388 → 884 | 4278 → 1068 | 110 → 4 | 212 → 108 | 489 → 400 | 0.233 → 0.001 |
| Button | 720 → 740 | 4160 → 2360 | 5442 → 3228 | 296 → 129 | 456 → 336 | 723 → 616 | 0.000 → 0.000 |
| TextInput | 728 → 768 | 4112 → 2516 | 5234 → 3230 | 196 → 287 | 393 → 500 | 640 → 657 | 0.000 → 0.000 |
| Dialog | 736 → 780 | 4032 → 2316 | 5368 → 2477 | 172 → 66 | 396 → 316 | 689 → 501 | 0.000 → 0.000 |
| LineChart | 736 → 724 | 4500 → 2804 | 5659 → 3535 | 785 → 702 | 610 → 530 | 889 → 765 | 0.001 → 0.001 |
| RichTextEditor | 724 → 848 | 4108 → 2888 | 5393 → 3788 | 642 → 338 | 876 → 568 | 541 → 528 | 0.100 → 0.100 |
| Kanban | 712 → 768 | 4004 → 2320 | 5641 → 3417 | 288 → 198 | 604 → 473 | 716 → 629 | 0.000 → 0.000 |
| DataGrid | 696 → 772 | 3996 → 2312 | 8385 → 7081 | 406 → 329 | 647 → 619 | 1102 → 1223 | 0.000 → 0.000 |
| theme-editor | 708 → 736 | 4212 → 2600 | 6110 → 6323 | 1334 → 1377 | 1385 → 1475 | 446 → 487 | 0.002 → 0.002 |
| coverage | 688 → 716 | 3972 → 2120 | 3777 → 1970 | 108 → 135 | 207 → 257 | 511 → 668 | 0.003 → 0.003 |

### Phone, second visit

| Page | First paint, ms | Largest paint, ms | Ready for a press, ms | Blocked, ms | Scripts ran, ms | Layout and style, ms | Moved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| index | 540 → 316 | 540 → 388 | 853 → 316 | 68 → 0 | 114 → 16 | 216 → 171 | 0.000 → 0.000 |
| guides/react | 616 → 464 | 1076 → 464 | 975 → 596 | 110 → 13 | 195 → 119 | 306 → 260 | 0.000 → 0.000 |
| Button | 476 → 368 | 1208 → 876 | 2002 → 922 | 307 → 122 | 442 → 321 | 466 → 413 | 0.001 → 0.000 |
| TextInput | 492 → 344 | 1388 → 816 | 2226 → 977 | 360 → 122 | 540 → 337 | 514 → 364 | 0.000 → 0.000 |
| Dialog | 488 → 340 | 1192 → 768 | 1782 → 954 | 208 → 84 | 434 → 318 | 385 → 381 | 0.000 → 0.000 |
| LineChart | 484 → 336 | 1616 → 1252 | 2211 → 1240 | 809 → 716 | 635 → 524 | 564 → 551 | 0.000 → 0.000 |
| RichTextEditor | 488 → 380 | 1096 → 764 | 1962 → 1280 | 449 → 355 | 655 → 595 | 405 → 417 | 0.049 → 0.049 |
| Kanban | 472 → 352 | 1148 → 868 | 1915 → 1438 | 285 → 266 | 558 → 545 | 426 → 444 | 0.000 → 0.000 |
| DataGrid | 452 → 328 | 1104 → 748 | 3214 → 2710 | 476 → 429 | 708 → 619 | 815 → 799 | 0.000 → 0.000 |
| theme-editor | 452 → 340 | 1324 → 1068 | 2951 → 2793 | 1317 → 1557 | 1326 → 1676 | 440 → 408 | 0.002 → 0.002 |
| coverage | 464 → 336 | 1048 → 760 | 843 → 514 | 106 → 54 | 204 → 159 | 314 → 351 | 0.000 → 0.000 |

### Desktop, first visit

| Page | First paint, ms | Largest paint, ms | Ready for a press, ms | Blocked, ms | Scripts ran, ms | Layout and style, ms | Moved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| index | 112 → 80 | 112 → 80 | 112 → 80 | 0 → 0 | 26 → 6 | 61 → 49 | 0.001 → 0.001 |
| guides/react | 148 → 116 | 228 → 116 | 148 → 116 | 0 → 0 | 38 → 23 | 112 → 79 | 0.394 → 0.003 |
| Button | 64 → 68 | 216 → 192 | 64 → 68 | 0 → 0 | 88 → 71 | 114 → 111 | 0.000 → 0.000 |
| TextInput | 104 → 88 | 264 → 228 | 112 → 88 | 0 → 0 | 100 → 86 | 131 → 116 | 0.000 → 0.000 |
| Dialog | 88 → 84 | 204 → 176 | 88 → 84 | 0 → 0 | 86 → 70 | 94 → 80 | 0.000 → 0.000 |
| LineChart | 80 → 80 | 312 → 256 | 281 → 229 | 103 → 84 | 150 → 115 | 143 → 128 | 0.002 → 0.002 |
| RichTextEditor | 80 → 112 | 196 → 192 | 274 → 239 | 20 → 8 | 162 → 123 | 118 → 105 | 0.077 → 0.077 |
| Kanban | 72 → 100 | 204 → 196 | 72 → 100 | 0 → 0 | 112 → 97 | 109 → 106 | 0.000 → 0.000 |
| DataGrid | 76 → 116 | 184 → 204 | 448 → 495 | 1 → 1 | 142 → 149 | 172 → 202 | 0.000 → 0.000 |
| theme-editor | 60 → 72 | 244 → 256 | 474 → 527 | 160 → 172 | 295 → 300 | 118 → 140 | 0.002 → 0.002 |
| coverage | 64 → 68 | 172 → 160 | 64 → 68 | 0 → 0 | 47 → 41 | 75 → 77 | 0.000 → 0.000 |

### Desktop, second visit

| Page | First paint, ms | Largest paint, ms | Ready for a press, ms | Blocked, ms | Scripts ran, ms | Layout and style, ms | Moved |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| index | 108 → 72 | 108 → 72 | 108 → 72 | 0 → 0 | 25 → 4 | 70 → 44 | 0.001 → 0.001 |
| guides/react | 120 → 128 | 176 → 128 | 120 → 128 | 0 → 0 | 37 → 26 | 96 → 91 | 0.401 → 0.005 |
| Button | 68 → 68 | 204 → 164 | 68 → 68 | 0 → 0 | 93 → 65 | 114 → 99 | 0.000 → 0.000 |
| TextInput | 80 → 76 | 204 → 180 | 80 → 76 | 0 → 0 | 91 → 67 | 114 → 99 | 0.000 → 0.000 |
| Dialog | 76 → 68 | 192 → 152 | 76 → 68 | 0 → 0 | 86 → 60 | 107 → 84 | 0.000 → 0.000 |
| LineChart | 96 → 76 | 332 → 248 | 285 → 215 | 124 → 73 | 145 → 100 | 156 → 122 | 0.002 → 0.002 |
| RichTextEditor | 76 → 80 | 180 → 172 | 232 → 218 | 9 → 10 | 133 → 126 | 107 → 100 | 0.077 → 0.077 |
| Kanban | 72 → 88 | 184 → 188 | 72 → 96 | 0 → 0 | 121 → 102 | 105 → 114 | 0.000 → 0.000 |
| DataGrid | 88 → 92 | 180 → 180 | 96 → 92 | 0 → 0 | 146 → 137 | 192 → 188 | 0.000 → 0.000 |
| theme-editor | 52 → 56 | 240 → 212 | 494 → 481 | 159 → 160 | 302 → 297 | 111 → 114 | 0.002 → 0.002 |
| coverage | 56 → 84 | 160 → 156 | 56 → 84 | 0 → 0 | 47 → 39 | 71 → 83 | 0.000 → 0.000 |

### Memory and files, desktop

| Page | Memory, MB | Files, first visit | Files, second visit | KB, second visit |
| --- | ---: | ---: | ---: | ---: |
| index | 4.1 → 1.9 | 13 → 15 | 6 → 1 | 1.3 → 0.2 |
| guides/react | 4.6 → 2.7 | 15 → 20 | 6 → 1 | 1.3 → 0.2 |
| Button | 7.2 → 4.5 | 22 → 40 | 12 → 2 | 2.6 → 0.4 |
| TextInput | 7.2 → 4.5 | 22 → 37 | 12 → 2 | 2.6 → 0.4 |
| Dialog | 6.9 → 4.3 | 22 → 38 | 12 → 2 | 2.6 → 0.4 |
| LineChart | 7.9 → 5.4 | 22 → 44 | 12 → 2 | 2.6 → 0.4 |
| RichTextEditor | 9.2 → 7.3 | 22 → 39 | 12 → 2 | 2.6 → 0.4 |
| Kanban | 8.9 → 5.3 | 28 → 39 | 18 → 3 | 3.8 → 0.6 |
| DataGrid | 12.3 → 9.0 | 53 → 80 | 42 → 27 | 9.0 → 5.8 |
| theme-editor | 14.0 → 13.3 | 22 → 42 | 14 → 5 | 3.0 → 1.1 |
| coverage | 4.8 → 2.9 | 16 → 25 | 6 → 1 | 1.3 → 0.2 |

## What did not get better

- The theme editor shows every component at once, so it still loads about as much as before. Its tool is there sooner on a phone, the whole page is not.
- The data grid still waits for the files of the admin framework, which are most of its weight.
- The first paint of a phone is about the same, because it waits for the styles only.
- The page of the text editor still moves by 0.1 on a phone while the editor arrives.
