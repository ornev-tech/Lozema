# Gap analysis

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

The owner named the reference system in the order; the documents of Lozema call it "the reference system". Its functions were compared, not its looks, and no code, text or picture of it was taken over.

## Result

| Class | Elements | Meaning |
| --- | --- | --- |
| Fully implemented and verified | 70 | Its documentation was read, and Lozema has it with tests. |
| Partially implemented | 48 | A part that administrative work needs is missing. |
| Missing | 10 | Nothing in Lozema does it. |
| Available through composition | 13 | Two or three parts of Lozema give it, without code of its own. |
| Duplicate | 44 | The same function as another row: a second technique, a kind, or a new name. |
| Module-specific | 4 | Belongs into the module that needs it. |
| Outside Core scope | 5 | No use in an administration was found. |
| Deferred pending verification | 4 | Its documentation could not be opened. Nothing is built from this row before somebody read it. |

44 of the 198 repeat another row, so 154 functions remain. A second technique for the same element is never counted twice.

## Against the first count

The first comparison said 127 complete, 55 partial, 13 missing and 3 not needed. It rested on short descriptions. After reading the documentation and the code of Lozema:

- Of the 127, 69 hold. 33 are duplicates, 13 come by composition, 8 lack something after all and 4 cannot be judged yet.
- Of the 55, 40 hold. 11 are duplicates, 3 belong to a module and 1 is complete.
- Of the 13, 10 hold. 2 are outside of the core and 1 belongs to a module.
- The 3 stay outside of the core.

It was also wrong in the other direction. Lozema already has shared views with rights, conditions that exclude, branches that load when they open, a direction for each paragraph, and a cleaner for formatted text on the server.

## What was read, and what was not

Three sources: the published design guideline, the published API reference, and the open packages of version 1.154 (Apache License 2.0), of which only names, properties and descriptions were read.

- The newest guideline could not be opened from the build environment. The pages read are older versions, mostly 1.136. The inventory names the version of each. Read the newest page again before a task begins.
- 10 elements were not read: 3D Viewport, Analytical Card, Column Chart, Comparison Pattern, Group Feed Component, HTML, Line Chart, Placeholder Loading, Process Flow, Smart List. Those that Lozema may need are in the class "Deferred pending verification"; the others are outside of the core, repeat a row, or are composed.
- "Verified" means that the documented functions were compared with the code and that the tests of the library cover the component. Nobody tried both side by side.

## The largest gaps

| Group of the order | Missing | Tasks |
| --- | --- | --- |
| 4.1 Record selection | The conditions live inside one component. "Ends with" is missing, and nothing says a condition in words. Pasting many codes. Include and exclude by condition. Filters by field. A view of all that is chosen. | [CX-02](IMPLEMENTATION-TASKS.md#cx-02), [CX-06](IMPLEMENTATION-TASKS.md#cx-06) |
| 4.2 Dynamic date range | A period kept as a rule. Last or next X days, weeks, months, quarters and years with a number that the person types. Week, quarter and year; since and until; year to date. | [CX-03](IMPLEMENTATION-TASKS.md#cx-03) |
| 4.3 Filter bar | Choosing which filters show. Active filters in words, each with its own button to remove it. Exclude. | [CX-04](IMPLEMENTATION-TASKS.md#cx-04) |
| 4.4 Tree view and tree grid | Moving a node to another parent. Choosing several, with the state of a parent. Open and close all. Drawing thousands of nodes. Loading a branch when it opens. Moving rows. Choosing a row with those below it. | [CX-07](IMPLEMENTATION-TASKS.md#cx-07), [CX-08](IMPLEMENTATION-TASKS.md#cx-08) |
| 4.5 Message center | One place for errors, warnings, information and success of a page, with their number, a filter, details, and the way to a field or a record. | [CX-09](IMPLEMENTATION-TASKS.md#cx-09) |
| 4.6 Status, flags, favorites | Ready marks for draft, locked and by whom, unsaved and by whom, flagged, favorite. One list of business states for a module. | [CX-10](IMPLEMENTATION-TASKS.md#cx-10) |
| 4.7 Actionable notifications | Groups, importance, buttons inside a notice such as approve and reject. | [CX-11](IMPLEMENTATION-TASKS.md#cx-11) |
| 4.8 Icon library | Icons for most modules (money, people, transport, documents, places, production). Icons of a module itself. A page to search them by word and group. | [CX-01](IMPLEMENTATION-TASKS.md#cx-01) |
| 4.9 Dialog | Moving, resizing with a smallest and largest size, a full screen button. | [CX-12](IMPLEMENTATION-TASKS.md#cx-12) |
| 4.10 Rich text editor | Images with upload, size, place and description. Paragraph alignment. A toolbar that the page chooses. Images in the list of what is allowed. The cleaner in a package that a module can use. | [CX-13](IMPLEMENTATION-TASKS.md#cx-13), [CX-14](IMPLEMENTATION-TASKS.md#cx-14) |
| 4.11 Charts | Columns and lines in one chart. A second axis. A target for each category. A waterfall with subtotals. A bullet chart with target, comparison and ranges for many rows. Points by two values, with a third as their size, and groups. One frame with a switch between chart and table, full screen, and going into a value and back. Small bullet, difference, part of a whole and process, for a table cell. A target in the Sparkline. | [CX-15](IMPLEMENTATION-TASKS.md#cx-15), [CX-16](IMPLEMENTATION-TASKS.md#cx-16), [CX-17](IMPLEMENTATION-TASKS.md#cx-17), [CX-18](IMPLEMENTATION-TASKS.md#cx-18), [CX-19](IMPLEMENTATION-TASKS.md#cx-19) |
| 4.12 Timeline | Search, filter by kind and date, a horizontal layout, groups by month or kind, very long histories. | [CX-20](IMPLEMENTATION-TASKS.md#cx-20) |
| 4.13 Saved views | Favorites, search in many views, who made a view. A version in the stored content, and rules of dates in it. | [CX-05](IMPLEMENTATION-TASKS.md#cx-05) |
| 4.14 Quick view | Opening by press and touch, links and actions inside, related records, moving to a related one. | [CX-21](IMPLEMENTATION-TASKS.md#cx-21) |
| 4.15 Color picker | Spectrum, RGB and HSL, opacity, recent colors, choosing a token, contrast against a chosen background. | [CX-22](IMPLEMENTATION-TASKS.md#cx-22) |

## Earlier decisions that the order replaces

Decided in `study/v2/capabilities.md` before the order of 2026-12-26:

- No second axis in a chart: now CX-15.
- No moving or resizing of dialogs: now CX-12, as a component of its own.
- No opacity for colors: now CX-22, only when a page asks for it.
- Moving in trees was put off: now CX-07 and CX-08.

Two stay: no underlined text, also not in the rich text editor, and no upload of a whole folder (X-08).
