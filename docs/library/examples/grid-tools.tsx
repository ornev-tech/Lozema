/** @jsxImportSource react */
import { ColumnFilter, columnDrag, GroupingBar, QueryBar, readQuery, SavedViews, writeQuery, type GridField, type GridFilter, type SavedView } from '@lozema/react/grid-tools';
import { Field, FilterBar, Select } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
interface Order { number: string; status: string; payment: string; total: number; date: string }
const orders: Order[] = [
  { number: 'A-1101', status: 'new', payment: 'cash', total: 1250.5, date: '2026-12-22' },
  { number: 'A-1102', status: 'work', payment: 'card', total: 90, date: '2026-12-21' },
  { number: 'A-1103', status: 'work', payment: 'cash', total: 410, date: '2026-12-20' },
  { number: 'B-2001', status: 'done', payment: 'card', total: 2300, date: '2026-12-12' },
  { number: 'B-2002', status: 'done', payment: 'bank', total: 150, date: '2026-11-30' },
];
const fieldsOf = (t: Words): GridField[] => [
  { id: 'number', title: t('رقم الطلب', 'Order number'), other: t('Order number', 'رقم الطلب'), kind: 'text' },
  { id: 'status', title: t('الحالة', 'Status'), other: t('Status', 'الحالة'), kind: 'choice', options: [{ value: 'new', text: t('جديد', 'New'), other: t('New', 'جديد'), count: 1 }, { value: 'work', text: t('قيد التنفيذ', 'In progress'), other: t('In progress', 'قيد التنفيذ'), count: 2 }, { value: 'done', text: t('مكتمل', 'Done'), other: t('Done', 'مكتمل'), count: 2 }] },
  { id: 'payment', title: t('الدفع', 'Payment'), kind: 'choice', options: [{ value: 'cash', text: t('نقدًا', 'Cash') }, { value: 'card', text: t('بطاقة', 'Card') }, { value: 'bank', text: t('تحويل بنكي', 'Bank transfer') }] },
  { id: 'total', title: t('الإجمالي', 'Total'), other: t('Total', 'الإجمالي'), kind: 'number' },
  { id: 'date', title: t('التاريخ', 'Date'), other: t('Date', 'التاريخ'), kind: 'date' },
];

/* Stands for the server. */
const fits = (order: Order, { field, is, values: [first = '', last = ''], values }: GridFilter): boolean => {
  const value = order[field as keyof Order];
  const by = typeof value === 'number' ? (other: string) => value - Number(other) : (other: string) => (value < other ? -1 : value > other ? 1 : 0);
  if (is === 'oneOf') return values.includes(String(value));
  if (is === 'has') return String(value).toLowerCase().includes(first.toLowerCase());
  if (is === 'between') return by(first) >= 0 && by(last) <= 0;
  return { is: by(first) === 0, above: by(first) > 0, from: by(first) >= 0, below: by(first) < 0, to: by(first) <= 0 }[is];
};

function Orders({ t, start }: { t: Words; start: { query: string; groups: string[] } }) {
  const fields = fieldsOf(t);
  const [query, setQuery] = useState(start.query);
  const [groups, setGroups] = useState<string[]>(start.groups);
  const [views, setViews] = useState<(SavedView & { query: string; groups: string[] })[]>([
    { id: 'unpaid', name: t('طلبات نقدية', 'Cash orders'), query: writeQuery({ text: '', filters: [{ field: 'payment', is: 'oneOf', values: ['cash'] }] }, fields), groups: [] },
    { id: 'team', name: t('حسب الحالة', 'By status'), shared: true, readOnly: true, owner: t('منى', 'Mona'), query: '', groups: ['status'] },
  ]);
  const [current, setCurrent] = useState<string | null>(null);
  const [first, setFirst] = useState<string | null>(null);
  const { text, filters } = readQuery(query, fields);
  const rows = orders.filter(order => order.number.toLowerCase().includes(text.toLowerCase()) && filters.every(filter => fits(order, filter)))
    .toSorted((a, b) => groups.map(id => String(a[id as keyof Order]).localeCompare(String(b[id as keyof Order]))).find(Boolean) ?? 0);
  const saved = views.find(view => view.id === current) ?? { query: start.query, groups: start.groups };
  const now = { query, groups };
  const shown = (field: GridField, order: Order) => {
    const value = order[field.id as keyof Order];
    return field.options?.find(option => option.value === value)?.text ?? <bdi className="lz-num lz-ltr">{value}</bdi>;
  };
  return (
    <>
      <h1>{t('الطلبات', 'Orders')}</h1>
      <div className="lib-row">
        <SavedViews
          views={views}
          current={current}
          first={first}
          canShare
          changed={saved.query !== query || saved.groups.join() !== groups.join()}
          onOpen={id => {
            const view = views.find(one => one.id === id) ?? { query: '', groups: [] };
            setCurrent(id);
            setQuery(view.query);
            setGroups(view.groups);
          }}
          onCreate={async view => {
            if (view.name === 'fail') throw new Error(t('تعذّر الاتصال.', 'No connection.'));
            setViews([...views, { ...view, id: view.name, ...now }]);
            setCurrent(view.name);
          }}
          onSave={async id => setViews(views.map(view => (view.id === id ? { ...view, ...now } : view)))}
          onRename={async (id, change) => setViews(views.map(view => (view.id === id ? { ...view, ...change } : view)))}
          onRemove={async id => {
            setViews(views.filter(view => view.id !== id));
            setCurrent(null);
          }}
          onFirst={async id => setFirst(id)}
          onFavorite={async (id, favorite) => setViews(views.map(view => (view.id === id ? { ...view, favorite } : view)))}
        />
      </div>
      <div className="lib-part">
        <QueryBar fields={fields} value={query} onChange={setQuery} result={t(`عدد الطلبات ${rows.length}`, `Orders found: ${rows.length}`)} />
      </div>
      <div className="lib-part">
        <GroupingBar columns={fields} value={groups} onChange={setGroups} />
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a wide table is scrolled with the keys */}
      <section className="lib-part lib-scroll" tabIndex={0} aria-label={t('جدول الطلبات', 'Table of orders')}>
        <table data-rows={rows.map(order => order.number).join(' ')}>
          <thead>
            <tr>
              {fields.map(field => (
                <th key={field.id} scope="col" data-column={field.id} {...columnDrag(field.id)}>
                  <span className="lib-head">{field.title}
                    <ColumnFilter field={field} value={filters.find(filter => filter.field === field.id) ?? null} onChange={next => setQuery(writeQuery({ text, filters: [...filters.filter(filter => filter.field !== field.id), ...(next ? [next] : [])] }, fields))} />
                  </span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(order => <tr key={order.number}>{fields.map(field => <td key={field.id}>{shown(field, order)}</td>)}</tr>)}
          </tbody>
        </table>
      </section>
    </>
  );
}
export const gridTools: Example = t => <Orders t={t} start={{ query: '', groups: [] }} />;
export const gridToolsUsed: Example = t => <Orders t={t} start={{ query: writeQuery({ text: '', filters: [{ field: 'status', is: 'oneOf', values: ['work', 'done'] }, { field: 'total', is: 'above', values: ['100'] }, { field: 'date', is: 'between', values: ['2026-12-01', '2026-12-22'] }] }, fieldsOf(t)), groups: ['status', 'payment'] }} />;

/** More views than a menu can hold. The one named `fail` cannot be marked. */
function Many({ t }: { t: Words }) {
  const [views, setViews] = useState<SavedView[]>(() => Array.from({ length: 24 }, (_, at) => ({
    id: String(at + 1), name: at === 22 ? 'fail' : t(`طلبات الفرع ${at + 1}`, `Orders of branch ${at + 1}`), ...(at % 2 ? { shared: true, owner: at === 23 ? t('خالد', 'Khaled') : t('منى', 'Mona') } : {}),
  })));
  const [current, setCurrent] = useState<string | null>('20');
  const nothing = async () => {};
  return (
    <>
      <h1>{t('طرق العرض', 'Views')}</h1>
      <SavedViews views={views} current={current} first="3" changed={false} onOpen={setCurrent} onCreate={nothing} onSave={nothing} onRename={nothing} onRemove={nothing} onFavorite={async (id, favorite) => {
        if (views.some(view => view.id === id && view.name === 'fail')) throw new Error(t('تعذّر الاتصال.', 'No connection.'));
        setViews(views.map(view => (view.id === id ? { ...view, favorite } : view)));
      }} />
    </>
  );
}
export const manyViews: Example = t => <Many t={t} />;

function Filtered({ t }: { t: Words }) {
  const fields = fieldsOf(t);
  const [query, setQuery] = useState('');
  const [payment, setPayment] = useState<string | null>(null);
  const { text, filters } = readQuery(query, fields);
  const rows = orders.filter(order => order.number.includes(text) && (!payment || order.payment === payment) && filters.every(filter => fits(order, filter)));
  return (
    <>
      <h1>{t('الطلبات', 'Orders')}</h1>
      <FilterBar search={query} query={<QueryBar fields={fields} value={query} placeholder={t('رقم الطلب', 'Order number')} onChange={setQuery} />} count={payment ? 1 : 0} onClear={() => { setQuery(''); setPayment(null); }}>
        <Field label={t('الدفع', 'Payment')}><Select items={fields[2]!.options!.map(({ value, text: name }) => ({ value, text: name }))} value={payment} placeholder={t('كل الطرق', 'Every way')} onChange={setPayment} /></Field>
      </FilterBar>
      <p data-rows={rows.map(order => order.number).join(' ')}>{rows.length}</p>
    </>
  );
}
export const gridToolsFilters: Example = t => <Filtered t={t} />;
