# React components

Language, fields, icons and the data grid in a React application.

## Tell the components the language

Put `LozemaProvider` once around the application. Every component below it speaks that language and writes numbers and dates in it. Without a provider the components speak Arabic.

```tsx
import { LozemaProvider, Toasts } from '@lozema/react';
import type { ReactNode } from 'react';

export const Frame = ({ children }: { children: ReactNode }) => (
  <LozemaProvider language="en" digits="latn" dates={{ weekStart: 0, timeZone: 'Asia/Riyadh' }}>
    {children}
    <Toasts />
  </LozemaProvider>
);
```

`Toasts` shows short messages and speaks for screen readers. Put it on the page once.

### Theme and direction too

`ThemeProvider` takes everything that `LozemaProvider` takes, and also writes `lang`, `dir`, the theme and the density on the page. An application without a server needs nothing else. With `part` it draws a box with a look of its own.

```tsx
import { ThemeProvider } from '@lozema/react/shell';
import type { ReactNode } from 'react';

export const Whole = ({ children }: { children: ReactNode }) => (
  <ThemeProvider language="en" theme="device" density="compact">{children}</ThemeProvider>
);
```

Write the same values in `index.html`, so that the page does not flash before React starts.

## The frame of the application

`AppShell` draws the header, the side menu, the drawer of a phone, the quick search and the notices around your pages. `onNavigate` hands a link to your router.

```tsx
import { AppShell, type ShellSection } from '@lozema/react/shell';
import type { ReactNode } from 'react';

const menu: ShellSection[] = [
  { id: 'start', icon: 'chart', pages: [{ id: 'dashboard', name: 'Dashboard', icon: 'chart', href: '/' }] },
  { id: 'sales', title: 'Sales', icon: 'cart', pages: [{ id: 'orders', name: 'Orders', icon: 'cart', href: '/orders' }] },
];

export function Pages({ page, open, children }: { page: string; open: (href: string) => void; children: ReactNode }) {
  return (
    <AppShell
      menu={menu}
      current={page}
      onNavigate={(href, event) => {
        event.preventDefault();
        open(href);
      }}
    >
      {children}
    </AppShell>
  );
}
```

Put it around the router once. The menu protects nothing: the server checks every page.

## Take only what you need

Common components are in `@lozema/react`. Larger ones have a file of their own, and some need a second style sheet.

| Import | What is in it | Style sheet besides `styles.css` |
| --- | --- | --- |
| `@lozema/react` | Buttons, fields, choices, dates, dialogs, messages, tabs, forms | - |
| `@lozema/react/content` | Cards, lists, accordion, activity | - |
| `@lozema/react/shell` | Frame of the application, theme, links | - |
| `@lozema/react/simple-table` | Table, cards and pages of a list | `@lozema/core/simple-table.css` |
| `@lozema/bridge/record-grid` | Records in columns that people sort, on the data grid | `@lozema/bridge/grid.css` |
| `@lozema/react/kanban` | Cards in columns | `@lozema/core/kanban.css` |
| `@lozema/react/charts` | Line and column charts, key figures | `@lozema/core/charts.css` |
| `@lozema/react/advanced-forms` | Phone, tags, slider, color, icon | `@lozema/core/advanced-forms.css` |
| `@lozema/react/advanced-choices` | Tree select, transfer list, filter builder | `@lozema/core/advanced-forms.css` |
| `@lozema/react/rich-text` | Editor for formatted text | `@lozema/core/rich-text.css` |
| `@lozema/react/event-calendar` | Records in a month | `@lozema/core/event-calendar.css` |
| `@lozema/react/advanced-charts` | Donut, gauge, funnel, share bar | `@lozema/core/charts.css` and `@lozema/core/advanced-data.css` |
| `@lozema/react/advanced-records`, `grid-tools`, `grid-import`, `pivot-table`, `record-picker`, `image-manager` | Parts for pages with much data | `@lozema/core/advanced-data.css` |
| `@lozema/react/special-charts` | Flows between groups, tree map, polar chart, choosing a period on a chart | `@lozema/core/special-charts.css` |
| `@lozema/react/diagram` | Steps and the lines between them, to read or to change | `@lozema/core/diagram.css` |
| `@lozema/react/tour` | A walk through a new page | `@lozema/core/tour.css` |
| `@lozema/react/conditions` | The conditions without a component: criteria for the server, and each condition in words. `advanced-choices` has them too | - |
| `@lozema/react/dynamic-dates` | Periods that move with the calendar. The server reads them with `DateRule` of the C# package | - |
| `@lozema/react/filter-set` | Filters that people choose, include and exclude by | `@lozema/core/filter-set.css` |
| `@lozema/react/messages` | All messages of a page in one place, each leading to its field. The server sends them with `PageMessages` of the C# package | `@lozema/core/messages.css` |
| `@lozema/react/work-dialog` | A dialog that people move, resize and fill the screen with | `@lozema/core/work-dialog.css` |
| `@lozema/react/record-marks` | Draft, locked, flagged, favorite and the states of your module, the same in every place | `@lozema/core/record-marks.css` |
| `@lozema/react/business-charts` | Charts for reports: columns and lines with two axes and goals, a waterfall, values against their targets, and points and bubbles | `@lozema/core/charts.css`, `@lozema/core/business-charts.css` |
| `@lozema/react/view-content` | What a saved view holds, written as text for the server and read back safely | - |
| `@lozema/react/formula` | Formulas from fields and functions. The server works them out with `Formula` of the C# package | `@lozema/core/formula.css` |
| `@lozema/react/file-manager` | Folders and files of a server, see `MapLozemaFiles` in the [C# guide](csharp.md) | `@lozema/core/file-manager.css` |
| `@lozema/react/document-viewer` | PDF, pictures, text, and what is in Word, Excel and PowerPoint files | `@lozema/core/document-viewer.css` |

## Size

Bundlers leave out what you do not import. Measured after gzip, without React:

| What the application uses | Size |
| --- | --- |
| One function of the core | 2 KB |
| One button | 7 KB |
| A form with five kinds of fields | 15 KB |
| Everything in `@lozema/react` | 37 KB |

The words of both languages are part of every size. The editor for formatted text is by far the largest file, about 140 KB. Load it only on the page that needs it.

## A form

`Field` links the label, the hint and the error to the control inside it. Values are always data: a number or `null`, a day as `2026-12-24`.

```tsx
import { Button, DatePicker, Field, MoneyInput } from '@lozema/react';
import { useState } from 'react';

export function PriceForm({ onSave }: { onSave: (price: number, from: string) => void }) {
  const [price, setPrice] = useState<number | null>(null);
  const [from, setFrom] = useState<string | null>(null);
  const [tried, setTried] = useState(false);
  return (
    <form
      noValidate
      onSubmit={event => {
        event.preventDefault();
        setTried(true);
        if (price !== null && from !== null) onSave(price, from);
      }}
    >
      <Field label="Price" required error={tried && price === null ? 'Enter the price' : undefined}>
        <MoneyInput currency="SAR" min={0} value={price} onChange={setPrice} />
      </Field>
      <Field label="Valid from" required error={tried && from === null ? 'Choose a day' : undefined}>
        <DatePicker value={from} onChange={setFrom} />
      </Field>
      <Button type="submit" variant="main">Save</Button>
    </form>
  );
}
```

A price typed as `١٢٥٠` arrives as the number `1250`.

## Icons

```tsx
import { Icon, IconButton } from '@lozema/react';

export const Tools = () => (
  <p>
    <Icon name="box" /> Products <IconButton icon="edit" label="Edit the product" />
  </p>
);
```

An icon is decoration. The text beside it or the `label` of the button carries the name. TypeScript lists the names of all icons.

The 57 basic icons are known by name: `<Button icon="plus">`. For the subjects of a module there are 283 more, with money, people, stock, transport, places, production and health. Import only what you show, and the bundler leaves out the others:

```tsx
import { Button } from '@lozema/react';
import { truck, wallet } from '@lozema/core/icons';

export const Actions = () => (
  <>
    <Button icon={truck}>Ship</Button>
    <Button icon={wallet}>Pay</Button>
  </>
);
```

An icon of your own is one path on a grid of 24. Give `turns: true` to one that points along the line of reading, so that it turns around in Arabic:

```tsx
import type { IconDrawing } from '@lozema/core';

export const gate: IconDrawing = { name: 'farm.gate', path: 'M4 6v12M20 6v12M4 9h16M4 15h16' };
```

- When the name comes from data, `registerIcons([truck, gate])` makes these icons known and `findIcon(name)` gives them back. Both come from `@lozema/core/icon-names`.
- `IconPicker` offers the library with `groups={iconGroups}` from `@lozema/core/icon-library`. That file holds all icons with their Arabic and English words.
- On the server `LozemaIcons.Of("truck")` draws every icon of the library, and `LozemaIcons.Add("farm.gate", path)` adds your own.

## Records in the data grid

`RecordGrid` shows records in columns that people sort. The page or its server holds the rows, sorts them and divides them into pages; put a `Pager` of `@lozema/react/simple-table` below. The packages to install are those of the next section.

```tsx
import '@lozema/bridge/grid.css';
import { RecordGrid } from '@lozema/bridge/record-grid';
import type { TableSort } from '@lozema/react/simple-table';
import { useState } from 'react';

interface Order { id: number; customer: string; total: number }

export function Orders({ rows, open }: { rows: Order[]; open: (order: Order) => void }) {
  const [sort, setSort] = useState<TableSort>({ column: 'customer', isDown: false });
  const sorted = rows.toSorted((a, b) => (sort.isDown ? -1 : 1) * (sort.column === 'total' ? a.total - b.total : a.customer.localeCompare(b.customer)));
  return (
    <RecordGrid
      label="Orders"
      rows={sorted}
      sort={sort}
      onSort={setSort}
      onOpen={open}
      columns={[
        { id: 'customer', title: 'Customer', cell: row => row.customer, sortable: true, width: 240 },
        { id: 'total', title: 'Total', cell: row => row.total.toFixed(2), sortable: true, number: true },
      ]}
    />
  );
}
```

`busy`, `error` with `onRetry`, and `empty` say what stands there while rows are on their way, when they do not come, and when there are none.

## The data grid

The grid is SleekGrid, an open package (MIT) for lists with thousands of rows. `@lozema/bridge` gives it the Lozema look, names for screen readers, sorting with the keyboard and right to left.

```sh
npm install ./packages/lozema-bridge-0.1.0.tgz ./packages/lozema-core-0.1.0.tgz ./packages/lozema-react-0.1.0.tgz @serenity-is/sleekgrid@10.19.0
npm install --save-dev @serenity-is/domwise@10.19.0
```

The second command brings types that the grid needs and does not name itself.

```tsx
import '@lozema/bridge/grid.css';
import { adaptGrid } from '@lozema/bridge';
import { Grid, type Column } from '@serenity-is/sleekgrid';
import { useEffect, useRef } from 'react';

interface City { id: number; name: string; people: number }
const columns: Column<City>[] = [
  { id: 'name', field: 'name', name: 'City', width: 200 },
  { id: 'people', field: 'people', name: 'People', width: 120, cssClass: 'align-right' },
];

export function Cities({ rows }: { rows: City[] }) {
  const place = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const grid = new Grid<City>(place.current!, rows, columns, { enableColumnReorder: false });
    adaptGrid(grid);
    return () => grid.destroy();
  }, [rows]);
  return <div ref={place} aria-label="Cities" style={{ blockSize: '20rem' }} />;
}
```

The grid reads the direction of the page when it is made. `ThemeProvider` writes `dir` before the effects inside it run. Without it, change `dir` on the root element before you make the grid again, not in an effect. [ProductGrid.tsx](../../../examples/react-app/src/ProductGrid.tsx) shows sorting, formats and a change of language.

## Drawing on a server

The components of `@lozema/react` can be drawn with `renderToString`, and a check does so. Frameworks with server components were not tried. They will need `'use client'` at the top of the file that uses Lozema, because the packages do not carry it.

## What comes along

| Package | Installs | Your application brings |
| --- | --- | --- |
| `@lozema/core` | nothing | nothing |
| `@lozema/react` | `@lozema/core` | `react`, `react-dom` |
| `@lozema/bridge` | `@lozema/core` | `@serenity-is/sleekgrid` for the grid |

The files are minified and carry no source maps yet.
