# The design system program

Ordered by the owner on 2026-12-24: the design system, the component library, its site, the playground and the theme editor come before every other feature. This folder says what exists, what is missing and how that is known.

| File | What it holds |
| --- | --- |
| [backlog.md](backlog.md) | The phases DS-00 to DS-35 and the state of each task. DS-23 to DS-34 are the second part, DS-35 the components that were put off as large |
| [study/v2/comparison/](../../study/v2/comparison/README.md) | All 172 entries beside six reference systems, with the gaps |
| [study/v2/comparison.json](../../study/v2/comparison.json) | The same as data, with what each specification asks for |
| [study/v2/grid.md](../../study/v2/grid.md) | The data grid, feature by feature |
| [study/v2/capabilities.md](../../study/v2/capabilities.md) | What the same components can do elsewhere, and what we take |
| [study/v2/recommended.md](../../study/v2/recommended.md) | Components beyond the 172, never counted with them |
| [study/v2/additions.md](../../study/v2/additions.md) | The second inventory: the 27 of them that were built, LZ-ADD-01 to 27 |
| [study/v2/dimensions.md](../../study/v2/dimensions.md) | Eight systems in seven dimensions, without a total |
| [consistency.md](consistency.md) | Whether all components look like one family, measured |
| [device-checklist.md](device-checklist.md) | What only people with real devices can check |

The comparison names other products, so it stands with the research and not in `docs/`, where the check of our own names looks. People write `entries.mjs`, `outside.mjs`, `grid.mjs`, `links.mjs` and `references.json` there, and `backlog/` here. `pnpm design-system:docs` makes the rest, and `pnpm check:design-system` fails when a named file does not exist, when a counterpart is not in the package that was read, when a gap has no phase, or when a made file is old. The research in `study/v1/` stays as it was.

## The numbers

| Number | What it counts | How |
| --- | --- | --- |
| **172** | Entries of the original inventory | `study/v1/results/component-inventory.json`. It is the only denominator, and it does not grow |
| **126, 40, 6** | Core, advanced and deferred entries | The field `priority` of the same file. Together 172 |
| **85** | Pages of the first version of the library site | Commit fc725a3 of 2026-12-23. It counted pages, not entries: one page can show several entries, and one entry can have several pages. At 2541141, and today, the site has 121 pages |
| **117** | Entries with an example at 2541141 | The site names 121 of the ids (that this is also the number of pages is chance). Four of them have no example of their own: LZ-FND-08, LZ-NAV-09, LZ-INP-11 and LZ-SEL-08 |

Without an example at 2541141 were therefore 172 − 117 = 55 entries: 34 parts, the 15 page patterns and the 6 deferred ones.

Counted again one by one, it is **116**. LZ-NAV-01 (frame of the application) and LZ-OVL-09 (command palette) show a sentence where the example should be, so they go out. LZ-FND-08 (theme provider) does have an example, so it comes in; that the provider sets no theme is a gap of the component, not of the example. LZ-SEL-08 was listed as missing; its core exists (`Combobox` adds, chooses and returns the focus, with tests), and the dialog, the right and the example are missing.

## Where we start

| Measure | At 2541141 | Target |
| --- | --- | --- |
| Built as the specification says | 142 of 172 | 172, or a reason for each exception |
| Partly built | 20 of 172 | 0 |
| Not built | 8 of 172 | 0 |
| Different on purpose | 2 of 172 | Each with its reason |
| With a working example in the library | 116 of 172 | 172 |

"Built" comes from reading the code against the specification. It does not say that the library documents the entry, nor that every state was seen working. Those are measured apart, and no single percentage is made of them.

The library counts eighteen measures from itself at every build and shows them on its page `coverage.html`, with every entry and what it lacks. How each is counted stands beside it there and in `docs/library/site/completeness/measure.mjs`; the numbers of the start are in `start.json` beside it. `pnpm check:coverage` fails when more is missing than `floor.json` allows. Whoever closes something runs `pnpm coverage:floor`, so that it stays closed.

## Since the last audit

The audit of 2026-12-24 looked at 2541141. Until 0cc653b only two things reached `develop`: pull request 190 (the dashboard opens after signing in, and the menu leads to the library) and the pictures of the jobs page (7131e26). Neither changes a component.

## Who builds what

| Stream | Phases | Folders |
| --- | --- | --- |
| Library site | DS-04, 05, 06, 08, 11, 14 and most of DS-12 | `docs/library/site/` |
| Data grid and Kanban | DS-07, Kanban of DS-12 | `src/Lozema.React/kanban/`, `simple-table/`, `grid-tools/`, `src/Lozema.Bridge/grid/` and `rows/` |
| Tokens and theme editor | DS-10, 15, 16 | `src/Lozema.Core/tokens/` and `themes/`, `docs/theme-editor/` |
| Shell and page patterns | DS-09, 13 | `docs/library/site/groups/shell/` and `patterns/` |
| Packages and guides | DS-18, 19 | `docs/guides/`, README and the other files at the top |
| Program | DS-00 to 03, 17, 20, 21, 22 | `docs/design-system/`, `study/v2/`, `docs/library/site/completeness/` |

Each stream changes the state of its own tasks in `backlog/`, and removes a gap from `study/v2/entries.mjs` in the same pull request that closes it.
