# Lozema.Bridge

Lozema's look and behavior for the free widgets of the admin framework (`Serenity.Assets`, `Serenity.Corelib`, `Serenity.SleekGrid`, all MIT). <!-- dependency-note -->
It replaces no widget and holds no code of the paid edition.

## The grid alone

An application without the admin framework loads `@lozema/bridge/grid.css` and calls `adaptGrid(grid)` for each table. The [React guide](https://github.com/Lozema/Lozema/blob/develop/docs/guides/en/react.md) has a complete example.

## Records in React

`RecordGrid` from `@lozema/bridge/record-grid` is the grid as a React component for records with columns that people sort: the page gives it the rows and what they are sorted by, and says what opens a record. It needs `@lozema/react`, `@serenity-is/sleekgrid` and the styles of `@lozema/bridge/grid.css`, and stands inside `LozemaProvider`. <!-- dependency-note -->

## Use

A Razor page of an application that references `Lozema.Bridge.csproj` writes `<partial name="_LozemaBridge" />` in its head, after the link to `lozema-core.css`. It loads everything below in the right order, with the texts, dates and numbers of the page's language. A page with a date editor of the framework also writes `ViewData["LozemaCalendar"] = true`, because the calendar is 17 KB that most pages do not need. The dates of the React components have a calendar of their own.

The script of a screen of `examples/Lozema.Admin` is `Modules/<name>/<Name>Page.ts`. `node build/build.mjs` makes `wwwroot/pages/<name>/<Name>Page.js` of it, which the page loads as a module.

Without the partial:

Load the style sheets in this order. The first one is chosen by the direction of the page and brings the framework's own sheets with it, so do not link those again.

```html
<link rel="stylesheet" href="/_content/Lozema.Bridge/framework-rtl.css"> <!-- framework-ltr.css when dir is ltr -->
<link rel="stylesheet" href="/_content/Lozema/lozema-core.css">
<link rel="stylesheet" href="/_content/Lozema.Bridge/lozema-bridge.css">
<link rel="stylesheet" href="/_content/Lozema.Bridge/lozema-bridge-dates.css"> <!-- only with date editors -->
<link rel="stylesheet" media="print" href="/_content/Lozema/lozema-print.css">
<link rel="stylesheet" media="print" href="/_content/Lozema.Bridge/lozema-bridge-print.css">
```

Load the script after the scripts of the grid and of the widgets, and before the scripts of the pages. Every grid and form is adapted from then on; no page has to change. The first script is the calendar of the date editors; without it they are plain date fields of the browser.

```html
<script src="/_content/Lozema.Bridge/flatpickr.min.js"></script> <!-- only with date editors -->
<script src="/Serenity.SleekGrid/index.global.min.js"></script>
<script src="/Serenity.Corelib/index.global.min.js"></script>
<script src="/_content/Lozema.Bridge/lozema-bridge.global.js"></script>
```

In a bundle, call `adaptAllGrids(SleekGrid)` and `adaptForms({ Validator, Culture, tryGetWidget, flatpickr })` from `@lozema/bridge` once instead.

The theme, density and direction come from the root element, as for every other part of Lozema.

Tables have a density of their own, `data-grid-density` on the root element: `compact` (30-pixel rows, also without the attribute) or `comfortable` (36-pixel rows). On a touch screen they are 36 and 48 pixels. Tables on the page follow a change at once, and buttons and fields keep their size. The application saves the choice of each person.

## How it works

- The framework's sheets are loaded in a cascade layer named `framework`. Rules outside a layer win over it whatever their selectors are, so the theme needs no long selectors and no `!important`.
- `!important` works the other way round between layers. The few answers to important or inline rules of the framework are in `theme/utilities.css`, in the layer `lozema-fix`, which is declared first.
- `theme/variables.css` gives the framework's variables the values of tokens. The other files, one for each kind of part, answer rules that have a fixed color or a fixed side.
- A part never names a theme. Every value is a token of `@lozema/core`.

## What the grid adapter does

- Names the parts of the table for screen readers: the size of the whole list, the names and the sorted column, and the place of each cell, also across pages and pinned columns. A list is a `table`; one with `enableCellNavigation` is a `grid`.
- Sorts with Enter or Space on a column name, and with Shift for a further column.
- With `enableCellNavigation`, puts the focus on the cell itself instead of a hidden element.
- Gives the rows the height of the chosen table density (`--lz-table-row`). A page that sets `rowHeight` keeps its own.
- Draws the rows during a fast scroll and not 50 ms after it.

## Conditions and groups of a list

`@lozema/bridge/lists` joins the controls of `@lozema/react/grid-tools` to a list of the framework.

- `toCriteria(conditions, fields, zone)` makes the `Criteria` of the list request from the conditions of `QueryBar` or `ColumnFilter`. `fields` names the kind of each field: `text`, `number`, `date`, `moment`, `choice` or `key` (a choice whose values are numbers or yes and no, such as the number of a category). A day on a `moment` is that day in the zone of the reader.
- `groupRows(grid, groups)` groups the rows by the fields of `GroupingBar`. The server sorts by the groups first. The rows of a group are those of the loaded page.

A condition that a text contains something is sent as `like`. PostgreSQL then compares the letters as they are; `SearchListHandler` of `examples/Lozema.Admin` follows the Arabic rules instead. The orders page there uses both functions.

## A list with its own controls

`ListGrid` from `@lozema/bridge/list-grid` is the list of a page whose search and filters stand above it in React. It extends `EntityGrid` of the framework, so columns, paging and permissions work as they do there. A page writes a subclass:

| Member | What it does |
| --- | --- |
| `toRequest(filters)` | Says what the filters of the page mean for the list service. Required |
| `phoneLines()` | The fields of each line of a card. Below 768 pixels a record is a card and nothing has to be moved sideways. Required |
| `fit(columns)` | Shares out the width. A column gives way down to its `minWidth`, so the last one is not cut |
| `conditionOf(field)` | The name of a condition, for a column whose field is called otherwise |
| `filterBy`, `prepare`, `groupBy` | Ask again with other filters; set filters and order before the first request; group by columns |
| `order`, `hearOrder` | The order that the reader chose, for an address or a saved view |
| `hearHeaders` | Calls with each header, for controls such as `ColumnFilter` |
| `exportRequest` | What the list shows now on all its pages |
| option `layout` | `{ content, keep }`: how a person arranged the list. The page keeps the text, such as with the account. With it columns can be pinned at both ends |
| `holdColumns`, `hasOwnColumns`, `hearColumns` | For saved views with columns of their own: while one is open, changes to the columns belong to it, and what the person arranged stays |
| `wantedFilters`, `keepFilters` | The filters that the person wants above the list, for `FilterSet` |
| `usualColumns`, `wantsCards`, `keepCards` | Takes back what the person arranged; whether the person wants cards |

The number of rows on a page is kept on the device, for every list. The lists of `examples/Lozema.Admin` are built on it.

## What a person changes in a list

`@lozema/bridge/list-parts` is a file of its own. Its functions belong to the components of `@lozema/react/grid-panels`; the look is in `lozema-grid-panels.css`.

- `arrangedColumns(list)`, `arrangeColumns(list, columns)` and `widenColumn(list, id, step)` are what `ColumnChooser` needs: which columns there are, their order, which are pinned at the start (`true`) or at the end (`'end'`), and their width. A column with `togglable: false` always stays.
- `cardsOf(list, { title, selection })` shows the rows as cards on any screen. Order, filters, pages, groups and chosen rows are those of the table. Cells are not edited in cards.
- `openRows(list, { render, name })` opens rows that show something below them. `render` is called when a row is opened, may load, and its failure offers to try again. Open rows stay open when the list is read again. The details stand beside pinned columns, and longer ones than `height` scroll.
- `hearRowMenu(list, tell)` tells of a right press, a long press or the menu key on a row, for `RowMenu`.
- `tellProblem(list)` says above the rows why they could not be loaded, with a button to ask again.
- `readInOrder(list)` is for readers of the screen: with an order of several columns each one says its place and direction, and the rows stand in the page in the order in which they are seen, also after scrolling up.
- `showTotals(list, { label, columns, read })` writes totals below a list with `showFooterRow: true`. The label says whether they cover the page or all results; `read` asks the server for those of all results. `withTotals(text, rows, totals)` puts sums behind the title of a group.
- `shownRows(list)` gives the visible columns and the rows of the page, for `ExportDialog`.

`@lozema/bridge/list-summaries` writes more than sums below a list and with its groups: average, count, smallest, largest, and own formulas from any columns. Where a column offers several, the person chooses, and `ListGrid` keeps the choice with the arrangement of the columns. Empty cells count for nothing, dates have a first and a last, and sums are exact to the last decimal place.

```ts
import { ratio, showSummaries, SUMMARY_ROW } from '@lozema/bridge/list-summaries';

/* In getSlickOptions(): { ...super.getSlickOptions(), ...SUMMARY_ROW } */
showSummaries(list, {
  label: 'This page', choose: column => `Number below ${column}`, chosen: list.wantedSummaries, onChoose: chosen => list.keepSummaries(chosen),
  columns: { Total: { sum: { name: 'Sum', of: 'sum' }, average: { name: 'Average', of: 'average' }, perItem: { name: 'Per item', of: get => ratio(get('sum', 'Total'), get('sum', 'LineCount')) } } },
});
```

`@lozema/bridge/list-local` is for lists that have all their rows in the page. `holdRows` searches, filters and sorts them there and asks no server: words in any order by the Arabic rules, names in the order of the language, empty values last. `holdTree` does the same for a tree and keeps each row below its parent. Both are called in `afterInit()` of a list whose `usePager()` answers false. The pages `/warehouses` and `/categories` of the admin application use them.

```ts
import { holdRows } from '@lozema/bridge/list-local';

this.held = holdRows<Warehouse>(this, { text: one => `${one.Code} ${one.ArabicName}`, fits: one => !onlyActive || one.IsActive === 1 });
/* Later, from the search field: */
grid.held.show('جدة');
```

A reader of Arabic can choose Arabic digits: write `data-digits="arab"` on `<html>`, give `LozemaProvider` the same `digits`, and format cells with that reader. The framework writes the numbers of its pager itself; `pagersInArabic()` of `@lozema/bridge/pager-digits` shows them in Arabic digits and lets a page number be typed in either. Values, requests and files keep the plain numbers.

`@lozema/bridge/list-keys` is for lists with `enableCellNavigation: true`: with `chooseWithArrows(list, selection)` Shift and the arrows take the rows along, and with `reachTotals(list)` the arrow down goes from the last row to the totals.

```ts
import { openRows } from '@lozema/bridge/list-parts';

openRows<Order>(list, { name: order => String(order.OrderId), render: async (order, place, signal) => { /* fill the place */ } });
```

## What the form adapter does

It watches the page for the forms, editors and toolbars of the framework and repairs what a style sheet cannot. The form still comes from the C# class; nothing is declared twice.

- Writes the message of an error below its field and ties it to the field. The framework shows a mark, and the words only to a resting mouse.
- Shows the hint of a definition below the field.
- Tells screen readers which field is required or wrong, also for the control that stands in front of a list.
- Reads numbers typed or pasted in Arabic digits, with the limits and decimal places of the field.
- Reads dates typed or pasted in Arabic digits, and writes the separators after them.
- Gives the calendar of a date the month and day names of the page language, a name, the arrow keys in the direction of reading, and a round for Tab through month, year, day and time. Escape closes the calendar and not the dialog around it.
- Opens the number keys of a phone when the field takes no minus sign.
- Moves between tabs with the arrow keys in the direction of reading, and closes a section with Enter or Space.
- Names the buttons beside a date and the remove marks of chosen values, and marks disabled buttons of a toolbar.

The adapter sets `Validator.defaults.errorElement` to `span`. A page that passes its own `errorElement` keeps it.

## React and the framework on one page

`@lozema/bridge/react` is a file of its own, so a page without React does not load it.

```tsx
import { connectReact } from '@lozema/bridge/react';

export const { EditorView, WidgetView, mountReact } = connectReact({ Fluent }); // once for the application

<Field label="السعر" required>
  <EditorView type={DecimalEditor} options={{ maxValue: '99999.99' }} value={price} onChange={setPrice} />
</Field>
<WidgetView type={OrderGrid} onReady={setGrid} />
```

- `EditorView` is an editor of the framework as a React field. It takes its name, hint and error from `Field`.
- `WidgetView` holds any other widget. `onReady` gives the widget, and `null` when it goes; send rows to a grid from an effect.
- `mountReact(place, content)` draws React inside an element of the framework, such as the content of a dialog, and goes with it.
- `options` are read once. Give the component another `key` to start again with other options.
- Write only the part of a page in React that needs it. A list or a form of the application stays a plain widget.

## Editing in a list, long lists and trees

`@lozema/bridge/rows` is a file of its own, for the pages whose list needs one of these.

```ts
import { adaptTree, editCells, loadWhileScrolling } from '@lozema/bridge/rows';

editCells(this, {
  columns: { Name: { kind: 'text', required: true }, Price: { kind: 'number', decimals: 2, min: 0 } },
  onSave: async changes => { /* save all, return the rows that were refused */ },
});
```

- `editCells` changes cells in place: Enter or F2 opens a cell, Escape leaves it. Changed cells are marked, Ctrl+Z goes back step by step, and one Save sends all changes together. What the server refuses stays marked with its reason. The grid options need `enableCellNavigation: true`. The server checks rights and values again. An open cell keeps what is typed when the window changes or the keyboard of a phone comes up.
- `loadWhileScrolling(list)` replaces the pages: `usePager()` returns `false`, and the next rows are asked for shortly before the end. The size of the whole list is always shown, and a failed part can be tried again. Nothing is read while somebody writes in a cell. Together with `editCells` a long list can be changed without its dialog, as in the texts page of `examples/Lozema.Admin`.
- `adaptTree(list)` comes after `new TreeGridMixin(...)`. It tells screen readers the level and state of each row, and opens and closes branches with the arrow keys in the direction of reading.

## Known limits

- A list that loads while scrolling keeps the rows it has read in the page, and its order is made by the server.

- When a table is sorted by several columns, only the first one is announced as sorted: ARIA allows one.
- A typed day that the month does not have moves on: 31/02/2026 becomes 03/03/2026 in the field. This is how the framework reads dates.
- The calendar is Gregorian. Hijri dates exist only in the date fields of the library.
- The remove marks of chosen values are reached with Backspace in the list, not with Tab.
- Columns are resized and moved with the mouse only.
- When the reader asks for less motion, the framework stops every animation on the page, the ones of Lozema included.
