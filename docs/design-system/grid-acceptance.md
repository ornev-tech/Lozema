# The data grid against its specification

Each acceptance line of [data-grid.md](../../study/v1/results/component-specs/data-grid.md), looked at on 2026-12-24 and, for what the second part added, on 2026-12-25. "Met" names the test that shows it. What is not met stands below in the same words as in [study/v2/entries.mjs](../../study/v2/entries.mjs).

| Entry | Acceptance line | State | Shown by |
| --- | --- | --- | --- |
| LZ-GRD-01 Data grid, without a server | searches, sorts and shows 100,000 rows that the page has already | Met | `tests/browser/library-grid.test.ts` |
| LZ-GRD-01 Data grid | 10 columns and 500 rows work by keyboard; only the grid scrolls sideways | Met | `tests/browser/grid-parts.test.ts`, both directions. The first run of this test found that in Arabic the End key lost the focus; repaired in `src/Lozema.Bridge/grid/reach.ts` |
| LZ-GRD-02 Simple table | scrolls inside its own box at 390 | Met | `tests/browser/simple-table.test.ts` |
| LZ-GRD-03 Pagination | deleting the last row of the last page goes back one page | Met | `tests/browser/grid-parts.test.ts` for the grid (it was not met before), `simple-table.test.ts` for `Pager` |
| LZ-GRD-04 Quick search | a slow old answer never replaces a newer one | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-05 Quick filters | filters are kept in the address and restored by Back | Met | `tests/app/findings.test.ts`, F-003. A changed filter replaces the address, so Back leaves the list and does not step through the filters |
| LZ-GRD-06, 07, 12, 13 | no line of their own in the specification | - | `tests/browser/grid-tools.test.ts` |
| LZ-GRD-08 Row selection | says clearly if only this page or all results are chosen | Met | `tests/browser/grid-panels.test.ts` |
| LZ-GRD-08, keyboard line | Space toggles; Shift with arrows extends | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-09 Bulk action bar | partial failure lists which records failed and why | Met | `tests/browser/grid-panels.test.ts` |
| LZ-GRD-10 Column picker | settings are kept per user | Met | `tests/app/list-panels.test.ts` |
| LZ-GRD-11 Column resize and pin | dragging outward widens in both directions | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-14 Summary row | says whether the total covers the page or all results | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-14, keyboard line | reached by arrow keys after the last row | Met, in a list whose arrows go from cell to cell | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-15 Expandable row | row stays open after a refresh | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-16, 17, 18, 19, 21 | no line of their own in the specification | - | `grid-rows`, `pivot-table` and `grid-import` in `tests/browser` |
| LZ-GRD-20 Export dialog | exports only what the user may see; formulas in text are neutralized | Met | `tests/dotnet/Lozema.Admin.Tests/ExportTests.cs` |
| LZ-GRD-22 Card view | sort, filter and selection carry over from the grid | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-22 Card view | totals and opened details are there too (asked on 2026-12-24) | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-11 Column pinning | at the logical start and end, in both directions (asked on 2026-12-24) | Met | `tests/browser/grid-parts.test.ts` |
| LZ-GRD-14 Totals | average, count, smallest, largest and own formulas (asked on 2026-12-24) | Met | `src/Lozema.Bridge/rows/summaries.test.ts`, `tests/browser/grid-parts.test.ts` |
| LZ-GRD-18 Tree grid | on a page of the application, with search and order in the page (asked on 2026-12-24) | Met | `tests/app/categories.test.ts` |

## Not met, or not proven

- **LZ-GRD-09, keyboard line:** "Tab after the grid header". The bar stands above the list, so it comes before the header. Escape clears, as asked.
- **LZ-GRD-01:** with an order of several columns only the first has `aria-sort`, because the standard allows one. Every one of them says its place and direction in its description (`readInOrder`, tested in `tests/browser/grid-parts.test.ts`). It was not tried with a real screen reader.
- **LZ-GRD-22:** cells are not edited in cards. That is on purpose: a card shows, and the table or the form of the record changes.
- **Findings F-004, F-036 and F-038** stay open.
- **Speed:** what was measured, and what was not, stands in [grid-limits.md](grid-limits.md).
