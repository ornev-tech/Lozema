/** @jsxImportSource react */
import { PivotTable, type PivotField, type PivotLayout } from '@lozema/react/pivot-table';
import { useState } from 'react';
import type { Example } from './main';

const records = [
  { status: 'new', payment: 'cash', city: 'Cairo', total: 1250.5 },
  { status: 'new', payment: 'card', city: 'Giza', total: 90.1 },
  { status: 'work', payment: 'cash', city: 'Cairo', total: 410.2 },
  { status: 'done', payment: 'card', city: 'Cairo', total: 2300 },
  { status: 'done', payment: 'bank', city: null, total: 150 },
  { status: 'done', payment: 'cash', city: 'Giza', total: 75 },
].flatMap(one => [one, { ...one, number: one.total * 10 }]).concat(Array.from({ length: 60 }, (_, at) => ({ status: 'done', payment: 'cash', city: 'Giza', total: 1, number: at })));

function Summary({ t }: { t: Parameters<Example>[0] }) {
  const [layout, setLayout] = useState<PivotLayout>({ rows: ['status', 'city'], column: 'payment', measure: 'total' });
  const [opened, setOpened] = useState('');
  const fields: PivotField[] = [
    { id: 'status', title: t('الحالة', 'Status'), kind: 'group', options: [{ value: 'new', text: t('جديد', 'New') }, { value: 'work', text: t('قيد التنفيذ', 'In progress') }, { value: 'done', text: t('مكتمل', 'Done') }] },
    { id: 'payment', title: t('الدفع', 'Payment'), kind: 'group', options: [{ value: 'cash', text: t('نقدًا', 'Cash') }, { value: 'card', text: t('بطاقة', 'Card') }, { value: 'bank', text: t('تحويل بنكي', 'Bank transfer') }] },
    { id: 'city', title: t('المدينة', 'City'), kind: 'group', options: [{ value: 'Cairo', text: t('القاهرة', 'Cairo') }, { value: 'Giza', text: t('الجيزة', 'Giza') }] },
    { id: 'number', title: t('الرقم', 'Number'), kind: 'group' },
    { id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' },
  ];
  return (
    <>
      <h1>{t('ملخص الطلبات', 'Summary of orders')}</h1>
      <PivotTable label={t('ملخص الطلبات', 'Summary of orders')} records={records} fields={fields} value={layout} onChange={setLayout} onOpen={(found, place) => setOpened(JSON.stringify([found.length, place]))} />
      <output className="lz-sr" data-test="opened">{opened}</output>
    </>
  );
}
export const pivotTable: Example = t => <Summary t={t} />;
