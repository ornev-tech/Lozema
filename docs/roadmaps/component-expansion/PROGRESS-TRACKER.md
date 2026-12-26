# Progress

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

A task is merged only with a pull request, and nothing is finished without evidence. Both are checked.

| State | Tasks |
| --- | --- |
| Planned | 38 |
| In progress | 0 |
| Built, not merged | 6 |
| Merged into develop | 6 |
| Verified | 0 |
| Blocked | 0 |

## 1.1 Enterprise component expansion

| Task | Component | State | Pull request | Evidence |
| --- | --- | --- | --- | --- |
| [CX-01](IMPLEMENTATION-TASKS.md#cx-01) | Icon | Merged into develop | [389](https://github.com/Lozema/Lozema/pull/389) | Tabler Icons was taken: one MIT license, where Lucide carries a second one for its older part, only paths, and more subjects of business; `src/Lozema.Core/icons/icon.test.ts`: groups, words, names, direction, own icons; `LozemaIconsTests.cs`: the same icons and own ones on the server; The page Icons of the library shows all 283 with a search; the 57 stand above them |
| [CX-02](IMPLEMENTATION-TASKS.md#cx-02) | FilterBuilder | Merged into develop | [386](https://github.com/Lozema/Lozema/pull/386) | `src/Lozema.React/conditions/conditions.test.ts` and `advanced-choices/choices.test.ts`: every operator in both languages, the same criteria as before; `SalesTests.cs`: the server refuses a field that it does not know; FilterBar and RecordPicker take the conditions over with CX-04 and CX-06, where the third acceptance is proven |
| [CX-03](IMPLEMENTATION-TASKS.md#cx-03) | DateRangePicker | Merged into develop | [386](https://github.com/Lozema/Lozema/pull/386) | `tests/dates/cases.json`, read by `rules.test.ts` and `DateRuleTests.cs`: the same dates on both sides; `tests/browser/dynamic-dates.test.ts`: keyboard, a day that ends while the page is open, errors, 320 pixels |
| [CX-04](IMPLEMENTATION-TASKS.md#cx-04) | FilterBar | Merged into develop | [386](https://github.com/Lozema/Lozema/pull/386), [389](https://github.com/Lozema/Lozema/pull/389) | `tests/browser/filter-set.test.ts`: choosing, ordering, leaving out, removing, focus, 320 pixels, both directions; `tests/app/views.test.ts`: the orders page with it, its old addresses, and the filters each person chose |
| [CX-05](IMPLEMENTATION-TASKS.md#cx-05) | SavedViews | Merged into develop | [389](https://github.com/Lozema/Lozema/pull/389) | `tests/browser/grid-tools.test.ts`: favorites, 24 views with a search, a mark that fails, 320 pixels; `content.test.ts`: what a person may not see is left out and said, broken and older content; `SavedViewTests.cs`: a favorite belongs to one person, rights; `tests/app/views.test.ts`: a moving period, columns and filters after a reload, a view from before |
| [CX-06](IMPLEMENTATION-TASKS.md#cx-06) | RecordPicker | Merged into develop | [388](https://github.com/Lozema/Lozema/pull/388) | `tests/browser/record-picker.test.ts`: 5,000 codes in parts with a failure in between, double, unknown and refused ones, conditions, filters, keyboard, 320 pixels; `codes.test.ts`: Arabic digits, zeros, spaces; Its first load grew from 2.5 to 3 KB; the rest loads with the new parts only |
| [CX-07](IMPLEMENTATION-TASKS.md#cx-07) | TreeView | Planned | - | - |
| [CX-08](IMPLEMENTATION-TASKS.md#cx-08) | TreeGrid | Planned | - | - |
| [CX-09](IMPLEMENTATION-TASKS.md#cx-09) | MessageCenter | Built, not merged | - | `tests/browser/messages.test.ts`: the number in words, the filter, a field in a closed tab, solved messages, a dialog, 320 pixels; `src/Lozema.React/messages/list.test.ts`: order, the same message once; `PageMessagesTests.cs`: the form that the page reads |
| [CX-10](IMPLEMENTATION-TASKS.md#cx-10) | RecordMarks | Built, not merged | - | `tests/browser/record-marks.test.ts`: words and shapes, the person or none, the same mark in four places, a mark that fails and goes back, names in a list, the states of a module; `RecordMarkTests.cs`: marks of one person, the filter, records that may not be opened, the limit, a deleted product; `tests/app/list-panels.test.ts`: star and flag in the product list; One table holds both kinds of marks. The name of a person stands in a mark only when the page gives it, and the guide says that the server decides that |
| [CX-11](IMPLEMENTATION-TASKS.md#cx-11) | NotificationCenter | Planned | - | - |
| [CX-12](IMPLEMENTATION-TASKS.md#cx-12) | Dialog | Built, not merged | - | `tests/browser/work-dialog.test.ts`: keys and pointer in both directions, the edges of the window, a window that shrinks, the whole screen and back, the question about unsaved work, a phone; `src/Lozema.React/work-dialog/place.test.ts`: limits of place and size |
| [CX-13](IMPLEMENTATION-TASKS.md#cx-13) | RichTextEditor | Planned | - | - |
| [CX-14](IMPLEMENTATION-TASKS.md#cx-14) | RichText on the server | Planned | - | - |
| [CX-15](IMPLEMENTATION-TASKS.md#cx-15) | ComboChart | Built, not merged | - | `tests/browser/business-charts.test.ts`: sides of the axes, units, goals, zeros at one height, time from left to right, a phone; `src/Lozema.React/business-charts/axes.test.ts` and `refuse.test.ts`: scales, and pictures that would mislead |
| [CX-16](IMPLEMENTATION-TASKS.md#cx-16) | WaterfallChart and BulletChart | Built, not merged | - | `src/Lozema.React/business-charts/sums.test.ts`: exact sums with decimals and below zero; `tests/browser/waterfall-bullet.test.ts`: where the bars start and end in both directions, words and patterns, the table, steps and rows that open, a phone |
| [CX-17](IMPLEMENTATION-TASKS.md#cx-17) | ScatterChart and BubbleChart | Built, not merged | - | `tests/browser/scatter.test.ts`: order of reading, shapes, areas, points in one place, a press and Enter, a phone, 1,000 points in less than 200 ms; `src/Lozema.React/business-charts/shapes.test.ts`: the area carries the value |
| [CX-18](IMPLEMENTATION-TASKS.md#cx-18) | ChartFrame | Planned | - | - |
| [CX-19](IMPLEMENTATION-TASKS.md#cx-19) | Microcharts | Planned | - | - |
| [CX-20](IMPLEMENTATION-TASKS.md#cx-20) | ActivityFeed and Timeline | Planned | - | - |
| [CX-21](IMPLEMENTATION-TASKS.md#cx-21) | QuickView | Planned | - | - |
| [CX-22](IMPLEMENTATION-TASKS.md#cx-22) | ColorPicker | Planned | - | - |
| [CX-23](IMPLEMENTATION-TASKS.md#cx-23) | Combobox, MultiSelect and ItemList | Planned | - | - |
| [CX-24](IMPLEMENTATION-TASKS.md#cx-24) | Calendar and TimePicker | Planned | - | - |
| [CX-25](IMPLEMENTATION-TASKS.md#cx-25) | MoneyText | Planned | - | - |
| [CX-26](IMPLEMENTATION-TASKS.md#cx-26) | Carousel, WaitDialog and FigureTag | Planned | - | - |
| [CX-27](IMPLEMENTATION-TASKS.md#cx-27) | Milestone check of 1.1 | Planned | - | - |

## 1.2 Advanced analytics

| Task | Component | State | Pull request | Evidence |
| --- | --- | --- | --- | --- |
| [CX-30](IMPLEMENTATION-TASKS.md#cx-30) | Charts that filter | Planned | - | - |
| [CX-31](IMPLEMENTATION-TASKS.md#cx-31) | VisualFilterBar | Planned | - | - |
| [CX-32](IMPLEMENTATION-TASKS.md#cx-32) | Analytical dashboard | Planned | - | - |
| [CX-33](IMPLEMENTATION-TASKS.md#cx-33) | ChartExplorer | Planned | - | - |

## 1.3 Planning and resources

| Task | Component | State | Pull request | Evidence |
| --- | --- | --- | --- | --- |
| [CX-40](IMPLEMENTATION-TASKS.md#cx-40) | GanttChart: links | Planned | - | - |
| [CX-41](IMPLEMENTATION-TASKS.md#cx-41) | Resource allocation | Planned | - | - |
| [CX-42](IMPLEMENTATION-TASKS.md#cx-42) | PlanningCalendar | Planned | - | - |
| [CX-43](IMPLEMENTATION-TASKS.md#cx-43) | SinglePlanningCalendar | Planned | - | - |
| [CX-44](IMPLEMENTATION-TASKS.md#cx-44) | DateStrip | Planned | - | - |
| [CX-45](IMPLEMENTATION-TASKS.md#cx-45) | Scheduling | Planned | - | - |
| [CX-46](IMPLEMENTATION-TASKS.md#cx-46) | CalendarCard | Planned | - | - |

## 1.4 Smart components

| Task | Component | State | Pull request | Evidence |
| --- | --- | --- | --- | --- |
| [CX-50](IMPLEMENTATION-TASKS.md#cx-50) | Description of data | Planned | - | - |
| [CX-51](IMPLEMENTATION-TASKS.md#cx-51) | SmartForm | Planned | - | - |
| [CX-52](IMPLEMENTATION-TASKS.md#cx-52) | SmartTable | Planned | - | - |
| [CX-53](IMPLEMENTATION-TASKS.md#cx-53) | SmartList | Planned | - | - |
| [CX-54](IMPLEMENTATION-TASKS.md#cx-54) | SmartChart | Planned | - | - |
| [CX-55](IMPLEMENTATION-TASKS.md#cx-55) | ConfigurableCard | Planned | - | - |

## 1.5 Components for AI

| Task | Component | State | Pull request | Evidence |
| --- | --- | --- | --- | --- |
| [CX-60](IMPLEMENTATION-TASKS.md#cx-60) | AiNotice and states | Planned | - | - |
| [CX-61](IMPLEMENTATION-TASKS.md#cx-61) | AiButton | Planned | - | - |
| [CX-62](IMPLEMENTATION-TASKS.md#cx-62) | Prompts | Planned | - | - |
| [CX-63](IMPLEMENTATION-TASKS.md#cx-63) | AiWritingAssistant | Planned | - | - |
| [CX-64](IMPLEMENTATION-TASKS.md#cx-64) | Regenerate and versions | Planned | - | - |
| [CX-65](IMPLEMENTATION-TASKS.md#cx-65) | AiReview | Planned | - | - |
