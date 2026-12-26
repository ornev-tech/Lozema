# Version roadmap

<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->

Nothing of Lozema has been released yet. All packages carry 0.1.0, and milestone 8 on GitHub is "Release 0.1.0". That number stays. **1.0** is the name for the finished core after the review of the owner and the Design Freeze; 1.1 to 1.5 follow as the owner named them. No existing release gets another number.

New components and optional properties are a minor release. A change that breaks something is not planned in any of them.

## 1.0 Core completion

The core that is planned already: milestones 5 to 8 on GitHub. No task here, so nothing is counted twice. Its first release keeps the planned number 0.1.0.

- [Milestones of the core](https://github.com/Lozema/Lozema/milestones?state=open)
- [Roadmap of the core](../../ROADMAP.md)

## 1.1 Enterprise component expansion

What every administrative module needs: finding, choosing, filtering, messages, marks, views and charts.

- [CX-01](IMPLEMENTATION-TASKS.md#cx-01) Icon
- [CX-02](IMPLEMENTATION-TASKS.md#cx-02) FilterBuilder
- [CX-03](IMPLEMENTATION-TASKS.md#cx-03) DateRangePicker
- [CX-04](IMPLEMENTATION-TASKS.md#cx-04) FilterBar
- [CX-05](IMPLEMENTATION-TASKS.md#cx-05) SavedViews
- [CX-06](IMPLEMENTATION-TASKS.md#cx-06) RecordPicker
- [CX-07](IMPLEMENTATION-TASKS.md#cx-07) TreeView
- [CX-08](IMPLEMENTATION-TASKS.md#cx-08) TreeGrid
- [CX-09](IMPLEMENTATION-TASKS.md#cx-09) MessageCenter
- [CX-10](IMPLEMENTATION-TASKS.md#cx-10) RecordMarks
- [CX-11](IMPLEMENTATION-TASKS.md#cx-11) NotificationCenter
- [CX-12](IMPLEMENTATION-TASKS.md#cx-12) Dialog
- [CX-13](IMPLEMENTATION-TASKS.md#cx-13) RichTextEditor
- [CX-14](IMPLEMENTATION-TASKS.md#cx-14) RichText on the server
- [CX-15](IMPLEMENTATION-TASKS.md#cx-15) ComboChart
- [CX-16](IMPLEMENTATION-TASKS.md#cx-16) WaterfallChart and BulletChart
- [CX-17](IMPLEMENTATION-TASKS.md#cx-17) ScatterChart and BubbleChart
- [CX-18](IMPLEMENTATION-TASKS.md#cx-18) ChartFrame
- [CX-19](IMPLEMENTATION-TASKS.md#cx-19) Microcharts
- [CX-20](IMPLEMENTATION-TASKS.md#cx-20) ActivityFeed and Timeline
- [CX-21](IMPLEMENTATION-TASKS.md#cx-21) QuickView
- [CX-22](IMPLEMENTATION-TASKS.md#cx-22) ColorPicker
- [CX-23](IMPLEMENTATION-TASKS.md#cx-23) Combobox, MultiSelect and ItemList
- [CX-24](IMPLEMENTATION-TASKS.md#cx-24) Calendar and TimePicker
- [CX-25](IMPLEMENTATION-TASKS.md#cx-25) MoneyText
- [CX-26](IMPLEMENTATION-TASKS.md#cx-26) Carousel, WaitDialog and FigureTag
- [CX-27](IMPLEMENTATION-TASKS.md#cx-27) Milestone check of 1.1

## 1.2 Advanced analytics

Charts that filter, filters that are charts, and dashboards to explore data.

- [CX-30](IMPLEMENTATION-TASKS.md#cx-30) Charts that filter
- [CX-31](IMPLEMENTATION-TASKS.md#cx-31) VisualFilterBar
- [CX-32](IMPLEMENTATION-TASKS.md#cx-32) Analytical dashboard
- [CX-33](IMPLEMENTATION-TASKS.md#cx-33) ChartExplorer

## 1.3 Planning and resources

Gantt with every kind of link, resources, and the planning calendars.

- [CX-40](IMPLEMENTATION-TASKS.md#cx-40) GanttChart: links
- [CX-41](IMPLEMENTATION-TASKS.md#cx-41) Resource allocation
- [CX-42](IMPLEMENTATION-TASKS.md#cx-42) PlanningCalendar
- [CX-43](IMPLEMENTATION-TASKS.md#cx-43) SinglePlanningCalendar
- [CX-44](IMPLEMENTATION-TASKS.md#cx-44) DateStrip
- [CX-45](IMPLEMENTATION-TASKS.md#cx-45) Scheduling
- [CX-46](IMPLEMENTATION-TASKS.md#cx-46) CalendarCard

## 1.4 Smart components

Forms, lists, tables, charts and cards from one description of the data.

- [CX-50](IMPLEMENTATION-TASKS.md#cx-50) Description of data
- [CX-51](IMPLEMENTATION-TASKS.md#cx-51) SmartForm
- [CX-52](IMPLEMENTATION-TASKS.md#cx-52) SmartTable
- [CX-53](IMPLEMENTATION-TASKS.md#cx-53) SmartList
- [CX-54](IMPLEMENTATION-TASKS.md#cx-54) SmartChart
- [CX-55](IMPLEMENTATION-TASKS.md#cx-55) ConfigurableCard

## 1.5 Components for AI

Only the interface, for any provider. No service behind it.

- [CX-60](IMPLEMENTATION-TASKS.md#cx-60) AiNotice and states
- [CX-61](IMPLEMENTATION-TASKS.md#cx-61) AiButton
- [CX-62](IMPLEMENTATION-TASKS.md#cx-62) Prompts
- [CX-63](IMPLEMENTATION-TASKS.md#cx-63) AiWritingAssistant
- [CX-64](IMPLEMENTATION-TASKS.md#cx-64) Regenerate and versions
- [CX-65](IMPLEMENTATION-TASKS.md#cx-65) AiReview

## Gates that stay

Pull requests go to `develop`. The branch `main`, a public release, the Design Freeze and production need the explicit words of the owner. A release ends with one check of everything, such as CX-27; single tasks run the tests of what they touch.
