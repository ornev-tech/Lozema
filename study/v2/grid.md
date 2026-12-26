# The data grid, feature by feature

<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->

Every feature that the owner named on 2026-12-24. "On a real page" means that a person can use it in the application, not only a test.

| State | Number |
| --- | --- |
| On a real page | 48 |
| Built, on no page | 0 |
| Partly built | 0 |
| Not built | 0 |
| Together | 48 |

| Feature | Entry | State | Where | DevExtreme option | Ant Design option | To know |
| --- | --- | --- | --- | --- | --- | --- |
| Main data grid<br>الجدول الرئيسي | LZ-GRD-01 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | DataGrid | Table | – |
| Reusable simple table<br>جدول بسيط | LZ-GRD-02 | On a real page | [SimpleTable.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/simple-table/SimpleTable.tsx) | DataGrid | Table | – |
| Local data<br>بيانات محلية | LZ-GRD-01 | On a real page | [local.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/local.ts) | dataSource | dataSource | The pages of warehouses and categories |
| Server-side data<br>بيانات من الخادم | LZ-GRD-01 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | remoteOperations | onChange | – |
| Sorting<br>الترتيب | LZ-GRD-01 | On a real page | [accessibility.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/grid/accessibility.ts) | sorting | sorter | – |
| Multi-column sorting<br>الترتيب بعدة أعمدة | LZ-GRD-01 | On a real page | [accessibility.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/grid/accessibility.ts) | sorting.mode | sorter.multiple | With Shift. ARIA allows one sorted column, so each of them says its place and direction in its description |
| Filters above the list<br>التصفية فوق القائمة | LZ-GRD-05 | On a real page | [FilterBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/filters/FilterBar.tsx) | filterPanel | – | – |
| Column filters<br>تصفية الأعمدة | LZ-GRD-06 | On a real page | [ColumnFilter.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ColumnFilter.tsx) | filterRow | filterDropdown | – |
| Excel-style value lists<br>قائمة القيم مثل Excel | LZ-GRD-06 | On a real page | [ColumnFilter.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ColumnFilter.tsx) | headerFilter | filters | – |
| Query builder<br>منشئ الاستعلام | LZ-GRD-07, LZ-FRM-09 | On a real page | [QueryBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/QueryBar.tsx) | filterBuilder | – | The typed bar is on pages, the builder with groups is on none |
| Search<br>البحث | LZ-GRD-04 | On a real page | [FilterBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/filters/FilterBar.tsx) | searchPanel | – | – |
| Pages<br>ترقيم الصفحات | LZ-GRD-03 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | pager | pagination | – |
| Rows on a page<br>عدد الصفوف في الصفحة | LZ-GRD-03 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | pager.allowedPageSizes | pagination.pageSizeOptions | – |
| Choosing rows<br>اختيار الصفوف | LZ-GRD-08 | On a real page | [keys.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/keys.ts) | selection | rowSelection | With Space, and with Shift and the arrows |
| Select all<br>اختيار الكل | LZ-GRD-08 | On a real page | [ChosenBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ChosenBar.tsx) | selection.allowSelectAll | rowSelection.selections | Up to 1,000 results at once |
| Bulk actions<br>إجراءات جماعية | LZ-GRD-09 | On a real page | [ChosenBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ChosenBar.tsx) | – | – | – |
| Column chooser<br>اختيار الأعمدة | LZ-GRD-10 | On a real page | [ColumnChooser.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ColumnChooser.tsx) | columnChooser | – | – |
| Column width<br>عرض العمود | LZ-GRD-11 | On a real page | [columns.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/columns.ts) | allowColumnResizing | – | – |
| Column order<br>ترتيب الأعمدة | LZ-GRD-10 | On a real page | [columns.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/columns.ts) | allowColumnReordering | – | – |
| Column pinning by the user<br>تثبيت الأعمدة | LZ-GRD-11 | On a real page | [columns.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/columns.ts) | columnFixing | fixed | At the start and at the end |
| Header stays in view<br>رأس ثابت | LZ-GRD-01 | On a real page | [findings.test.ts](https://github.com/Lozema/Lozema/tree/develop/tests/app/findings.test.ts) | scrolling | sticky | Finding F-004 |
| Grouping<br>التجميع | LZ-GRD-13 | On a real page | [GroupingBar.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/GroupingBar.tsx) | groupPanel | – | The rows of a group are those of the loaded page |
| Totals of a group<br>إجمالي المجموعة | LZ-GRD-14 | On a real page | [totals.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/totals.ts) | summary.groupItems | – | Of the rows on the loaded page. Sums, averages, smallest, largest, counts and own formulas |
| Grand totals<br>الإجمالي العام | LZ-GRD-14 | On a real page | [totals.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/totals.ts) | summary.totalItems | summary | Sums, averages, smallest, largest, counts and own formulas |
| Expandable detail rows<br>صف تتفتح تفاصيله | LZ-GRD-15 | On a real page | [details.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/details.ts) | masterDetail | expandable | – |
| Master and detail<br>سجل رئيسي وتفاصيله | LZ-GRD-15, LZ-ADM-04 | On a real page | [details.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/details.ts) | masterDetail | expandable | Below the row, or beside the list as a split view |
| Editing cells<br>تعديل الخلايا | LZ-GRD-16 | On a real page | [edit.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/edit.ts) | editing | – | – |
| Checking values<br>فحص القيم | LZ-GRD-16 | On a real page | [edit.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/edit.ts) | editing | – | – |
| Saving many changes at once<br>حفظ عدة تغييرات معًا | LZ-GRD-16 | On a real page | [changes.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/changes.ts) | editing.mode | – | – |
| Row actions<br>إجراءات الصف | LZ-ACT-10 | On a real page | [RowActions.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/actions/RowActions.tsx) | columns.buttons | – | – |
| Context menu<br>قائمة الزر الأيمن | LZ-OVL-05 | On a real page | [menu.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/menu.ts) | onContextMenuPreparing | onRow | On the products page. Other lists have the menu button of the row |
| Virtual scrolling<br>تمرير القوائم الطويلة | LZ-GRD-17 | On a real page | [endless.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/endless.ts) | scrolling.mode | virtual | – |
| Loading while scrolling<br>التحميل أثناء التمرير | LZ-GRD-17 | On a real page | [endless.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/endless.ts) | scrolling.mode | – | – |
| Tree grid<br>جدول شجري | LZ-GRD-18 | On a real page | [local-tree.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/local-tree.ts) | TreeList | expandable | The page of categories |
| Pivot table<br>جدول محوري | LZ-GRD-19 | On a real page | [PivotTable.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/pivot-table/PivotTable.tsx) | PivotGrid | – | – |
| Card view<br>عرض البطاقات | LZ-GRD-22 | On a real page | [cards.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/cards.ts) | CardView | – | – |
| Switch between list and cards<br>التبديل بين القائمة والبطاقات | LZ-GRD-22 | On a real page | [ViewSwitch.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ViewSwitch.tsx) | – | – | – |
| Saved views<br>طرق عرض محفوظة | LZ-GRD-12 | On a real page | [SavedViews.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/SavedViews.tsx) | stateStoring | – | – |
| Choices kept for the person<br>تفضيلات المستخدم | LZ-GRD-10, LZ-GRD-12 | On a real page | [SavedViews.cs](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Settings/SavedViews.cs) | stateStoring | – | – |
| Density<br>كثافة الصفوف | LZ-GRD-01 | On a real page | [row-height.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/grid/row-height.ts) | – | size | Finding F-038 |
| Export dialog<br>نافذة التصدير | LZ-GRD-20 | On a real page | [ExportDialog.tsx](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.React/grid-tools/ExportDialog.tsx) | export | – | – |
| CSV and Excel files<br>ملفات CSV وExcel | LZ-GRD-20 | On a real page | [sendFile.ts](https://github.com/Lozema/Lozema/tree/develop/examples/Lozema.Admin/Modules/Shared/sendFile.ts) | export.formats | – | – |
| Print view<br>الطباعة | LZ-FND-10 | On a real page | [print.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/grid/print.ts) | – | – | – |
| Loading state<br>حالة التحميل | LZ-GRD-01 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | loadPanel | loading | – |
| Empty state<br>حالة الخلو | LZ-GRD-01 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | noDataText | locale | – |
| Error state<br>حالة الخطأ | LZ-GRD-01 | On a real page | [problem.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/rows/problem.ts) | errorRowEnabled | – | – |
| Phone layout<br>شكل الهاتف | LZ-GRD-22 | On a real page | [list-grid.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/list-grid.ts) | columnHidingEnabled | responsive | – |
| Right to left<br>من اليمين إلى اليسار | LZ-GRD-01 | On a real page | [accessibility.ts](https://github.com/Lozema/Lozema/tree/develop/src/Lozema.Bridge/grid/accessibility.ts) | rtlEnabled | – | – |

The findings F-002, F-004, F-036 and F-038 are not closed by this table. They stay open until their own conditions are met.
