/** @jsxImportSource react */
/* The data grid and the parts around it. A page with the grid of the framework stands in a frame that has its scripts. */
import { formatMoney, formatNumber } from '@lozema/core';
import * as L from '@lozema/react';
import { showToast, useReader } from '@lozema/react';
import * as Panels from '@lozema/react/grid-panels';
import * as Tables from '@lozema/react/simple-table';
import { useState } from 'react';
import type { Example, Sample } from '../../samples';
import { Categories, Orders, Prices } from './Lists';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import './style.css';

type Words = Parameters<Sample>[0]['t'];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

/* ---------- the grid of the framework ---------- */
const DataGrid: Example = ({ t, values }) => <Orders t={t} values={values} />;
const GridDetails: Example = ({ t, values }) => <Orders t={t} values={{ ...values, details: true, boxes: false }} />;
const GridTotals: Example = ({ t, values }) => <Orders t={t} values={values} />;
const GridCards: Example = ({ t, values }) => <Orders t={t} values={{ ...values, cards: true }} />;
const GridSelection: Example = ({ t, values }) => <Orders t={t} values={{ ...values, boxes: true }} />;
const LongGrid: Example = ({ t, values }) => <Orders t={t} values={values} isEndless={values['data'] !== 'local'} />;
const GridEditing: Example = ({ t, values }) => <Prices t={t} values={values} />;
const TreeGrid: Example = ({ t, values }) => <Categories t={t} values={values} />;
/* Their code stands in code.mjs, because the lists are classes and not components. */
export { DataGrid, GridDetails, GridTotals, GridCards, GridSelection, LongGrid, GridEditing, TreeGrid };

/* ---------- a table without the framework ---------- */
interface Order { id: string; customer: string; date: string; state: 'new' | 'sent' | 'late'; amount: number; lines: number }
const Money = ({ value }: { value: number }) => <bdi className="lz-num">{formatMoney(value, 'SAR', useReader())}</bdi>;
const Count = ({ value }: { value: number }) => <bdi className="lz-num">{formatNumber(value, useReader())}</bdi>;
const ordersOf = (t: Words, count: number): Order[] => Array.from({ length: count }, (_, at) => ({
  id: String(1001 + at),
  customer: [t('منى الحربي', 'Mona Alharbi'), t('أحمد منصور', 'Ahmed Mansour'), t('آمال خالد', 'Amal Khaled'), t('يوسف العلي', 'Yousef Alali')][at % 4]!,
  date: `2026-12-${String(22 - (at * 7) % 20).padStart(2, '0')}`,
  state: (['new', 'sent', 'late'] as const)[at % 3]!,
  amount: 250 + ((at * 577) % 1900),
  lines: at % 4,
}));
const idOf = (one: { id: string }) => one.id;
const columnsOf = (t: Words): Tables.TableColumn<Order>[] => [
  { id: 'id', title: t('الطلب', 'Order'), cell: one => <bdi className="lz-num">{one.id}</bdi>, sortable: true, value: one => one.id },
  { id: 'customer', title: t('العميل', 'Customer'), cell: one => <bdi>{one.customer}</bdi>, sortable: true, value: one => one.customer },
  { id: 'date', title: t('التاريخ', 'Date'), cell: one => <L.DateText value={one.date} />, sortable: true, value: one => one.date },
  { id: 'state', title: t('الحالة', 'Status'), cell: one => <L.Badge tone={({ new: 'info', sent: 'success', late: 'danger' } as const)[one.state]}>{{ new: t('جديد', 'New'), sent: t('مشحون', 'Shipped'), late: t('متأخر', 'Late') }[one.state]}</L.Badge> },
  { id: 'amount', title: t('المبلغ', 'Amount'), cell: one => <Money value={one.amount} />, number: true, sortable: true, value: one => one.amount },
];
interface Line { id: string; product: string; count: number }
/* Stands for the server: a moment, no lines for one order, and one failure that goes away. */
const failed = new Set<string>();
const linesOf = async (t: Words, order: Order): Promise<Line[]> => {
  await wait(500);
  if (order.id === '1002' && !failed.has(order.id)) { failed.add(order.id); throw new Error('503'); }
  return Array.from({ length: order.lines }, (_, at) => ({ id: `${order.id}-${at + 1}`, product: t(`منتج ${at + 1}`, `Product ${at + 1}`), count: at + 2 }));
};
function Table({ t, values }: Parameters<Example>[0]) {
  const [orders, setOrders] = useState(() => ordersOf(t, Number(values['rows'] ?? 6)));
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set(['1003']));
  return (
    <Tables.SimpleTable label={t('أحدث الطلبات', 'Latest orders')} hasCaption columns={columnsOf(t)} rows={orders} rowId={idOf} rowName={idOf} pinFirst
      view={values['view'] as Tables.TableView} density={values['density'] as 'compact'} striped={Boolean(values['striped'])}
      {...(values['boxes'] ? { selected, onSelect: setSelected } : {})}
      /* oxlint-disable react/no-unstable-nested-components -- functions that return a part of a row, not components */
      details={values['details'] ? {
        load: order => linesOf(t, order),
        content: (order, lines) => (
          <Tables.SimpleTable label={t(`بنود الطلب ${order.id}`, `Lines of order ${order.id}`)} rows={lines as Line[]} rowId={idOf} rowName={line => line.product}
            columns={[{ id: 'product', title: t('المنتج', 'Product'), cell: line => line.product }, { id: 'count', title: t('العدد', 'Count'), cell: line => <Count value={line.count} />, number: true }]}
            details={{ content: line => <p>{t(`ملاحظات ${line.product}`, `Notes on ${line.product}`)}</p> }} />
        ),
      } : undefined}
      /* oxlint-enable react/no-unstable-nested-components */
      rowMenu={one => [{ text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => setOrders(now => now.filter(other => other.id !== one.id)) }]}
      totals={{ label: t('إجمالي هذه الصفحة', 'Total of this page'), cells: { amount: <Money value={orders.reduce((sum, one) => sum + one.amount, 0)} /> } }} />
  );
}
export const SimpleTable: Example = ({ t, values }) => {
  const same = { columns: columnsOf(t).slice(0, 3), rowId: idOf, rowName: idOf };
  return (
    <div className="grid-demo-stack">
      <div data-shows="ready selected"><Table key={JSON.stringify(values)} t={t} values={values} /></div>
      <div data-shows="striped compact"><Tables.SimpleTable {...same} label={t('صفوف بلونين، متقاربة', 'Rows in two shades, close together')} hasCaption rows={ordersOf(t, 4)} striped density="compact" /></div>
      <div data-shows="loading"><Tables.SimpleTable {...same} label={t('جارٍ التحميل', 'Loading')} hasCaption rows={[]} busy /></div>
      <div data-shows="empty"><Tables.SimpleTable {...same} label={t('بلا طلبات', 'Without orders')} hasCaption rows={[]} /></div>
      <div data-shows="error"><Tables.SimpleTable {...same} label={t('تعذر التحميل', 'It failed')} hasCaption rows={[]} error={t('تعذر تحميل الطلبات.', 'The orders could not be loaded.')} onRetry={() => showToast(t('أُعيد الطلب', 'Asked again'))} /></div>
    </div>
  );
};

export const Pager: Sample = () => {
  const [at, setAt] = useState<Tables.PageOf>({ page: 2, pageSize: 25 });
  return <Tables.Pager page={at.page} pageSize={at.pageSize} total={830} sizes={[25, 50, 100]} onChange={setAt} />;
};

export const PagerFirst: Sample = () => <Tables.Pager page={1} pageSize={25} total={830} onChange={() => {}} />;

export const PagerLast: Sample = () => <Tables.Pager page={34} pageSize={25} total={830} onChange={() => {}} />;

/* ---------- what a person does with a list ---------- */
export const ColumnChooser: Sample = ({ t }) => {
  const usual: Panels.ChooserColumn[] = [
    { id: 'code', title: t('الطلب', 'Order'), isShown: true, isFixed: true, isPinned: true },
    { id: 'customer', title: t('العميل', 'Customer'), isShown: true },
    { id: 'date', title: t('التاريخ', 'Date'), isShown: true },
    { id: 'phone', title: t('الهاتف', 'Phone'), isShown: false },
    { id: 'total', title: t('الإجمالي', 'Total'), isShown: true },
  ];
  const [columns, setColumns] = useState(usual);
  const [widths, setWidths] = useState<Record<string, number>>({});
  const widen = (id: string, step: -1 | 1) => {
    const next = Math.max(80, (widths[id] ?? 160) + step * 20);
    setWidths({ ...widths, [id]: next });
    return next;
  };
  return (
    <>
      <Panels.ColumnChooser columns={columns} onChange={setColumns} onUsual={() => { setColumns(usual); setWidths({}); }} onWidth={widen} />
      <p>{columns.filter(one => one.isShown).map(one => one.title).join(' - ')}</p>
    </>
  );
};

export const ViewSwitch: Sample = () => {
  const [view, setView] = useState<Panels.ListView>('table');
  return <Panels.ViewSwitch value={view} onChange={setView} />;
};

export const ChosenBar: Sample = ({ t }) => {
  const [count, setCount] = useState(3);
  return (
    <>
      <Panels.ChosenBar count={count} scope={count === 42 ? 'all' : 'page'} total={42} onAll={() => setCount(42)} onNone={() => setCount(0)}>
        <L.Button>{t('إخفاء من المتجر', 'Hide from the shop')}</L.Button>
        <L.MenuButton label={t('تغيير الحالة', 'Change status')} items={[{ text: t('نشط', 'Active') }, { text: t('مسودة', 'Draft') }]} />
      </Panels.ChosenBar>
      {count ? null : <L.Button onClick={() => setCount(3)}>{t('اختيار ثلاثة منتجات', 'Choose three products')}</L.Button>}
    </>
  );
};

/** The words follow what is chosen: rows of this page, of several pages, or every result. */
export const ChosenBarScopes: Sample = ({ t }) => (
  <>
    <Panels.ChosenBar count={3} scope="page" total={42} onAll={() => {}} onNone={() => {}}><L.Button>{t('شحن', 'Ship')}</L.Button></Panels.ChosenBar>
    <Panels.ChosenBar count={12} scope="several" total={42} onAll={() => {}} onNone={() => {}}><L.Button>{t('شحن', 'Ship')}</L.Button></Panels.ChosenBar>
    <Panels.ChosenBar count={42} scope="all" total={42} onNone={() => {}}><L.Button>{t('شحن', 'Ship')}</L.Button></Panels.ChosenBar>
  </>
);

export const ChosenBarRunning: Sample = ({ t }) => (
  <Panels.ChosenBar count={42} scope="all" total={42} onNone={() => {}} progress={{ done: 17, of: 42 }}><L.Button>{t('شحن', 'Ship')}</L.Button></Panels.ChosenBar>
);

export const ChosenProblems: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(true);
  const problems = [
    { id: 3, name: t('رف خشبي', 'Wooden shelf'), message: t('عليه طلبات مفتوحة.', 'It has open orders.') },
    { id: 5, name: t('طاولة جانبية', 'Side table'), message: t('غيّره شخص آخر.', 'Somebody else has changed it.') },
  ];
  if (!isOpen) return <L.Button onClick={() => setOpen(true)}>{t('إظهارها من جديد', 'Show them again')}</L.Button>;
  return <Panels.ChosenProblems problems={problems} onClose={() => setOpen(false)} />;
};

export const RowMenu: Sample = ({ t }) => {
  const [at, setAt] = useState<{ x: number; y: number } | null>(null);
  return (
    <>
      <L.Button onContextMenu={event => { event.preventDefault(); setAt({ x: event.clientX, y: event.clientY }); }}>{t('اضغط هنا بالزر الأيمن', 'Press here with the right button')}</L.Button>
      {at ? (
        <Panels.RowMenu label={t('إجراءات الطلب', 'Actions of the order')} at={at} onClose={() => setAt(null)} items={[
          { text: t('فتح', 'Open'), onSelect: () => showToast(t('فُتح الطلب', 'The order is open')) },
          { text: t('نسخ الرقم', 'Copy the number'), icon: 'copy', onSelect: () => showToast('LZ-10200') },
          'separator',
          { text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => showToast(t('حُذف الطلب', 'The order is deleted')) },
        ]} />
      ) : null}
    </>
  );
};

export const ExportDialog: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const columns = [{ id: 'code', title: t('الطلب', 'Order') }, { id: 'customer', title: t('العميل', 'Customer') }, { id: 'phone', title: t('الهاتف', 'Phone') }, { id: 'total', title: t('الإجمالي', 'Total') }];
  const save = async (choice: Panels.ExportChoice, signal: AbortSignal) => {
    /* The server makes the file, and checks the rights again. */
    await wait(800);
    if (!signal.aborted) showToast(`${choice.rows} ${choice.format} ${choice.columns.join(' ')}`);
  };
  return (
    <>
      <L.Button icon="download" onClick={() => setOpen(true)}>{t('تصدير', 'Export')}</L.Button>
      <Panels.ExportDialog open={isOpen} rows={{ chosen: 3, page: 25, all: 830 }} columns={columns} shown={['code', 'customer', 'total']} canTotal most={20_000} onExport={save} onClose={() => setOpen(false)} />
    </>
  );
};

/** The file takes long. The person can stop it. */
export const ExportSlow: Sample = ({ t }) => (
  <Panels.ExportDialog open onClose={() => {}} rows={{ page: 25, all: 830 }} columns={[{ id: 'code', title: t('الطلب', 'Order') }, { id: 'total', title: t('الإجمالي', 'Total') }]} shown={['code', 'total']}
    onExport={() => new Promise(() => {})} />
);

/** The reason is shown, and what was chosen stays. */
export const ExportFails: Sample = ({ t }) => (
  <Panels.ExportDialog open onClose={() => {}} rows={{ page: 25, all: 830 }} columns={[{ id: 'code', title: t('الطلب', 'Order') }, { id: 'total', title: t('الإجمالي', 'Total') }]} shown={['code', 'total']}
    onExport={() => Promise.reject(new Error(t('الخادم لا يرد الآن.', 'The server does not answer now.')))} />
);

export const ExportButton: Sample = ({ t }) => {
  const props = () => ({
    rows: { page: 25, all: 830 },
    columns: [{ id: 'code', title: t('الطلب', 'Order') }, { id: 'total', title: t('الإجمالي', 'Total') }],
    shown: ['code', 'total'],
    onExport: async () => { showToast(t('الملف جاهز', 'The file is ready')); },
  });
  return (
    <L.ButtonGroup label={t('التصدير', 'Export')}>
      <Panels.ExportButton props={props} />
      <Panels.ExportButton props={props} iconOnly />
    </L.ButtonGroup>
  );
};
