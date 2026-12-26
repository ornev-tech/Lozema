/* The code to copy. What concerns the framework is short here and stands whole in examples/Lozema.Admin; the files are named at the top. */
import fs from 'node:fs';

const admin = address => fs.readFileSync(new URL(`../../../../../examples/Lozema.Admin/${address}`, import.meta.url), 'utf8').replace(/^\uFEFF/, '').trimEnd();
const whole = address => `// examples/Lozema.Admin/${address}\n${admin(address)}\n`;
/** One member of a C# class with the lines above that belong to it. */
const member = (address, start) => {
  const lines = admin(address).split('\n');
  let at = lines.findIndex(line => line.includes(start));
  if (at < 0) throw new Error(`examples/Lozema.Admin/${address} has no ${start}`);
  let end = at;
  /* One with a body ends at its brace, a short one at its semicolon. */
  const hasBody = lines.slice(at + 1, at + 12).findIndex(line => line === '    {');
  const isOver = hasBody >= 0 && !lines.slice(at, at + 1 + hasBody).some(line => line.endsWith(';')) ? line => line === '    }' : line => line.endsWith(';');
  while (!isOver(lines[end])) end += 1;
  while (/^ {4}(\[|\/\/)/.test(lines[at - 1])) at -= 1;
  return lines.slice(at, end + 1).map(line => line.replace(/^ {4}/, '')).join('\n');
};
const ORDERS = 'Modules/Sales/Orders/OrderEndpoint.cs';
const inOrders = (...starts) => `// examples/Lozema.Admin/${ORDERS}\n${starts.map(start => member(ORDERS, start)).join('\n\n')}\n`;

const wordsIn = lang => (ar, en) => (lang === 'ar' ? ar : en);
const classOf = (t, more = '') => `import { ListGrid } from '@lozema/bridge/list-grid';

interface Order { id: number; code: string; customer: string; status: string; total: number }
interface Filters { q: string; status: string | null }

export class OrdersGrid extends ListGrid<Order, Filters, { filters: Filters }> {
  protected override getIdProperty() { return 'id'; }
  protected override getService() { return 'Sales/Order'; }
  /* What the search and the filters of the page mean for the list service. */
  protected override toRequest({ q, status }: Filters) { return { ContainsText: q, EqualityFilter: { status } }; }
  /* The lines of a card on a phone. */
  protected override phoneLines(): [string, string?][] { return [['code', 'status'], ['customer', 'total']]; }
  protected override createColumns() {
    return this.fit([
      { field: 'code', name: '${t('الطلب', 'Order')}', width: 150, togglable: false, sortable: true },
      { field: 'customer', name: '${t('العميل', 'Customer')}', width: 230, sortable: true },
      { field: 'status', name: '${t('الحالة', 'Status')}', width: 130, sortable: true },
      { field: 'total', name: '${t('الإجمالي', 'Total')}', width: 150, sortable: true },
      /* Columns side by side with the same headerGroups: [{ name }] have one title over them. */
    ]);
  }${more}
}
`;
const local = t => `
/* All rows in the page: they are searched and sorted there. At the top of the file: import { holdRows, type Held } from '@lozema/bridge/list-local'; */
export class LocalOrdersGrid extends OrdersGrid {
  declare held: Held<Order>;
  protected override usePager() { return false; }
  protected override afterInit() {
    super.afterInit();
    this.held = holdRows<Order>(this, {
      text: ({ code, customer }) => \`\${code} \${customer}\`,
      fits: ({ status }) => !this.options.filters.status || status === this.options.filters.status,
    });
  }
  override filterBy(filters: Filters) {
    this.options.filters = filters;
    this.held.show(filters.q);
  }
}
/* The service answers once, with all rows. */
const grid = new LocalOrdersGrid({ element: '#orders', filters: { q: '', status: null } });
grid.filterBy({ q: '${t('منى', 'Mona')}', status: null });
/* Or without a service, with the empty address url: '' in getViewOptions(). */
grid.held.give([{ id: 1, code: 'LZ-1', customer: '${t('منى الحربي', 'Mona Alharbi')}', status: '${t('جديد', 'New')}', total: 250 }]);
`;

/** A list of the framework as a React component. `more` stands where the list was made, `states` and `above` belong to what React draws above it. */
const inReact = ({ imports, states = '', more, above = '', row = 'interface Order { id: number; code: string; total: number }', type = 'ListGrid<Order, object, { filters: object }>' }) => `${imports}
import type { ${type.split('<')[0]} } from '${type.startsWith('ListGrid') ? '@lozema/bridge/list-grid' : '@serenity-is/corelib'}';
import { useEffect, useRef${states ? ', useState' : ''} } from 'react';

${row}

/* The list is a class of the framework, see the TypeScript code below. The property make is a function that stays the same: element => new OrdersGrid({ element, … }).
   The list lives as long as the component. */
export const Example = ({ make }: { make: (element: HTMLElement) => ${type} }) => {
  const place = useRef<HTMLDivElement>(null);
${states}  useEffect(() => {
    const element = place.current!.appendChild(document.createElement('div'));
    const list = make(element);
${more}
    return () => { list.destroy(); element.remove(); };
  }, [make]);
  return ${above ? `(
    <>
${above}
      <div ref={place} />
    </>
  )` : '<div ref={place} />'};
};
`;

const table = lang => {
  const t = wordsIn(lang);
  return `import { SimpleTable, type TableColumn } from '@lozema/react/simple-table';
import { useState } from 'react';
/* The page also loads the styles: lozema-simple-table.css */

interface Order { id: string; customer: string; amount: number }
interface Line { id: string; product: string }

const columns: TableColumn<Order>[] = [
  { id: 'id', title: '${t('الطلب', 'Order')}', cell: one => <bdi>{one.id}</bdi>, sortable: true, value: one => one.id },
  { id: 'customer', title: '${t('العميل', 'Customer')}', cell: one => <bdi>{one.customer}</bdi>, sortable: true, value: one => one.customer },
  { id: 'amount', title: '${t('المبلغ', 'Amount')}', cell: one => <bdi>{one.amount}</bdi>, number: true, sortable: true, value: one => one.amount },
];

export const Example = ({ orders, linesOf }: { orders: Order[]; linesOf: (order: Order, signal: AbortSignal) => Promise<Line[]> }) => {
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  return (
    <SimpleTable
      label="${t('أحدث الطلبات', 'Latest orders')}"
      columns={columns}
      rows={orders}
      rowId={one => one.id}
      rowName={one => one.id}
      selected={selected}
      onSelect={setSelected}
      details={{ load: linesOf, content: (_, lines) => <ul>{lines.map(line => <li key={line.id}>{line.product}</li>)}</ul> }}
      totals={{ label: '${t('إجمالي هذه الصفحة', 'Total of this page')}', cells: { amount: orders.reduce((sum, one) => sum + one.amount, 0) } }}
    />
  );
};
`;
};

export const code = {
  SimpleTable: { react: table },
  DataGrid: {
    serenity: lang => `${classOf(wordsIn(lang))}
const orders = new OrdersGrid({ element: '#orders', filters: { q: '', status: null } });
/* When the search above the list changes: */
orders.filterBy({ q: '10760', status: null });
${local(wordsIn(lang))}
/* A whole list with groups, totals, rows that open and an order beside it: examples/Lozema.Admin/Modules/Sales/Orders/OrdersGrid.tsx */
`,
    react: lang => {
      const t = wordsIn(lang);
      return `import { arrangeColumns, arrangedColumns, cardsOf, readInOrder, tellProblem, widenColumn } from '@lozema/bridge/list-parts';
import type { ListGrid } from '@lozema/bridge/list-grid';
import { FilterBar } from '@lozema/react';
import { ColumnChooser, ViewSwitch } from '@lozema/react/grid-panels';
import { useEffect, useRef, useState } from 'react';
/* The page also loads the styles: lozema-grid-panels.css */

interface Filters { q: string }

/* What stands above the list. The list itself is a class of the framework, see the TypeScript code below. */
export const Example = ({ list }: { list: ListGrid<object, Filters, { filters: Filters }> }) => {
  const [filters, setFilters] = useState<Filters>({ q: '' });
  const [columns, setColumns] = useState(() => arrangedColumns(list));
  const [hasCards, setCards] = useState(false);
  const cards = useRef<ReturnType<typeof cardsOf>>(null);
  /* Failures above the rows, and an order that screen readers can follow. */
  useEffect(() => { tellProblem(list); readInOrder(list); }, [list]);
  const search = (q: string) => { setFilters({ q }); list.filterBy({ q }); };
  const drawn = () => { setColumns(arrangedColumns(list)); cards.current?.draw(); };
  return (
    <FilterBar search={filters.q} placeholder="${t('رقم الطلب أو العميل', 'Order or customer')}" count={0} onSearch={search} onClear={() => search('')} tools={
      <>
        <ColumnChooser columns={columns} iconOnly canPin={!hasCards}
          onChange={next => { arrangeColumns(list, next); drawn(); }}
          onUsual={() => { list.usualColumns(); drawn(); }}
          onWidth={hasCards ? undefined : (id, step) => widenColumn(list, id, step)} />
        <ViewSwitch value={hasCards ? 'cards' : 'table'} onChange={view => {
          setCards(view === 'cards');
          (cards.current ??= cardsOf(list, { title: 'code' })).show(view === 'cards');
        }} />
      </>
    }>{null}</FilterBar>
  );
};
`;
    },
    csharp: () => inOrders('ListResponse<OrderRow>> List('),
  },
  GridSelection: {
    react: lang => inReact({
      imports: `import { ChosenBar } from '@lozema/react/grid-panels';
import { Button } from '@lozema/react';
import { GridRowSelectionMixin } from '@serenity-is/corelib';`,
      states: `  const [count, setCount] = useState(0);
  const selection = useRef<GridRowSelectionMixin>(null);
`,
      more: `    selection.current = new GridRowSelectionMixin(list);
    selection.current.onSelectionChanged.subscribe(chosen => setCount(chosen.count));`,
      above: `      <ChosenBar count={count} onNone={() => selection.current?.resetCheckedAndRefresh()}>
        <Button onClick={() => { /* Send selection.current.getSelectedKeys() to the server. */ }}>${wordsIn(lang)('شحن', 'Ship')}</Button>
      </ChosenBar>`,
    }),
    serenity: lang => `import { chooseWithArrows } from '@lozema/bridge/list-keys';
import { hearRowMenu } from '@lozema/bridge/list-parts';
import { GridRowSelectionMixin } from '@serenity-is/corelib';
import type { OrdersGrid } from './OrdersGrid';

/* createColumns() of the list starts with this column: */
export const boxes = GridRowSelectionMixin.createSelectColumn({ nameFormat: () => '${wordsIn(lang)('اختيار الكل', 'Choose all')}', width: 44 });

/* In afterInit() of the list. The page draws ChosenBar with what it hears. */
export const chooseRows = (list: OrdersGrid, tell: (count: number, onPage: number) => void) => {
  const selection = new GridRowSelectionMixin(list);
  selection.onSelectionChanged.subscribe(({ count, onPage }: { count: number; onPage: number }) => tell(count, onPage));
  /* Shift with the arrows takes the rows along. The options of the list have enableCellNavigation: true. */
  chooseWithArrows(list, selection);
  hearRowMenu(list, ({ row, at, back }) => { /* Show RowMenu for the row at this place. */ });
  return selection;
};
`,
    csharp: () => `// Each record by itself: one that is refused does not hold up the others.\n// Whole: examples/Lozema.Admin/Modules/Sales/Products/ProductEndpoint.cs\npublic sealed class ProductFailure\n{\n    public int ProductId { get; set; }\n    public string? Message { get; set; }\n}\n\npublic sealed class ChangedResponse : ServiceResponse\n{\n    public List<int> Changed { get; set; } = [];\n    public List<ProductFailure> Failed { get; set; } = [];\n}\n`,
  },
  GridTotals: {
    react: lang => inReact({
      imports: `import { showTotals } from '@lozema/bridge/list-parts';`,
      more: `    /* The options of the list have showFooterRow: true. Without read, the rows of the page are added up. */
    showTotals(list, { label: '${wordsIn(lang)('إجمالي هذه الصفحة', 'Total of this page')}', columns: { total: sum => sum.toFixed(2) } });`,
    }),
    serenity: lang => {
      const t = wordsIn(lang);
      return `import { reachTotals } from '@lozema/bridge/list-keys';
import { ratio, showSummaries, withSummaries } from '@lozema/bridge/list-summaries';
import { serviceCall, type ServiceResponse } from '@serenity-is/corelib';
import type { OrdersGrid } from './OrdersGrid';

const two = (value: number | string) => Number(value).toFixed(2);

/* The options of the list have ...SUMMARY_ROW. For sums alone there is showTotals in '@lozema/bridge/list-parts'. */
export const addTotals = (list: OrdersGrid) => {
  showSummaries(list, {
    label: '${t('كل النتائج', 'All results')}',
    choose: column => \`${t('الرقم أسفل', 'Number below')} \${column}\`,
    /* The first one stands there until the person chooses another. */
    columns: {
      total: {
        sum: { name: '${t('المجموع', 'Sum')}', of: 'sum', format: two },
        average: { name: '${t('المتوسط', 'Average')}', of: 'average', format: two },
        largest: { name: '${t('الأكبر', 'Largest')}', of: 'max', format: two },
        /* An own formula, from any columns. */
        perProduct: { name: '${t('لكل منتج', 'Per product')}', of: get => ratio(get('sum', 'total'), get('sum', 'lines')), format: two },
      },
    },
    /* Kept with the arrangement of the columns. */
    chosen: list.wantedSummaries,
    onChoose: chosen => list.keepSummaries(chosen),
    /* Without read, the rows of the page are counted. Then the label says so. */
    read: async () => {
      const { Total, Average, Largest, Lines } = await serviceCall<ServiceResponse & Record<'Total' | 'Average' | 'Largest' | 'Lines', number>>({ service: 'Sales/Order/Sum', request: list.exportRequest() });
      return { total: { sum: Total, average: Average, max: Largest }, lines: { sum: Lines } };
    },
  });
  /* When the arrows go from cell to cell, they go on to the totals. */
  reachTotals(list);
  /* The numbers of each group, in its own line. */
  list.groupBy([{
    field: 'status',
    title: (value, rows) => withSummaries(\`\${value} (\${rows.length})\`, rows, [{ name: '${t('المتوسط', 'Average')}', of: 'average', field: 'total', format: two }]),
  }]);
};
`;
    },
    csharp: () => inOrders(' Sum('),
  },
  GridDetails: {
    react: () => inReact({
      imports: `import { openRows } from '@lozema/bridge/list-parts';`,
      more: `    openRows<Order>(list, {
      name: order => order.code,
      render: async (order, row, signal) => {
        const answer = await fetch(\`/orders/\${order.id}/lines\`, { signal });
        if (!answer.ok) throw new Error(answer.statusText);
        row.textContent = await answer.text();
      },
    });`,
    }),
    serenity: lang => `import { openRows } from '@lozema/bridge/list-parts';
import type { OrdersGrid } from './OrdersGrid';

export const openOrders = (list: OrdersGrid) =>
  openRows<{ id: number; code: string; lines: number }>(list, {
    name: order => order.code,
    label: order => \`${wordsIn(lang)('منتجات الطلب', 'Products of order')} \${order.code}\`,
    /* An order without products has no button. */
    has: order => order.lines > 0,
    /* While it runs the row says that it loads. When it fails, the row offers to try again. */
    render: async (order, place, signal) => {
      const answer = await fetch(\`/orders/\${order.id}/lines\`, { signal });
      if (!answer.ok) throw new Error(answer.statusText);
      place.textContent = await answer.text();
    },
  });
`,
  },
  GridCards: {
    react: () => inReact({
      imports: `import { cardsOf, type RowCards } from '@lozema/bridge/list-parts';
import { ViewSwitch, type ListView } from '@lozema/react/grid-panels';`,
      states: `  const [view, setView] = useState<ListView>('table');
  const cards = useRef<RowCards>(null);
`,
      more: `    cards.current = cardsOf(list, { title: 'code' });`,
      above: `      <ViewSwitch value={view} onChange={next => { setView(next); cards.current?.show(next === 'cards'); }} />`,
    }),
    serenity: () => `import { cardsOf } from '@lozema/bridge/list-parts';
import type { OrdersGrid } from './OrdersGrid';

/* On a phone the list is made of cards by itself, see phoneLines. This is for wide screens. */
export const showAsCards = (list: OrdersGrid, isOn: boolean) => {
  const cards = cardsOf(list, { title: 'code' });
  cards.show(isOn);
  /* With the option layout this is there again at the next visit. */
  list.keepCards(isOn);
};
`,
  },
  LongGrid: {
    react: () => inReact({
      imports: `import { loadWhileScrolling } from '@lozema/bridge/rows';`,
      more: `    /* The list has no pager: usePager() returns false. */
    loadWhileScrolling(list, { size: 200 });`,
    }),
    serenity: lang => `import { loadWhileScrolling } from '@lozema/bridge/rows';
${classOf(wordsIn(lang), `
  protected override usePager() { return false; }
  protected override afterInit() {
    super.afterInit();
    loadWhileScrolling(this, { size: 200 });
  }`)}`,
  },
  GridEditing: {
    react: () => inReact({
      imports: `import { editCells } from '@lozema/bridge/rows';`,
      more: `    /* The options of the list have enableCellNavigation: true. */
    editCells(list, {
      columns: { total: { kind: 'number', required: true, decimals: 2, min: 0 } },
      /* Returns what was refused. It stays in its cell with the reason. */
      onSave: async changes => {
        const answer = await fetch('/orders/totals', { method: 'POST', body: JSON.stringify(changes) });
        return answer.ok ? [] : changes.map(({ id }) => ({ id, message: answer.statusText }));
      },
    });`,
    }),
    serenity: lang => {
      const t = wordsIn(lang);
      return `import { editCells } from '@lozema/bridge/rows';
import type { OrdersGrid } from './OrdersGrid';

/* The options of the list have enableCellNavigation: true. */
export const editTotals = (list: OrdersGrid, save: (id: unknown, values: object) => Promise<string | null>) =>
  editCells(list, {
    columns: {
      total: { kind: 'number', required: true, decimals: 2, min: 0 },
      status: { kind: 'choice', items: [{ value: 'new', text: '${t('جديد', 'New')}' }, { value: 'sent', text: '${t('مشحون', 'Shipped')}' }] },
    },
    isLocked: order => order['status'] === 'sent',
    /* Returns what was refused. It stays in its cell with the reason. */
    onSave: async changes => {
      const answers = await Promise.all(changes.map(async ({ id, values }) => ({ id, message: await save(id, values) })));
      return answers.flatMap(({ id, message }) => (message ? [{ id, message }] : []));
    },
  });

${whole('Modules/Sales/Products/writePrices.ts')}`;
    },
  },
  TreeGrid: {
    react: () => inReact({
      row: 'interface Category { id: number; parent?: number; name: string }',
      type: 'EntityGrid<Category>',
      imports: `import { holdTree } from '@lozema/bridge/list-local';`,
      more: `    /* The answer has show(search), openAll() and closeAll(). */
    holdTree<Category>(list, { parentOf: category => category.parent, toggle: 'name', text: category => category.name });`,
    }).replaceAll('OrdersGrid', 'CategoriesGrid'),
    serenity: () => whole('Modules/Sales/Categories/CategoriesPage.tsx'),
    csharp: () => whole('Modules/Sales/Categories/CategoryEndpoint.cs'),
  },
  ExportDialog: { csharp: () => `// examples/Lozema.Admin/Modules/Sales/Orders/OrderEndpoint.cs\n${['Task<FileContentResult> Export(', 'ExportColumns(', 'List<ExportColumn<OrderRow>> Columns('].map(start => member(ORDERS, start)).join('\n\n')}\n` },
};
