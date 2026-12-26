/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import { Badge, Button, Toasts, useReader, type Tone } from '@lozema/react';
import { Pager, SimpleTable, type PageOf, type TableColumn, type TableDetails, type TableSort, type TableView } from '@lozema/react/simple-table';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
interface Order { id: string; customer: string; date: string; state: 'new' | 'sent' | 'late'; amount: number | null; lines: number }
interface Line { id: string; product: string; count: number }
const Money = ({ value }: { value: number }) => <bdi className="lz-num">{formatMoney(value, 'EGP', useReader())}</bdi>;
const TONES: Record<Order['state'], Tone> = { new: 'info', sent: 'success', late: 'danger' };

const ordersOf = (t: Words, count = 6): Order[] => Array.from({ length: count }, (_, i) => ({
  id: String(1001 + i),
  customer: [t('منى الحربي', 'Mona Alharbi'), t('أحمد منصور', 'Ahmed Mansour'), t('آمال خالد', 'Amal Khaled'), 'Haly Store', t('يوسف العلي', 'Yousef Alali'), t('باسم الشامي', 'Basem Alshami')][i % 6]!,
  date: `2026-12-${String(24 - (i * 7) % 23).padStart(2, '0')}`,
  state: (['new', 'sent', 'late'] as const)[i % 3]!,
  amount: i === 3 ? null : 250 + ((i * 577) % 1900),
  lines: i % 4,
}));
const idOf = (one: { id: string }) => one.id;
const columnsOf = (t: Words): TableColumn<Order>[] => [
  { id: 'id', title: t('الطلب', 'Order'), cell: one => <bdi className="lz-num">{one.id}</bdi>, sortable: true, value: one => one.id },
  { id: 'customer', title: t('العميل', 'Customer'), cell: one => <bdi>{one.customer}</bdi>, sortable: true, value: one => one.customer },
  { id: 'date', title: t('التاريخ', 'Date'), cell: one => <bdi className="lz-num">{one.date}</bdi>, sortable: true, value: one => one.date },
  { id: 'state', title: t('الحالة', 'Status'), cell: one => <Badge tone={TONES[one.state]}>{{ new: t('جديد', 'New'), sent: t('مشحون', 'Shipped'), late: t('متأخر', 'Late') }[one.state]}</Badge> },
  { id: 'amount', title: t('المبلغ', 'Amount'), cell: one => (one.amount === null ? '—' : <Money value={one.amount} />), number: true, sortable: true, value: one => one.amount },
];

/* Stands for the server. The first request for the lines of order 1002 fails, and order 1001 has none. */
const failedOnce = new Set<string>();
const detailsOf = (t: Words): TableDetails<Order, Line[]> => ({
  has: one => one.id !== '1004',
  load: async one => {
    await new Promise(done => setTimeout(done, 700));
    if (one.id === '1002' && !failedOnce.has(one.id)) { failedOnce.add(one.id); throw new Error('503'); }
    return Array.from({ length: one.lines }, (_, i) => ({ id: `${one.id}-${i + 1}`, product: t(`منتج ${i + 1}`, `Product ${i + 1}`), count: i + 2 }));
  },
  /* A table inside the row, whose rows open too. */
  content: (one, lines) => (
    <SimpleTable label={t(`بنود الطلب ${one.id}`, `Lines of order ${one.id}`)} rows={lines} rowId={idOf} rowName={line => line.product} columns={[{ id: 'product', title: t('المنتج', 'Product'), cell: line => line.product }, { id: 'count', title: t('العدد', 'Count'), cell: line => <bdi className="lz-num">{line.count}</bdi>, number: true }]}
      details={{ content: line => <p>{t(`ملاحظات ${line.product}`, `Notes on ${line.product}`)}</p> }} />
  ),
});

function Orders({ t }: { t: Words }) {
  const [orders, setOrders] = useState(() => ordersOf(t));
  const [selected, setSelected] = useState<ReadonlySet<string>>(new Set());
  const [view, setView] = useState<TableView>('auto');
  const sum = orders.reduce((all, one) => all + (one.amount ?? 0), 0);
  return (
    <>
      <h1>{t('الطلبات', 'Orders')}</h1>
      <p className="lib-row">
        <Button onClick={() => setView(view === 'cards' ? 'auto' : 'cards')}>{t('بطاقات أو جدول', 'Cards or table')}</Button>
        <Button onClick={() => setOrders(now => now.map(one => ({ ...one })))}>{t('تحديث', 'Refresh')}</Button>
      </p>
      <SimpleTable label={t('أحدث الطلبات', 'Latest orders')} hasCaption columns={columnsOf(t)} rows={orders} rowId={idOf} rowName={one => one.id} view={view} pinFirst
        selected={selected} onSelect={setSelected} canSelect={one => one.id !== '1005'} details={detailsOf(t)}
        rowMenu={one => [{ text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => setOrders(now => now.filter(other => other.id !== one.id)) }]}
        totals={{ label: t('إجمالي هذه الصفحة', 'Total of this page'), cells: { amount: <Money value={sum} /> } }} />
      <output data-selected={[...selected].join(' ')} />
      <Toasts />
    </>
  );
}
export const simpleTable: Example = t => <Orders t={t} />;

/* The page sorts and cuts the rows, as a server would. */
function Paged({ t }: { t: Words }) {
  const [all, setAll] = useState(() => ordersOf(t, 21));
  const [at, setAt] = useState<PageOf>({ page: 1, pageSize: 10 });
  const [sort, setSort] = useState<TableSort | null>({ column: 'amount', isDown: true });
  const rows = sort ? all.toSorted((a, b) => (sort.isDown ? -1 : 1) * ((a.amount ?? 0) - (b.amount ?? 0))) : all;
  return (
    <>
      <h1>{t('كل الطلبات', 'All orders')}</h1>
      <SimpleTable label={t('كل الطلبات', 'All orders')} columns={columnsOf(t).map(column => ({ ...column, sortable: column.id === 'amount' }))} rows={rows.slice((at.page - 1) * at.pageSize, at.page * at.pageSize)} rowId={idOf} rowName={one => one.id} sort={sort} onSort={setSort} striped density="comfortable" />
      <Pager {...at} total={all.length} sizes={[10, 25, 50]} onChange={setAt} />
      <Button onClick={() => setAll(now => now.slice(0, -1))}>{t('حذف آخر طلب', 'Delete the last order')}</Button>
      <Toasts />
    </>
  );
}
export const simpleTablePaged: Example = t => <Paged t={t} />;

export const simpleTableStates: Example = t => {
  const same = { columns: columnsOf(t), rowId: idOf, rowName: idOf };
  return (
    <>
      <h1>{t('حالات الجدول', 'States of the table')}</h1>
      <div data-state="loading"><SimpleTable {...same} label={t('الطلبات', 'Orders')} rows={[]} busy /></div>
      <div data-state="empty"><SimpleTable {...same} label={t('الطلبات', 'Orders')} rows={[]} /></div>
      <div data-state="error"><SimpleTable {...same} label={t('الطلبات', 'Orders')} rows={[]} error={t('تعذر تحميل الطلبات.', 'The orders could not be loaded.')} onRetry={() => {}} /></div>
      <div data-state="again"><SimpleTable {...same} label={t('الطلبات', 'Orders')} rows={ordersOf(t, 2)} busy /></div>
      <Pager page={1} pageSize={25} total={0} onChange={() => {}} />
    </>
  );
};
