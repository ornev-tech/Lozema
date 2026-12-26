# Priorities

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

| Priority | Meaning | Tasks |
| --- | --- | --- |
| P1 | Other tasks or most modules wait for it | 19 |
| P2 | Many modules use it, and there is a way around it today | 26 |
| P3 | Useful, and nothing waits for it | 5 |

A task goes up when another task waits for it, when it touches how data is stored, or when most lists and forms use it. Looks alone never raise it.

## 1.1 Enterprise component expansion

| Priority | Task | Component | Missing |
| --- | --- | --- | --- |
| P1 | [CX-01](IMPLEMENTATION-TASKS.md#cx-01) | Icon | Icons for most modules (money, people, transport, documents, places, production). Icons of a module itself. A page to search them by word and group. |
| P1 | [CX-02](IMPLEMENTATION-TASKS.md#cx-02) | FilterBuilder | The conditions live inside one component. "Ends with" is missing, and nothing says a condition in words. |
| P1 | [CX-03](IMPLEMENTATION-TASKS.md#cx-03) | DateRangePicker | A period kept as a rule. Last or next X days, weeks, months, quarters and years with a number that the person types. Week, quarter and year; since and until; year to date. |
| P1 | [CX-04](IMPLEMENTATION-TASKS.md#cx-04) | FilterBar | Choosing which filters show. Active filters in words, each with its own button to remove it. Exclude. |
| P1 | [CX-05](IMPLEMENTATION-TASKS.md#cx-05) | SavedViews | Favorites, search in many views, who made a view. A version in the stored content, and rules of dates in it. |
| P1 | [CX-06](IMPLEMENTATION-TASKS.md#cx-06) | RecordPicker | Pasting many codes. Include and exclude by condition. Filters by field. A view of all that is chosen. |
| P1 | [CX-09](IMPLEMENTATION-TASKS.md#cx-09) | MessageCenter | One place for errors, warnings, information and success of a page, with their number, a filter, details, and the way to a field or a record. |
| P1 | [CX-10](IMPLEMENTATION-TASKS.md#cx-10) | RecordMarks | Ready marks for draft, locked and by whom, unsaved and by whom, flagged, favorite. One list of business states for a module. |
| P1 | [CX-15](IMPLEMENTATION-TASKS.md#cx-15) | ComboChart | Columns and lines in one chart. A second axis. A target for each category. |
| P1 | [CX-27](IMPLEMENTATION-TASKS.md#cx-27) | Milestone check of 1.1 | A look at the new parts together. |
| P2 | [CX-07](IMPLEMENTATION-TASKS.md#cx-07) | TreeView | Moving a node to another parent. Choosing several, with the state of a parent. Open and close all. Drawing thousands of nodes. |
| P2 | [CX-08](IMPLEMENTATION-TASKS.md#cx-08) | TreeGrid | Loading a branch when it opens. Moving rows. Choosing a row with those below it. |
| P2 | [CX-11](IMPLEMENTATION-TASKS.md#cx-11) | NotificationCenter | Groups, importance, buttons inside a notice such as approve and reject. |
| P2 | [CX-12](IMPLEMENTATION-TASKS.md#cx-12) | Dialog | Moving, resizing with a smallest and largest size, a full screen button. |
| P2 | [CX-13](IMPLEMENTATION-TASKS.md#cx-13) | RichTextEditor | Images with upload, size, place and description. Paragraph alignment. A toolbar that the page chooses. |
| P2 | [CX-14](IMPLEMENTATION-TASKS.md#cx-14) | RichText on the server | Images in the list of what is allowed. The cleaner in a package that a module can use. |
| P2 | [CX-16](IMPLEMENTATION-TASKS.md#cx-16) | WaterfallChart and BulletChart | A waterfall with subtotals. A bullet chart with target, comparison and ranges for many rows. |
| P2 | [CX-18](IMPLEMENTATION-TASKS.md#cx-18) | ChartFrame | One frame with a switch between chart and table, full screen, and going into a value and back. |
| P2 | [CX-19](IMPLEMENTATION-TASKS.md#cx-19) | Microcharts | Small bullet, difference, part of a whole and process, for a table cell. A target in the Sparkline. |
| P2 | [CX-20](IMPLEMENTATION-TASKS.md#cx-20) | ActivityFeed and Timeline | Search, filter by kind and date, a horizontal layout, groups by month or kind, very long histories. |
| P2 | [CX-21](IMPLEMENTATION-TASKS.md#cx-21) | QuickView | Opening by press and touch, links and actions inside, related records, moving to a related one. |
| P2 | [CX-22](IMPLEMENTATION-TASKS.md#cx-22) | ColorPicker | Spectrum, RGB and HSL, opacity, recent colors, choosing a token, contrast against a chosen background. |
| P2 | [CX-23](IMPLEMENTATION-TASKS.md#cx-23) | Combobox, MultiSelect and ItemList | Groups with a heading. |
| P2 | [CX-24](IMPLEMENTATION-TASKS.md#cx-24) | Calendar and TimePicker | Choosing a week, special days with a legend, Hijri as the main calendar, seconds, a button "now". |
| P2 | [CX-25](IMPLEMENTATION-TASKS.md#cx-25) | MoneyText | Decimal points below each other in a column with EGP and KWD. |
| P3 | [CX-17](IMPLEMENTATION-TASKS.md#cx-17) | ScatterChart and BubbleChart | Points by two values, with a third as their size, and groups. |
| P3 | [CX-26](IMPLEMENTATION-TASKS.md#cx-26) | Carousel, WaitDialog and FigureTag | A carousel for any content with several items, a dialog for a long step with cancel, a badge with a figure that opens details. |

## 1.2 Advanced analytics

| Priority | Task | Component | Missing |
| --- | --- | --- | --- |
| P1 | [CX-30](IMPLEMENTATION-TASKS.md#cx-30) | Charts that filter | Several chosen values, and the same choice in several charts. |
| P2 | [CX-31](IMPLEMENTATION-TASKS.md#cx-31) | VisualFilterBar | Filters as small charts above a list. |
| P2 | [CX-32](IMPLEMENTATION-TASKS.md#cx-32) | Analytical dashboard | Filters for the whole board, and going from a figure to its records. |
| P3 | [CX-33](IMPLEMENTATION-TASKS.md#cx-33) | ChartExplorer | Choosing measure, dimension and kind of chart. |

## 1.3 Planning and resources

| Priority | Task | Component | Missing |
| --- | --- | --- | --- |
| P1 | [CX-40](IMPLEMENTATION-TASKS.md#cx-40) | GanttChart: links | The other three kinds of links, a delay, times without work for each row. |
| P1 | [CX-42](IMPLEMENTATION-TASKS.md#cx-42) | PlanningCalendar | Month, hours for each row, copying an event, a legend, special days. |
| P2 | [CX-41](IMPLEMENTATION-TASKS.md#cx-41) | Resource allocation | Who works on what, how much, and who has too much. |
| P2 | [CX-43](IMPLEMENTATION-TASKS.md#cx-43) | SinglePlanningCalendar | Moving, stretching and making events in the week of one person. |
| P2 | [CX-44](IMPLEMENTATION-TASKS.md#cx-44) | DateStrip | Days in one row, for one day, several or a period. |
| P3 | [CX-45](IMPLEMENTATION-TASKS.md#cx-45) | Scheduling | Moving what follows, limits for dates, the longest chain. |
| P3 | [CX-46](IMPLEMENTATION-TASKS.md#cx-46) | CalendarCard | The three as one card for a dashboard. |

## 1.4 Smart components

| Priority | Task | Component | Missing |
| --- | --- | --- | --- |
| P1 | [CX-50](IMPLEMENTATION-TASKS.md#cx-50) | Description of data | The same description for React, with rights and texts. |
| P1 | [CX-51](IMPLEMENTATION-TASKS.md#cx-51) | SmartForm | The same in React. |
| P1 | [CX-52](IMPLEMENTATION-TASKS.md#cx-52) | SmartTable | The same in React, with filters and views. |
| P2 | [CX-53](IMPLEMENTATION-TASKS.md#cx-53) | SmartList | Items from a description. |
| P2 | [CX-54](IMPLEMENTATION-TASKS.md#cx-54) | SmartChart | Measures and dimensions from a description. |
| P2 | [CX-55](IMPLEMENTATION-TASKS.md#cx-55) | ConfigurableCard | A card from JSON. |

## 1.5 Components for AI

| Priority | Task | Component | Missing |
| --- | --- | --- | --- |
| P1 | [CX-60](IMPLEMENTATION-TASKS.md#cx-60) | AiNotice and states | A mark for generated content, the notice, and the states waiting, writing, stopped, failed, done. |
| P1 | [CX-61](IMPLEMENTATION-TASKS.md#cx-61) | AiButton | Start, stop and what comes after. |
| P1 | [CX-65](IMPLEMENTATION-TASKS.md#cx-65) | AiReview | Accept, change or refuse a proposal, field by field. |
| P2 | [CX-62](IMPLEMENTATION-TASKS.md#cx-62) | Prompts | Ready prompts, and choices that make up a prompt. |
| P2 | [CX-63](IMPLEMENTATION-TASKS.md#cx-63) | AiWritingAssistant | Help inside a text field and the editor. |
| P2 | [CX-64](IMPLEMENTATION-TASKS.md#cx-64) | Regenerate and versions | Make again, go between versions. |
