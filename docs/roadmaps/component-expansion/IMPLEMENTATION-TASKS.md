# Implementation tasks

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

50 tasks. Paths name what stands today. Their criteria come on top of the [general ones](ACCEPTANCE-CRITERIA.md).

## 1.1 Enterprise component expansion

<a id="cx-01"></a>

### CX-01 Icon

- **Status today:** 57 own line icons on a grid of 24, three sizes, arrows that turn in Arabic, a picker, and the same icons in C#.
- **Missing:** Icons for most modules (money, people, transport, documents, places, production). Icons of a module itself. A page to search them by word and group.
- **Solution:** Keep the 57 as they are. Take about 250 more from one open collection with the same grid and round lines, drawn with our own line width; compare Lucide (ISC) and Tabler (MIT) first and take one, never both. They go into files by group, so a page loads only what it names. `registerIcons` lets a module add its own. Each icon has Arabic and English search words, a group, and a mark when it has a direction.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.Core/icons/paths.ts`, `src/Lozema.Core/icons/library/icons.txt`, `build/icons.mjs`, `src/Lozema.React/shared/Icon.tsx`, `src/Lozema.React/advanced-forms/IconPicker.tsx`, `src/Lozema.AspNetCore/icons/LozemaIcons.cs`
- **Elements:** Icon
- **Accepted when:**
  - Every icon has a group, words in both languages and a name that says what it shows
  - A page that uses three new icons loads no others; the size limits of the core stay
  - Arrows and other directions turn in Arabic, clocks and checks do not
  - A module adds an icon and uses it in Button, menu and C#
  - The license stands in THIRD-PARTY-NOTICES.md and `pnpm check:licenses` passes
  - The new icons stand beside the 57 in one picture for the owner
- **State:** Merged into develop
- **Evidence:** [pull request 389](https://github.com/Lozema/Lozema/pull/389); Tabler Icons was taken: one MIT license, where Lucide carries a second one for its older part, only paths, and more subjects of business; `src/Lozema.Core/icons/icon.test.ts`: groups, words, names, direction, own icons; `LozemaIconsTests.cs`: the same icons and own ones on the server; The page Icons of the library shows all 283 with a search; the 57 stand above them

<a id="cx-02"></a>

### CX-02 FilterBuilder

- **Status today:** Conditions with "is not", "without" and "none of", groups with all or any, and the way to the criteria of the server.
- **Missing:** The conditions live inside one component. "Ends with" is missing, and nothing says a condition in words.
- **Solution:** Move the conditions into a part without a component, `conditions`, that FilterBuilder, FilterBar and RecordPicker share. Add the operator `ends` and `describeCondition`, which gives the sentence in both languages. The old exports stay.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/conditions/conditions.ts`, `src/Lozema.React/advanced-choices/FilterBuilder.tsx`
- **Elements:** Value Help Dialog
- **Accepted when:**
  - FilterBuilder works as before with its old properties
  - Each operator has a sentence in Arabic and English
  - The same condition gives the same criteria from all three components
  - The server refuses an unknown field or operator
- **State:** Merged into develop
- **Evidence:** [pull request 386](https://github.com/Lozema/Lozema/pull/386); `src/Lozema.React/conditions/conditions.test.ts` and `advanced-choices/choices.test.ts`: every operator in both languages, the same criteria as before; `SalesTests.cs`: the server refuses a field that it does not know; FilterBar and RecordPicker take the conditions over with CX-04 and CX-06, where the third acceptance is proven

<a id="cx-03"></a>

### CX-03 DateRangePicker

- **Status today:** Two dates, ready periods (today, last 7 and 30 days, this month) or those of the page, a longest period, two months. A ready period is turned into two fixed dates at once.
- **Missing:** A period kept as a rule. Last or next X days, weeks, months, quarters and years with a number that the person types. Week, quarter and year; since and until; year to date.
- **Solution:** A type `DateRule` and a function `resolveRange(rule, today, weekStart)` without a component, in the file of the picker and not in the core, which stays as small as it is. A picker `DynamicDateRange` in a file of its own shows the rules in groups, the number field and the dates that come out. The same rule is read in C#, with one file of cases for both sides, as the formula has.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/dynamic-dates/rules.ts`, `src/Lozema.React/dynamic-dates/DynamicDateRange.tsx`, `src/Lozema.AspNetCore/dates/DateRule.cs`
- **Elements:** Dynamic Date Range
- **Accepted when:**
  - A saved rule gives new dates on the next day, tested with a held clock
  - The first day of the week and the time zone come from the settings
  - The end of a month, leap years and the change of the year are among the shared cases
  - TypeScript and C# give the same dates for every case
  - The sentence of a rule has every Arabic plural
  - DateRangePicker is unchanged for those who use it
- **State:** Merged into develop
- **Evidence:** [pull request 386](https://github.com/Lozema/Lozema/pull/386); `tests/dates/cases.json`, read by `rules.test.ts` and `DateRuleTests.cs`: the same dates on both sides; `tests/browser/dynamic-dates.test.ts`: keyboard, a day that ends while the page is open, errors, 320 pixels

<a id="cx-04"></a>

### CX-04 FilterBar

- **Status today:** Search, the filters as children, clear all, a panel on phones with the number of active filters, values kept in the address.
- **Missing:** Choosing which filters show. Active filters in words, each with its own button to remove it. Exclude.
- **Solution:** `FilterSet` in a file of its own: it takes a list of fields, draws the FilterBar, a line of active filters as `Tags`, and a dialog to choose and order the filters. What is chosen is a plain object that SavedViews keeps. FilterBar with children stays as it is.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** [CX-02](IMPLEMENTATION-TASKS.md#cx-02), [CX-03](IMPLEMENTATION-TASKS.md#cx-03)
- **Where:** `src/Lozema.React/filter-set/FilterSet.tsx`, `src/Lozema.React/filter-set/ConditionFilter.tsx`
- **Elements:** Filter Bar, Infobar
- **Accepted when:**
  - A person shows, hides and orders filters; a required one cannot be hidden
  - A hidden filter with a value is still named in the line
  - Each filter can be removed alone, and all at once; the focus stays in the bar
  - The line is read out when it changes
  - It works at 320 pixels and in both directions
  - The orders page uses it without a change of its addresses
- **State:** Merged into develop
- **Evidence:** [pull request 386](https://github.com/Lozema/Lozema/pull/386); [pull request 389](https://github.com/Lozema/Lozema/pull/389); `tests/browser/filter-set.test.ts`: choosing, ordering, leaving out, removing, focus, 320 pixels, both directions; `tests/app/views.test.ts`: the orders page with it, its old addresses, and the filters each person chose

<a id="cx-05"></a>

### CX-05 SavedViews

- **Status today:** Own and shared views, the first view, rename and delete, a right to share, a mark for changes. The page writes filters, order and columns into the view.
- **Missing:** Favorites, search in many views, who made a view. A version in the stored content, and rules of dates in it.
- **Solution:** Add `favorite`, `owner` and `onFavorite`, all optional. A type `ViewContent` with a version holds filters, date rules, order, groups and columns; old content is read as version 0. One migration adds a table of favorites, because a favorite belongs to a person and a shared view to all.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** [CX-03](IMPLEMENTATION-TASKS.md#cx-03), [CX-04](IMPLEMENTATION-TASKS.md#cx-04)
- **Where:** `src/Lozema.React/grid-tools/SavedViews.tsx`, `src/Lozema.React/view-content/content.ts`, `examples/Lozema.Admin/Modules/Settings/SavedViews.cs`
- **Elements:** Views (Variant Management)
- **Accepted when:**
  - Favorites come first and are kept for each person
  - A view with "last 30 days" opens with new dates
  - Views saved before still open
  - A person without the right cannot share, not by calling the service either
  - A field that a person may not read is left out when a shared view opens
  - Filters, order, groups, columns and widths come back
- **State:** Merged into develop
- **Evidence:** [pull request 389](https://github.com/Lozema/Lozema/pull/389); `tests/browser/grid-tools.test.ts`: favorites, 24 views with a search, a mark that fails, 320 pixels; `content.test.ts`: what a person may not see is left out and said, broken and older content; `SavedViewTests.cs`: a favorite belongs to one person, rights; `tests/app/views.test.ts`: a moving period, columns and filters after a reload, a view from before

<a id="cx-06"></a>

### CX-06 RecordPicker

- **Status today:** Pages from the server, search, one or several, records that cannot be chosen with the reason, the chosen ones as tags, choosing a page, keyboard.
- **Missing:** Pasting many codes. Include and exclude by condition. Filters by field. A view of all that is chosen.
- **Solution:** Three optional parts: `onFindCodes(codes)` opens a paste tab, `filterFields` shows filters, `ruleFields` opens the tab of conditions. The text is split at lines, tabs, commas and semicolons in the browser, sent in parts of 500, and shown in three lists: found, twice, unknown. Each part loads when it is opened. With conditions the answer is `{ records, rule }` through `onAnswer`; `onChoose` stays.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** [CX-02](IMPLEMENTATION-TASKS.md#cx-02)
- **Where:** `src/Lozema.React/record-picker/RecordPicker.tsx`
- **Elements:** Value Help Dialog
- **Accepted when:**
  - A column copied from Excel with 5,000 codes is answered without a frozen page
  - Codes with Arabic digits, spaces and leading zeros are found
  - Double and unknown codes are named and can be copied
  - A code that the person may not see is reported as unknown
  - All chosen records can be looked through and removed
  - The whole way works with the keyboard
  - A list of 200,000 records opens as fast as before
- **State:** Merged into develop
- **Evidence:** [pull request 388](https://github.com/Lozema/Lozema/pull/388); `tests/browser/record-picker.test.ts`: 5,000 codes in parts with a failure in between, double, unknown and refused ones, conditions, filters, keyboard, 320 pixels; `codes.test.ts`: Arabic digits, zeros, spaces; Its first load grew from 2.5 to 3 KB; the rest loads with the new parts only

<a id="cx-07"></a>

### CX-07 TreeView

- **Status today:** Keyboard with typing ahead, and a branch that is loaded when it opens, with an error and another try.
- **Missing:** Moving a node to another parent. Choosing several, with the state of a parent. Open and close all. Drawing thousands of nodes.
- **Solution:** Optional `onMove` with `canMove` and `canMoveTo`, built on the dragging of the Kanban board, and the same move by a menu for keyboard and touch. `chosen` and `onChosen` for several, with "all below" or "only this". Only the nodes in view are drawn above 500.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/advanced-data/records/TreeView.tsx`, `src/Lozema.React/advanced-data/records/nodes.ts`, `src/Lozema.React/kanban/drag.ts`
- **Elements:** Tree, Tree Toolbar
- **Accepted when:**
  - A node cannot be moved into itself or below itself
  - A refused move goes back and says why
  - Each move works without a mouse
  - A parent shows when only some below it are chosen, also when they are not loaded yet
  - 10,000 open nodes scroll without a stop
  - Rights decide for each node, and the server decides again
- **State:** Planned
- **Evidence:** none yet

<a id="cx-08"></a>

### CX-08 TreeGrid

- **Status today:** All rows held in the page, search with the rows above and below, open and close all, keyboard, levels for screen readers.
- **Missing:** Loading a branch when it opens. Moving rows. Choosing a row with those below it.
- **Solution:** A second way beside `holdTree`: `loadTree`, which asks a service for one parent at a time. Moving and choosing use the rules of CX-07. A C# base handler for "children of" and "move", with a check against circles.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-07](IMPLEMENTATION-TASKS.md#cx-07)
- **Where:** `src/Lozema.Bridge/rows/local-tree.ts`, `src/Lozema.Bridge/rows/tree.ts`
- **Elements:** Tree Table
- **Accepted when:**
  - A tree of 100,000 records opens with one request
  - Two people who move the same row: the second is told
  - The server refuses a circle and a move without the right
  - The page of categories works as before
- **State:** Planned
- **Evidence:** none yet

<a id="cx-09"></a>

### CX-09 MessageCenter

- **Status today:** ErrorSummary lists errors with links to their fields. Field shows an error or a warning. Callout and Toasts show single messages.
- **Missing:** One place for errors, warnings, information and success of a page, with their number, a filter, details, and the way to a field or a record.
- **Solution:** A new entry `@lozema/react/messages`: `useMessages` keeps the messages of a page, fields join by their id, `MessageCenter` shows a button with the number and the worst kind, and the list behind it. The way to a field can open a tab or a section first through `onReveal`. ErrorSummary stays. A C# type gives the messages of a service in the same form.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/messages/MessageCenter.tsx`, `src/Lozema.AspNetCore/messages/PageMessages.cs`, `src/Lozema.React/shared/reveal.ts`
- **Elements:** Message Popover
- **Accepted when:**
  - The button shows the number and the worst kind, in words too
  - A filter by kind; it is hidden when there is only one kind
  - Going to a field in a closed tab opens the tab and sets the focus
  - Solved messages leave the list, and the new number is read out
  - Messages of the server and of the fields stand together
  - It works inside a dialog
- **State:** Built, not merged
- **Evidence:** `tests/browser/messages.test.ts`: the number in words, the filter, a field in a closed tab, solved messages, a dialog, 320 pixels; `src/Lozema.React/messages/list.test.ts`: order, the same message once; `PageMessagesTests.cs`: the form that the page reads

<a id="cx-10"></a>

### CX-10 RecordMarks

- **Status today:** Badge and StatusDot with five tones, chosen by each page for itself.
- **Missing:** Ready marks for draft, locked and by whom, unsaved and by whom, flagged, favorite. One list of business states for a module.
- **Solution:** A new entry `@lozema/react/record-marks`: `RecordMark` for the fixed ones, `MarkToggle` for flag and favorite, `defineStatuses` for the states of a module with name, tone, icon and order. On the server two tables hold flags and favorites of each person for any kind of record, with one service.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** [CX-01](IMPLEMENTATION-TASKS.md#cx-01)
- **Where:** `src/Lozema.React/record-marks/record-marks.ts`, `examples/Lozema.Admin/Modules/Marks/RecordMarks.cs`, `examples/Lozema.Admin/Modules/Marks/IMarkSubject.cs`
- **Elements:** Flag and Favorite, Object Display Components
- **Accepted when:**
  - A mark is never only a color: it has an icon and words
  - A flag is kept for the person, and a failed one goes back
  - The same mark stands in a list, a card, a page header and the record picker
  - A list can be filtered by favorites
  - A person cannot mark a record that they may not open
  - Who holds a lock is shown only to those who may see the person
- **State:** Built, not merged
- **Evidence:** `tests/browser/record-marks.test.ts`: words and shapes, the person or none, the same mark in four places, a mark that fails and goes back, names in a list, the states of a module; `RecordMarkTests.cs`: marks of one person, the filter, records that may not be opened, the limit, a deleted product; `tests/app/list-panels.test.ts`: star and flag in the product list; One table holds both kinds of marks. The name of a person stands in a mark only when the page gives it, and the guide says that the server decides that

<a id="cx-11"></a>

### CX-11 NotificationCenter

- **Status today:** The latest notices behind the bell, read and unread, all as read, a page with all of them, a link to the record, approvals on a page of their own.
- **Missing:** Groups, importance, buttons inside a notice such as approve and reject.
- **Solution:** `ShellNotice` gets optional `group`, `priority` and `actions`. An action names a command of the server, never an address. The approvals that exist are the first user. The panel becomes a file that is loaded when the bell is pressed, because the core is at its size limit.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-01](IMPLEMENTATION-TASKS.md#cx-01)
- **Where:** `src/Lozema.React/shell/AppShell.tsx`, `src/Lozema.Core/components/shell/shell.ts`, `examples/Lozema.Admin/Modules/Notices`, `examples/Lozema.Admin/Modules/Approvals`
- **Elements:** Notifications
- **Accepted when:**
  - An approval from the bell runs the same check of rights, state and second person as its page
  - Pressing twice, or after somebody else decided, changes nothing and says so
  - A rejection can ask for its reason
  - Groups open and close, and their unread number is right
  - Important ones come first without hiding the time
  - Old notices without the new fields look as before
- **State:** Planned
- **Evidence:** none yet

<a id="cx-12"></a>

### CX-12 Dialog

- **Status today:** Three widths, the whole screen on phones, focus kept inside and given back, the question about unsaved work.
- **Missing:** Moving, resizing with a smallest and largest size, a full screen button.
- **Solution:** `WorkDialog` in a file of its own around the same Modal, with `movable`, `resizable`, `minSize`, `maxSize` and `canFill`. Moving by the title, and with the arrow keys on it. On phones nothing of it shows. Dialog itself does not grow. The earlier decision against it (study/v2/capabilities.md) is replaced by the order.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/work-dialog/WorkDialog.tsx`, `src/Lozema.React/work-dialog/usePlace.ts`, `src/Lozema.Core/components/work-dialog/work-dialog.css`
- **Elements:** Dialog
- **Accepted when:**
  - The title can never be moved out of the window, also after the window shrinks
  - Moving and resizing work with the keyboard and are read out
  - The start edge is the right one in Arabic
  - Full screen and back keeps what was typed and the focus
  - The question about unsaved work comes from every way of closing
  - Dialog is unchanged
- **State:** Built, not merged
- **Evidence:** `tests/browser/work-dialog.test.ts`: keys and pointer in both directions, the edges of the window, a window that shrinks, the whole screen and back, the question about unsaved work, a phone; `src/Lozema.React/work-dialog/place.test.ts`: limits of place and size

<a id="cx-13"></a>

### CX-13 RichTextEditor

- **Status today:** Headings, bold, italic, lists, links, tables, placeholders, direction of each paragraph, a list of what is allowed.
- **Missing:** Images with upload, size, place and description. Paragraph alignment. A toolbar that the page chooses.
- **Solution:** `onUploadImage` turns images on and gives back an address; sizes are four steps and not free pixels, so a text fits every screen and needs no style attribute. `tools` chooses and orders the toolbar. Underline stays out, by the lasting rule of the owner.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-14](IMPLEMENTATION-TASKS.md#cx-14)
- **Where:** `src/Lozema.React/rich-text/RichTextEditor.tsx`, `src/Lozema.React/rich-text/extensions.ts`, `src/Lozema.React/rich-text/direction.ts`
- **Elements:** Rich Text Editor
- **Accepted when:**
  - An image cannot be saved without a description or the mark "decoration"
  - Pasted and dropped images go the same way, and none is stored inside the text
  - A failed upload can be tried again or removed
  - Arabic and English paragraphs keep their direction after saving
  - A text without images loads no more code than before
  - What the editor writes passes the cleaner of the server unchanged
- **State:** Planned
- **Evidence:** none yet

<a id="cx-14"></a>

### CX-14 RichText on the server

- **Status today:** The cleaner of formatted text (SEC-09) with the same list as the editor, inside the example application. File storage with rights.
- **Missing:** Images in the list of what is allowed. The cleaner in a package that a module can use.
- **Solution:** Move the cleaner into `Lozema.AspNetCore`, and allow `img` only with an address of the own file storage, a description, and one of four sizes and three places.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `examples/Lozema.Admin/Host/Services/RichText.cs`, `src/Lozema.React/rich-text/allowed.ts`, `src/Lozema.AspNetCore/files/LozemaFiles.cs`
- **Elements:** Rich Text Editor
- **Accepted when:**
  - Attack texts from the public lists come out harmless
  - An image from another server, `data:` or SVG is left out
  - An image is shown only to those who may see its record
  - The list of the editor and that of the server are compared by a test
- **State:** Planned
- **Evidence:** none yet

<a id="cx-15"></a>

### CX-15 ComboChart

- **Status today:** Line, area, column, stacked and bar charts, a target line, notes, up to five series, a table for each chart.
- **Missing:** Columns and lines in one chart. A second axis. A target for each category.
- **Solution:** `ComboChart` in a file of its own, `@lozema/react/business-charts`, on the same geometry and table: the group of special charts is near its size limit. The second axis is there only when a series asks for it, has a title of its own, and both axes start at zero unless told otherwise. The earlier decision against a second axis is replaced by the order; the page of the component says when two charts are better.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/charts/Chart.tsx`, `src/Lozema.React/charts/geometry.ts`, `src/Lozema.React/charts/ChartTable.tsx`
- **Elements:** Chart (VizFrame), Column Chart, Line Chart
- **Accepted when:**
  - Each axis has its title and unit, and each series says which one it uses, also without color
  - The table has every value with its unit
  - It works in both directions, and with `chartsLtr`
  - A target for each month stands beside the actual value
  - Six themes, high contrast and print
- **State:** Built, not merged
- **Evidence:** `tests/browser/business-charts.test.ts`: sides of the axes, units, goals, zeros at one height, time from left to right, a phone; `src/Lozema.React/business-charts/axes.test.ts` and `refuse.test.ts`: scales, and pictures that would mislead

<a id="cx-16"></a>

### CX-16 WaterfallChart and BulletChart

- **Status today:** Meter shows one value with limits. Column charts have one target line.
- **Missing:** A waterfall with subtotals. A bullet chart with target, comparison and ranges for many rows.
- **Solution:** Two charts beside ComboChart in `@lozema/react/business-charts`. The waterfall takes steps with `value` or `total: true` and calculates the rest, so the picture cannot contradict the figures.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-15](IMPLEMENTATION-TASKS.md#cx-15)
- **Where:** `src/Lozema.React/business-charts/business-charts.ts`, `src/Lozema.React/charts/figures.tsx`
- **Elements:** Bullet Chart, Cumulation (Waterfall Chart)
- **Accepted when:**
  - The end of a waterfall equals the sum of its steps, tested with decimals
  - Gain, loss and total differ by more than color
  - Values below zero work in both
  - A bullet row says the value, the target and the difference in words
- **State:** Built, not merged
- **Evidence:** `src/Lozema.React/business-charts/sums.test.ts`: exact sums with decimals and below zero; `tests/browser/waterfall-bullet.test.ts`: where the bars start and end in both directions, words and patterns, the table, steps and rows that open, a phone

<a id="cx-17"></a>

### CX-17 ScatterChart and BubbleChart

- **Status today:** Nothing.
- **Missing:** Points by two values, with a third as their size, and groups.
- **Solution:** One component with an optional size, drawn as SVG up to 1,000 points. Above that it asks for fewer. The area of a bubble carries the value, not its radius.
- **Release:** 1.1. **Priority:** P3
- **Depends on:** [CX-15](IMPLEMENTATION-TASKS.md#cx-15)
- **Where:** `src/Lozema.React/business-charts/business-charts.ts`
- **Elements:** Chart (VizFrame)
- **Accepted when:**
  - Groups have a shape as well as a color
  - Each point can be reached with the keyboard, in the order of the horizontal axis
  - Points that lie on each other can all be read
  - 1,000 points are drawn in less than 200 ms on the test machine
- **State:** Built, not merged
- **Evidence:** `tests/browser/scatter.test.ts`: order of reading, shapes, areas, points in one place, a press and Enter, a phone, 1,000 points in less than 200 ms; `src/Lozema.React/business-charts/shapes.test.ts`: the area carries the value

<a id="cx-18"></a>

### CX-18 ChartFrame

- **Status today:** A table for each chart, and a legend that hides series.
- **Missing:** One frame with a switch between chart and table, full screen, and going into a value and back.
- **Solution:** `ChartFrame` takes any chart of Lozema. `path` and `onPath` hold where the person is, shown as a Breadcrumb; the page loads the data. The tree map uses it for its rectangles.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-15](IMPLEMENTATION-TASKS.md#cx-15)
- **Where:** `src/Lozema.React/charts/ChartTable.tsx`, `src/Lozema.React/charts/ChartLegend.tsx`, `src/Lozema.React/special-charts/TreeMap.tsx`
- **Elements:** Chart Toolbar, Treemap Chart
- **Accepted when:**
  - Every chart of the library works in it
  - Escape leaves the full screen, and the focus returns to the button
  - Each step in and out is read out, and Back of the browser works when the page keeps the path in the address
  - Going in works with a finger and with the keyboard
- **State:** Planned
- **Evidence:** none yet

<a id="cx-19"></a>

### CX-19 Microcharts

- **Status today:** Sparkline as line and columns, Meter, ShareBar, RankedList.
- **Missing:** Small bullet, difference, part of a whole and process, for a table cell. A target in the Sparkline.
- **Solution:** A new entry `@lozema/react/microcharts` with `MicroBullet`, `MicroDelta`, `MicroShare` and `MicroSteps`, one height for all, and a plain function that draws the same SVG in a cell of the grid. Sparkline gets an optional `target`.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-16](IMPLEMENTATION-TASKS.md#cx-16)
- **Where:** `src/Lozema.React/charts/figures.tsx`, `src/Lozema.React/advanced-data/wholes.tsx`, `src/Lozema.React/content/StatusTracker.tsx`
- **Elements:** Area Micro Chart, Bullet Micro Chart, Column Micro Chart, Delta Micro Chart, Harvey Ball Micro Chart, Micro Process Flow
- **Accepted when:**
  - Each has its words, so that a cell can be read without seeing it
  - 100 rows with a microchart scroll as well as without
  - They keep the height of a compact row
  - They work in the grid of the admin framework and in SimpleTable
- **State:** Planned
- **Evidence:** none yet

<a id="cx-20"></a>

### CX-20 ActivityFeed and Timeline

- **Status today:** Entries with person, time and details, days as groups, loading more.
- **Missing:** Search, filter by kind and date, a horizontal layout, groups by month or kind, very long histories.
- **Solution:** `Timeline` in a file of its own around the same entries: it has a bar with search, kinds and `DynamicDateRange`, and asks the page with `onQuery`. The horizontal one is for up to 50 points, scrolls in steps and is a list for screen readers. ActivityFeed stays.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-03](IMPLEMENTATION-TASKS.md#cx-03)
- **Where:** `src/Lozema.React/content/ActivityFeed.tsx`
- **Elements:** Timeline
- **Accepted when:**
  - Search and filters are answered by the server and survive a reload when the page keeps them
  - No result is told apart from no entry
  - The horizontal one starts at the right in Arabic
  - 10,000 entries, loaded in parts, scroll without a stop
  - On a phone the horizontal one becomes vertical
- **State:** Planned
- **Evidence:** none yet

<a id="cx-21"></a>

### CX-21 QuickView

- **Status today:** HoverCard shows facts beside a link by mouse and focus, loads them once, and places itself. Nothing in it can be pressed, and a finger goes to the page.
- **Missing:** Opening by press and touch, links and actions inside, related records, moving to a related one.
- **Solution:** `QuickView` in the same group: a button beside the link opens it for touch and keyboard, resting the mouse opens it too. It is a dialog without a cover, because it has things to press. On phones it comes as a panel from below. HoverCard stays for plain facts.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** [CX-10](IMPLEMENTATION-TASKS.md#cx-10)
- **Where:** `src/Lozema.React/advanced-data/records/HoverCard.tsx`, `src/Lozema.React/shared/usePopover.ts`
- **Elements:** Quick View
- **Accepted when:**
  - Every way to open it leads to the same content
  - With the keyboard: open, go through, close, and the focus is back at the link
  - It stays open while the mouse crosses to it
  - A related record opens in the same place, with a way back
  - Actions that the person may not use are absent, and the server checks again
  - A failed load can be tried again
- **State:** Planned
- **Evidence:** none yet

<a id="cx-22"></a>

### CX-22 ColorPicker

- **Status today:** HEX, ready colors with names, and a hint which text can be read on the color. The theme editor has its own controls.
- **Missing:** Spectrum, RGB and HSL, opacity, recent colors, choosing a token, contrast against a chosen background.
- **Solution:** `ColorPicker` in a file of its own, opened from ColorInput with `picker`. The field of saturation and lightness has two sliders for the keyboard. Opacity only with `canFade`. Recent colors are given and kept by the page. `tokens` offers the colors of the theme and gives back the name of the token. The theme editor takes it over.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/advanced-forms/ColorInput.tsx`, `docs/theme-editor`
- **Elements:** Color Picker
- **Accepted when:**
  - HEX, RGB and HSL show the same color and can be typed or pasted
  - Everything can be done with the keyboard, unlike in the reference
  - The contrast is shown with its number and what it is enough for
  - A chosen token stays a token when the theme changes
  - The theme editor uses it, and its files stay as they are
  - ColorInput without `picker` loads nothing new
- **State:** Planned
- **Evidence:** none yet

<a id="cx-23"></a>

### CX-23 Combobox, MultiSelect and ItemList

- **Status today:** Select has groups. Combobox, MultiSelect and ItemList have none.
- **Missing:** Groups with a heading.
- **Solution:** An optional `group` on their items, as Select has it.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/choices/Combobox.tsx`, `src/Lozema.React/content/lists.tsx`, `src/Lozema.React/choices/Select.tsx`
- **Elements:** Combo Box, List, Multi-Combo Box
- **Accepted when:**
  - The heading is read once and cannot be chosen
  - Typing hides groups without a hit
  - Items without a group look as before
  - The main script stays below its limit
- **State:** Planned
- **Evidence:** none yet

<a id="cx-24"></a>

### CX-24 Calendar and TimePicker

- **Status today:** Months, two months, closed days, week numbers, the Hijri day in each cell, times in steps of minutes.
- **Missing:** Choosing a week, special days with a legend, Hijri as the main calendar, seconds, a button "now".
- **Solution:** Optional `pick="week"`, `marks` with a legend, `calendar="hijri"` with the Umm al-Qura calendar of the browser, `seconds` and `canNow`. Values stay Gregorian days.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/dates/Calendar.tsx`, `src/Lozema.React/dates/TimePicker.tsx`
- **Elements:** Calendar, Time Picker
- **Accepted when:**
  - The months of Umm al-Qura are right for 1440 to 1460, compared with a published table
  - A special day says its name
  - The week follows the first day of the settings
  - Old uses look the same
- **State:** Planned
- **Evidence:** none yet

<a id="cx-25"></a>

### CX-25 MoneyText

- **Status today:** Amounts are written with the decimals of each currency.
- **Missing:** Decimal points below each other in a column with EGP and KWD.
- **Solution:** A component and a function for the grid that reserve the place of three decimals.
- **Release:** 1.1. **Priority:** P2
- **Depends on:** nothing
- **Where:** `src/Lozema.React/fields/NumberInput.tsx`, `src/Lozema.React/simple-table/SimpleTable.tsx`
- **Elements:** Currency
- **Accepted when:**
  - EGP, KWD and JPY stand with their points in one line, in both directions
  - Copying gives the plain amount
  - Totals of different currencies are never added
- **State:** Planned
- **Evidence:** none yet

<a id="cx-26"></a>

### CX-26 Carousel, WaitDialog and FigureTag

- **Status today:** A carousel for images, busy buttons, a progress bar, PopoverButton.
- **Missing:** A carousel for any content with several items, a dialog for a long step with cancel, a badge with a figure that opens details.
- **Solution:** Three small parts from existing ones, in the groups where their relatives stand.
- **Release:** 1.1. **Priority:** P3
- **Depends on:** [CX-12](IMPLEMENTATION-TASKS.md#cx-12)
- **Where:** `src/Lozema.React/extras/ImageCarousel.tsx`, `src/Lozema.React/feedback/marks.tsx`
- **Elements:** Busy Dialog, Carousel, Generic Tag
- **Accepted when:**
  - The carousel shows one to four items by width and never moves by itself
  - The dialog says how far the step is and can be cancelled when the page allows it
  - The badge is a button and says so
- **State:** Planned
- **Evidence:** none yet

<a id="cx-27"></a>

### CX-27 Milestone check of 1.1

- **Status today:** All checks of the repository.
- **Missing:** A look at the new parts together.
- **Solution:** The whole suite, Firefox and the engine of Safari once, one list page and one record page that use the new parts, the module kit with them, and one review page for the owner.
- **Release:** 1.1. **Priority:** P1
- **Depends on:** [CX-01](IMPLEMENTATION-TASKS.md#cx-01), [CX-04](IMPLEMENTATION-TASKS.md#cx-04), [CX-05](IMPLEMENTATION-TASKS.md#cx-05), [CX-06](IMPLEMENTATION-TASKS.md#cx-06), [CX-08](IMPLEMENTATION-TASKS.md#cx-08), [CX-09](IMPLEMENTATION-TASKS.md#cx-09), [CX-11](IMPLEMENTATION-TASKS.md#cx-11), [CX-13](IMPLEMENTATION-TASKS.md#cx-13), [CX-17](IMPLEMENTATION-TASKS.md#cx-17), [CX-18](IMPLEMENTATION-TASKS.md#cx-18), [CX-19](IMPLEMENTATION-TASKS.md#cx-19), [CX-20](IMPLEMENTATION-TASKS.md#cx-20), [CX-21](IMPLEMENTATION-TASKS.md#cx-21), [CX-22](IMPLEMENTATION-TASKS.md#cx-22), [CX-23](IMPLEMENTATION-TASKS.md#cx-23), [CX-24](IMPLEMENTATION-TASKS.md#cx-24), [CX-25](IMPLEMENTATION-TASKS.md#cx-25), [CX-26](IMPLEMENTATION-TASKS.md#cx-26)
- **Where:** `docs/guides/en/modules.md`
- **Accepted when:**
  - All checks pass on `develop`
  - The example module uses at least five of the new parts from the kit
  - No public name was removed or changed its meaning
  - The owner has one page with pictures and the open questions
- **State:** Planned
- **Evidence:** none yet

## 1.2 Advanced analytics

<a id="cx-30"></a>

### CX-30 Charts that filter

- **Status today:** Line, column and bar report one press. The donut cannot be pressed.
- **Missing:** Several chosen values, and the same choice in several charts.
- **Solution:** One pair `chosen` and `onChosen` for all charts, and a helper that turns it into conditions of CX-02.
- **Release:** 1.2. **Priority:** P1
- **Depends on:** [CX-18](IMPLEMENTATION-TASKS.md#cx-18), [CX-04](IMPLEMENTATION-TASKS.md#cx-04)
- **Where:** `src/Lozema.React/charts/Chart.tsx`, `src/Lozema.React/advanced-data/wholes.tsx`
- **Elements:** Interactive Chart
- **Accepted when:**
  - Choosing works by press, touch and keyboard
  - What is chosen shows without color
  - The donut has it too
  - A chosen value stays when new data comes
- **State:** Planned
- **Evidence:** none yet

<a id="cx-31"></a>

### CX-31 VisualFilterBar

- **Status today:** Nothing.
- **Missing:** Filters as small charts above a list.
- **Solution:** Small bar, line and donut charts that write into the same filters as FilterSet, with a switch between both.
- **Release:** 1.2. **Priority:** P2
- **Depends on:** [CX-30](IMPLEMENTATION-TASKS.md#cx-30)
- **Where:** `src/Lozema.React/filters/FilterBar.tsx`
- **Elements:** Visual Filter Bar
- **Accepted when:**
  - Switching keeps every filter
  - The number of requests for one change is one for each chart at most
  - On phones the plain filters show
- **State:** Planned
- **Evidence:** none yet

<a id="cx-32"></a>

### CX-32 Analytical dashboard

- **Status today:** A dashboard with an editor for its parts.
- **Missing:** Filters for the whole board, and going from a figure to its records.
- **Solution:** A page pattern: one filter for all parts, charts that filter each other, and a list below.
- **Release:** 1.2. **Priority:** P2
- **Depends on:** [CX-30](IMPLEMENTATION-TASKS.md#cx-30)
- **Where:** `examples/Lozema.Admin/Modules/Dashboard/BoardEditor.tsx`, `docs/library/site/groups/patterns`
- **Accepted when:**
  - Every figure leads to the records it counts, with the same number
  - A slow part does not hold the others
  - The state is in the address
- **State:** Planned
- **Evidence:** none yet

<a id="cx-33"></a>

### CX-33 ChartExplorer

- **Status today:** PivotTable for figures.
- **Missing:** Choosing measure, dimension and kind of chart.
- **Solution:** A panel that offers only the kinds that fit the chosen data, kept in SavedViews.
- **Release:** 1.2. **Priority:** P3
- **Depends on:** [CX-18](IMPLEMENTATION-TASKS.md#cx-18)
- **Where:** `src/Lozema.React/pivot-table/PivotTable.tsx`
- **Accepted when:**
  - A kind that would mislead is not offered, and the reason is shown
  - A saved exploration opens the same
  - The server decides which measures a person may see
- **State:** Planned
- **Evidence:** none yet

## 1.3 Planning and resources

<a id="cx-40"></a>

### CX-40 GanttChart: links

- **Status today:** Levels, progress, milestones, moving, days off, links from end to start.
- **Missing:** The other three kinds of links, a delay, times without work for each row.
- **Solution:** `after` also takes `{ id, kind, days }`. A plain string keeps its meaning.
- **Release:** 1.3. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/planning/GanttChart.tsx`, `src/Lozema.React/planning/tasks.ts`
- **Elements:** Gantt Chart
- **Accepted when:**
  - All four kinds are drawn, read out and checked
  - A link that is broken is named
  - Links can be made with the keyboard
- **State:** Planned
- **Evidence:** none yet

<a id="cx-41"></a>

### CX-41 Resource allocation

- **Status today:** Nothing.
- **Missing:** Who works on what, how much, and who has too much.
- **Solution:** A view of load by person and day beside the Gantt, on one time axis.
- **Release:** 1.3. **Priority:** P2
- **Depends on:** [CX-40](IMPLEMENTATION-TASKS.md#cx-40)
- **Where:** `src/Lozema.React/planning/planning.ts`
- **Elements:** Gantt Chart
- **Accepted when:**
  - Too much work is shown in words and not only in red
  - Days off count as no time
  - Both parts scroll together
- **State:** Planned
- **Evidence:** none yet

<a id="cx-42"></a>

### CX-42 PlanningCalendar

- **Status today:** Rows for people or rooms by day and week, moving and stretching, one set of hours.
- **Missing:** Month, hours for each row, copying an event, a legend, special days.
- **Solution:** Extend Scheduler; every new property is optional.
- **Release:** 1.3. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/planning/Scheduler.tsx`, `src/Lozema.React/planning/hours.ts`
- **Elements:** Planning Calendar
- **Accepted when:**
  - An event is copied by mouse and by keyboard
  - Hours of each row show as closed time
  - 50 rows with 1,000 events in a month scroll without a stop
- **State:** Planned
- **Evidence:** none yet

<a id="cx-43"></a>

### CX-43 SinglePlanningCalendar

- **Status today:** EventCalendar shows month, week, day and agenda.
- **Missing:** Moving, stretching and making events in the week of one person.
- **Solution:** Give EventCalendar the pulling of Scheduler through an optional `onChange`.
- **Release:** 1.3. **Priority:** P2
- **Depends on:** [CX-42](IMPLEMENTATION-TASKS.md#cx-42)
- **Where:** `src/Lozema.React/event-calendar/EventCalendar.tsx`, `src/Lozema.React/planning/pull.ts`
- **Elements:** Single Planning Calendar
- **Accepted when:**
  - Without `onChange` it is as before
  - Events that overlap stay readable
  - Events of a whole day can become events with hours
- **State:** Planned
- **Evidence:** none yet

<a id="cx-44"></a>

### CX-44 DateStrip

- **Status today:** Nothing.
- **Missing:** Days in one row, for one day, several or a period.
- **Solution:** One row on the rules of Calendar, with fewer days on a narrow screen.
- **Release:** 1.3. **Priority:** P2
- **Depends on:** [CX-24](IMPLEMENTATION-TASKS.md#cx-24)
- **Where:** `src/Lozema.React/dates/Calendar.tsx`
- **Elements:** Calendar Date Interval
- **Accepted when:**
  - The arrows go the right way in both directions
  - Marks and closed days are those of Calendar
  - It fits 320 pixels
- **State:** Planned
- **Evidence:** none yet

<a id="cx-45"></a>

### CX-45 Scheduling

- **Status today:** A warning when a task starts too early.
- **Missing:** Moving what follows, limits for dates, the longest chain.
- **Solution:** A calculation without a component, the same in TypeScript and C#, that proposes new dates. Nothing moves without a yes.
- **Release:** 1.3. **Priority:** P3
- **Depends on:** [CX-40](IMPLEMENTATION-TASKS.md#cx-40), [CX-41](IMPLEMENTATION-TASKS.md#cx-41)
- **Where:** `src/Lozema.React/planning/tasks.ts`
- **Elements:** Gantt Chart
- **Accepted when:**
  - Shared cases give the same dates on both sides
  - A circle is refused and named
  - The person sees every change before it is made
- **State:** Planned
- **Evidence:** none yet

<a id="cx-46"></a>

### CX-46 CalendarCard

- **Status today:** Calendar, Card and the agenda.
- **Missing:** The three as one card for a dashboard.
- **Solution:** A composition with marks on days that have events.
- **Release:** 1.3. **Priority:** P3
- **Depends on:** [CX-24](IMPLEMENTATION-TASKS.md#cx-24)
- **Where:** `src/Lozema.React/event-calendar/EventCalendar.tsx`, `src/Lozema.React/content/Card.tsx`
- **Elements:** Calendar Card
- **Accepted when:**
  - A day with events says how many
  - It loads one month at a time
  - It fits the parts of the dashboard
- **State:** Planned
- **Evidence:** none yet

## 1.4 Smart components

<a id="cx-50"></a>

### CX-50 Description of data

- **Status today:** C# definitions of forms and columns feed the admin framework.
- **Missing:** The same description for React, with rights and texts.
- **Solution:** First a written decision with a trial: read what C# defines already and give it as one versioned JSON, before anything new is invented.
- **Release:** 1.4. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.Bridge/forms`, `src/Lozema.Modules`
- **Accepted when:**
  - No field is described twice
  - A field that a person may not read is absent and not hidden
  - The types for TypeScript are made by a program
  - The owner has agreed to the decision
- **State:** Planned
- **Evidence:** none yet

<a id="cx-51"></a>

### CX-51 SmartForm

- **Status today:** PropertyForm for the admin framework.
- **Missing:** The same in React.
- **Solution:** Draws the existing fields from the description. Any field can be replaced by the page.
- **Release:** 1.4. **Priority:** P1
- **Depends on:** [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-09](IMPLEMENTATION-TASKS.md#cx-09)
- **Where:** `src/Lozema.React/forms/FormSection.tsx`, `src/Lozema.React/fields/Field.tsx`
- **Elements:** Smart Field, Smart Form
- **Accepted when:**
  - Checks of the server and of the page agree
  - One replaced field needs no other change
  - It looks like a form written by hand
- **State:** Planned
- **Evidence:** none yet

<a id="cx-52"></a>

### CX-52 SmartTable

- **Status today:** DataGrid gets its columns from C#.
- **Missing:** The same in React, with filters and views.
- **Solution:** SimpleTable, FilterSet and SavedViews from one description.
- **Release:** 1.4. **Priority:** P1
- **Depends on:** [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-05](IMPLEMENTATION-TASKS.md#cx-05)
- **Where:** `src/Lozema.React/simple-table/SimpleTable.tsx`
- **Elements:** Smart Table
- **Accepted when:**
  - A list page needs no code for its columns
  - Order, filters and rights are decided by the server
- **State:** Planned
- **Evidence:** none yet

<a id="cx-53"></a>

### CX-53 SmartList

- **Status today:** ItemList.
- **Missing:** Items from a description.
- **Solution:** Maps title, text, value and marks of a record to an item.
- **Release:** 1.4. **Priority:** P2
- **Depends on:** [CX-50](IMPLEMENTATION-TASKS.md#cx-50)
- **Where:** `src/Lozema.React/content/lists.tsx`
- **Elements:** Smart List
- **Accepted when:**
  - The same description serves SmartTable and SmartList
- **State:** Planned
- **Evidence:** none yet

<a id="cx-54"></a>

### CX-54 SmartChart

- **Status today:** All charts by hand.
- **Missing:** Measures and dimensions from a description.
- **Solution:** ChartExplorer with the description in place of properties.
- **Release:** 1.4. **Priority:** P2
- **Depends on:** [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-33](IMPLEMENTATION-TASKS.md#cx-33)
- **Where:** `src/Lozema.React/charts/Chart.tsx`
- **Elements:** Smart Chart
- **Accepted when:**
  - Units and formats come from the description
  - Its table has the same numbers as SmartTable
- **State:** Planned
- **Evidence:** none yet

<a id="cx-55"></a>

### CX-55 ConfigurableCard

- **Status today:** Card, KpiTile and charts.
- **Missing:** A card from JSON.
- **Solution:** A fixed set of kinds: figure, list, table, chart, calendar, timeline. No scripts and no markup in the description.
- **Release:** 1.4. **Priority:** P2
- **Depends on:** [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-46](IMPLEMENTATION-TASKS.md#cx-46)
- **Where:** `src/Lozema.React/content/Card.tsx`
- **Elements:** Analytical Card, Card
- **Accepted when:**
  - A faulty description shows an error in its card only
  - An address in it is checked
  - A module adds a card to the dashboard without React code
- **State:** Planned
- **Evidence:** none yet

## 1.5 Components for AI

<a id="cx-60"></a>

### CX-60 AiNotice and states

- **Status today:** Nothing.
- **Missing:** A mark for generated content, the notice, and the states waiting, writing, stopped, failed, done.
- **Solution:** A new entry `@lozema/react/ai` with types that name no provider. The page gives the text as a stream.
- **Release:** 1.5. **Priority:** P1
- **Depends on:** nothing
- **Where:** `src/Lozema.React/feedback/messages.tsx`
- **Elements:** AI Acknowledgment
- **Accepted when:**
  - Generated content is marked in words
  - A screen reader hears the start and the end, not each word
  - Consent is reported to the page and never kept by the component alone
  - The library contains no request to any service
- **State:** Planned
- **Evidence:** none yet

<a id="cx-61"></a>

### CX-61 AiButton

- **Status today:** Button, MenuButton, SplitButton.
- **Missing:** Start, stop and what comes after.
- **Solution:** The three existing buttons with the states of CX-60.
- **Release:** 1.5. **Priority:** P1
- **Depends on:** [CX-60](IMPLEMENTATION-TASKS.md#cx-60), [CX-01](IMPLEMENTATION-TASKS.md#cx-01)
- **Where:** `src/Lozema.React/actions/Button.tsx`, `src/Lozema.React/actions/Menu.tsx`
- **Elements:** AI Button
- **Accepted when:**
  - The focus stays when the button changes
  - Stop works at any time
- **State:** Planned
- **Evidence:** none yet

<a id="cx-62"></a>

### CX-62 Prompts

- **Status today:** Nothing.
- **Missing:** Ready prompts, and choices that make up a prompt.
- **Solution:** `QuickPrompts` gives an id, `GuidedPrompt` gives an object. The sentence to the model is made by the server.
- **Release:** 1.5. **Priority:** P2
- **Depends on:** [CX-61](IMPLEMENTATION-TASKS.md#cx-61)
- **Where:** `src/Lozema.React/actions/Menu.tsx`
- **Elements:** Guided Prompts, Quick Prompts
- **Accepted when:**
  - No text of a prompt stands in the page
  - The choices use the fields of Lozema
- **State:** Planned
- **Evidence:** none yet

<a id="cx-63"></a>

### CX-63 AiWritingAssistant

- **Status today:** Nothing.
- **Missing:** Help inside a text field and the editor.
- **Solution:** A toolbar around the field. The own text comes back when it is stopped.
- **Release:** 1.5. **Priority:** P2
- **Depends on:** [CX-62](IMPLEMENTATION-TASKS.md#cx-62), [CX-64](IMPLEMENTATION-TASKS.md#cx-64)
- **Where:** `src/Lozema.React/rich-text/RichTextEditor.tsx`, `src/Lozema.React/fields/TextInput.tsx`
- **Elements:** AI Writing Assistant
- **Accepted when:**
  - Nothing typed is ever lost
  - It works with one selected part of a text
  - The answer goes through the list of what is allowed
- **State:** Planned
- **Evidence:** none yet

<a id="cx-64"></a>

### CX-64 Regenerate and versions

- **Status today:** Nothing.
- **Missing:** Make again, go between versions.
- **Solution:** The versions are held by the page; the component shows which one is open.
- **Release:** 1.5. **Priority:** P2
- **Depends on:** [CX-61](IMPLEMENTATION-TASKS.md#cx-61)
- **Where:** `src/Lozema.React/actions/groups.tsx`
- **Elements:** Regenerate
- **Accepted when:**
  - A changed version is not overwritten without a question
  - The place, such as 2 of 3, is read out
- **State:** Planned
- **Evidence:** none yet

<a id="cx-65"></a>

### CX-65 AiReview

- **Status today:** ComparisonViewer and ValueChange.
- **Missing:** Accept, change or refuse a proposal, field by field.
- **Solution:** A list of proposals with old and new value and where each comes from.
- **Release:** 1.5. **Priority:** P1
- **Depends on:** [CX-60](IMPLEMENTATION-TASKS.md#cx-60), [CX-09](IMPLEMENTATION-TASKS.md#cx-09)
- **Where:** `src/Lozema.React/comparison/ComparisonViewer.tsx`, `src/Lozema.React/change/ValueChange.tsx`
- **Accepted when:**
  - Nothing is saved without a person
  - Who accepted what is given to the server for the audit log
  - All can be refused in one step
- **State:** Planned
- **Evidence:** none yet
