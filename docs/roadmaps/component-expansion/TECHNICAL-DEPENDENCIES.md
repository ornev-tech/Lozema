# Technical dependencies

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

## Order of 1.1

Tasks of one step do not wait for each other.

1. [CX-01](IMPLEMENTATION-TASKS.md#cx-01) Icon, [CX-02](IMPLEMENTATION-TASKS.md#cx-02) FilterBuilder, [CX-03](IMPLEMENTATION-TASKS.md#cx-03) DateRangePicker, [CX-07](IMPLEMENTATION-TASKS.md#cx-07) TreeView, [CX-09](IMPLEMENTATION-TASKS.md#cx-09) MessageCenter, [CX-12](IMPLEMENTATION-TASKS.md#cx-12) Dialog, [CX-14](IMPLEMENTATION-TASKS.md#cx-14) RichText on the server, [CX-15](IMPLEMENTATION-TASKS.md#cx-15) ComboChart, [CX-22](IMPLEMENTATION-TASKS.md#cx-22) ColorPicker, [CX-23](IMPLEMENTATION-TASKS.md#cx-23) Combobox, MultiSelect and ItemList, [CX-24](IMPLEMENTATION-TASKS.md#cx-24) Calendar and TimePicker, [CX-25](IMPLEMENTATION-TASKS.md#cx-25) MoneyText
2. [CX-04](IMPLEMENTATION-TASKS.md#cx-04) FilterBar, [CX-06](IMPLEMENTATION-TASKS.md#cx-06) RecordPicker, [CX-08](IMPLEMENTATION-TASKS.md#cx-08) TreeGrid, [CX-10](IMPLEMENTATION-TASKS.md#cx-10) RecordMarks, [CX-11](IMPLEMENTATION-TASKS.md#cx-11) NotificationCenter, [CX-13](IMPLEMENTATION-TASKS.md#cx-13) RichTextEditor, [CX-16](IMPLEMENTATION-TASKS.md#cx-16) WaterfallChart and BulletChart, [CX-17](IMPLEMENTATION-TASKS.md#cx-17) ScatterChart and BubbleChart, [CX-18](IMPLEMENTATION-TASKS.md#cx-18) ChartFrame, [CX-20](IMPLEMENTATION-TASKS.md#cx-20) ActivityFeed and Timeline, [CX-26](IMPLEMENTATION-TASKS.md#cx-26) Carousel, WaitDialog and FigureTag
3. [CX-05](IMPLEMENTATION-TASKS.md#cx-05) SavedViews, [CX-19](IMPLEMENTATION-TASKS.md#cx-19) Microcharts, [CX-21](IMPLEMENTATION-TASKS.md#cx-21) QuickView
4. [CX-27](IMPLEMENTATION-TASKS.md#cx-27) Milestone check of 1.1

## Later releases

| Task | Component | Waits for |
| --- | --- | --- |
| [CX-30](IMPLEMENTATION-TASKS.md#cx-30) | Charts that filter | [CX-18](IMPLEMENTATION-TASKS.md#cx-18), [CX-04](IMPLEMENTATION-TASKS.md#cx-04) |
| [CX-31](IMPLEMENTATION-TASKS.md#cx-31) | VisualFilterBar | [CX-30](IMPLEMENTATION-TASKS.md#cx-30) |
| [CX-32](IMPLEMENTATION-TASKS.md#cx-32) | Analytical dashboard | [CX-30](IMPLEMENTATION-TASKS.md#cx-30) |
| [CX-33](IMPLEMENTATION-TASKS.md#cx-33) | ChartExplorer | [CX-18](IMPLEMENTATION-TASKS.md#cx-18) |
| [CX-40](IMPLEMENTATION-TASKS.md#cx-40) | GanttChart: links | nothing |
| [CX-41](IMPLEMENTATION-TASKS.md#cx-41) | Resource allocation | [CX-40](IMPLEMENTATION-TASKS.md#cx-40) |
| [CX-42](IMPLEMENTATION-TASKS.md#cx-42) | PlanningCalendar | nothing |
| [CX-43](IMPLEMENTATION-TASKS.md#cx-43) | SinglePlanningCalendar | [CX-42](IMPLEMENTATION-TASKS.md#cx-42) |
| [CX-44](IMPLEMENTATION-TASKS.md#cx-44) | DateStrip | [CX-24](IMPLEMENTATION-TASKS.md#cx-24) |
| [CX-45](IMPLEMENTATION-TASKS.md#cx-45) | Scheduling | [CX-40](IMPLEMENTATION-TASKS.md#cx-40), [CX-41](IMPLEMENTATION-TASKS.md#cx-41) |
| [CX-46](IMPLEMENTATION-TASKS.md#cx-46) | CalendarCard | [CX-24](IMPLEMENTATION-TASKS.md#cx-24) |
| [CX-50](IMPLEMENTATION-TASKS.md#cx-50) | Description of data | nothing |
| [CX-51](IMPLEMENTATION-TASKS.md#cx-51) | SmartForm | [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-09](IMPLEMENTATION-TASKS.md#cx-09) |
| [CX-52](IMPLEMENTATION-TASKS.md#cx-52) | SmartTable | [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-05](IMPLEMENTATION-TASKS.md#cx-05) |
| [CX-53](IMPLEMENTATION-TASKS.md#cx-53) | SmartList | [CX-50](IMPLEMENTATION-TASKS.md#cx-50) |
| [CX-54](IMPLEMENTATION-TASKS.md#cx-54) | SmartChart | [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-33](IMPLEMENTATION-TASKS.md#cx-33) |
| [CX-55](IMPLEMENTATION-TASKS.md#cx-55) | ConfigurableCard | [CX-50](IMPLEMENTATION-TASKS.md#cx-50), [CX-46](IMPLEMENTATION-TASKS.md#cx-46) |
| [CX-60](IMPLEMENTATION-TASKS.md#cx-60) | AiNotice and states | nothing |
| [CX-61](IMPLEMENTATION-TASKS.md#cx-61) | AiButton | [CX-60](IMPLEMENTATION-TASKS.md#cx-60), [CX-01](IMPLEMENTATION-TASKS.md#cx-01) |
| [CX-62](IMPLEMENTATION-TASKS.md#cx-62) | Prompts | [CX-61](IMPLEMENTATION-TASKS.md#cx-61) |
| [CX-63](IMPLEMENTATION-TASKS.md#cx-63) | AiWritingAssistant | [CX-62](IMPLEMENTATION-TASKS.md#cx-62), [CX-64](IMPLEMENTATION-TASKS.md#cx-64) |
| [CX-64](IMPLEMENTATION-TASKS.md#cx-64) | Regenerate and versions | [CX-61](IMPLEMENTATION-TASKS.md#cx-61) |
| [CX-65](IMPLEMENTATION-TASKS.md#cx-65) | AiReview | [CX-60](IMPLEMENTATION-TASKS.md#cx-60), [CX-09](IMPLEMENTATION-TASKS.md#cx-09) |

## Limits that hold

- `lozema-core.css`, `lozema-react.js` and the module kit are almost at their limits (`tests/budgets/`). A new part gets an entry and a style file of its own. Limits are not raised for it.
- Changes to public properties are optional ones. The meaning of an existing one stays.
- No new package without need. CX-01 takes drawings and not a package. CX-13 uses the editor that is there. Charts stay own SVG.
- Licenses: only MIT, ISC, BSD and Apache 2.0, each named in `THIRD-PARTY-NOTICES.md`.
- What a component hides is no protection. Rights, checks and states are decided by the server each time.
- Rules that the page and the server both apply (dates, conditions, formatted text, plans) share one file of cases, as the formula does in `tests/formula/cases.json`.
- CX-05 and CX-10 add tables. They only add, and going back leaves the old version working.
