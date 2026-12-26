/** @jsxImportSource react */
import { Button, Field } from '@lozema/react';
import { FilterBuilder, isFilterComplete, toCriteria, TransferList, TreeMultiSelect, TreeSelect, type FilterField, type FilterGroup, type TreeItem } from '@lozema/react/advanced-choices';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
export const categories = (t: Words): TreeItem[] => [
  { value: 'office', text: t('أثاث المكتب', 'Office furniture'), other: t('Office furniture', 'أثاث المكتب'), items: [
    { value: 'chairs', text: t('كراسي', 'Chairs'), items: [{ value: 'mesh', text: t('ظهر شبكي', 'Mesh back') }, { value: 'leather', text: t('جلد', 'Leather') }] },
    { value: 'desks', text: t('مكاتب', 'Desks') },
    { value: 'old', text: t('موديلات قديمة', 'Old models'), disabled: true },
  ] },
  { value: 'light', text: t('إضاءة', 'Lighting'), items: [{ value: 'lamps', text: t('مصابيح', 'Lamps') }, { value: 'bulbs', text: t('لمبات', 'Bulbs') }] },
  { value: 'gifts', text: t('هدايا', 'Gifts') },
];
export const filterFields = (t: Words): FilterField[] => [
  { name: 'CustomerName', text: t('العميل', 'Customer'), type: 'text' },
  { name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' },
  { name: 'OrderDate', text: t('تاريخ الطلب', 'Date of the order'), type: 'date' },
  { name: 'Status', text: t('الحالة', 'Status'), type: 'choice', items: [{ value: 1, text: t('جديد', 'New') }, { value: 2, text: t('مشحون', 'Shipped') }, { value: 3, text: t('ملغي', 'Canceled') }] },
  { name: 'IsPaid', text: t('مدفوع', 'Paid'), type: 'yesNo' },
];

interface Start {
  category: string | null;
  several: string[];
  rights: string[];
  filter: FilterGroup;
}
function Choices({ t, start }: { t: Words; start: Start }) {
  const [category, setCategory] = useState(start.category);
  const [several, setSeveral] = useState(start.several);
  const [rights, setRights] = useState(start.rights);
  const [filter, setFilter] = useState(start.filter);
  const [criteria, setCriteria] = useState('');
  const [isAsked, setAsked] = useState(false);
  const all = [
    { value: 'orders-read', text: t('عرض الطلبات', 'See orders'), detail: 'Orders:Read' }, { value: 'orders-write', text: t('تعديل الطلبات', 'Change orders'), detail: 'Orders:Write' },
    { value: 'products-read', text: t('عرض المنتجات', 'See products'), detail: 'Products:Read' }, { value: 'products-write', text: t('تعديل المنتجات', 'Change products'), detail: 'Products:Write' },
    { value: 'audit', text: t('سجل التدقيق', 'Audit log'), detail: 'Audit:Read', disabled: true },
  ];
  return (
    <>
      <h1>{t('اختيارات متقدمة', 'Advanced choices')}</h1>
      <div className="lib-cards">
        <Field label={t('التصنيف', 'Category')}><TreeSelect items={categories(t)} value={category} onChange={setCategory} placeholder={t('اختر تصنيفًا', 'Choose a category')} /></Field>
        <Field label={t('يظهر في', 'Shown in')}><TreeMultiSelect items={categories(t)} value={several} onChange={setSeveral} placeholder={t('اختر التصنيفات', 'Choose categories')} /></Field>
      </div>
      <Field group label={t('صلاحيات الدور', 'Rights of the role')}>
        <TransferList items={all} value={rights} onChange={setRights} labels={{ available: t('كل الصلاحيات', 'All rights'), chosen: t('صلاحيات هذا الدور', 'Rights of this role') }} />
      </Field>
      <h2>{t('تصفية الطلبات', 'Filter the orders')}</h2>
      <FilterBuilder fields={filterFields(t)} value={filter} onChange={setFilter} showProblems={isAsked} />
      <p className="lib-row">
        <Button variant="main" onClick={() => {
          setAsked(true);
          setCriteria(isFilterComplete(filter) ? JSON.stringify(toCriteria(filter, filterFields(t))) : '');
        }}>{t('عرض النتائج', 'Show the results')}</Button>
      </p>
      <output data-values={JSON.stringify({ category, several, rights })} data-criteria={criteria} />
    </>
  );
}

export const advancedChoices: Example = t => <Choices t={t} start={{ category: 'mesh', several: ['mesh', 'lamps', 'bulbs'], rights: ['orders-read', 'audit'], filter: { match: 'all', rules: [{ field: 'CustomerName', operator: 'contains', value: t('النور', 'Noor') }, { field: 'OrderDate', operator: 'between', value: ['2026-12-01', '2026-12-22'] }, { match: 'any', rules: [{ field: 'Status', operator: 'oneOf', value: [1, 2] }, { field: 'Total', operator: 'more', value: 5000 }] }] } }} />;
/** Nothing is chosen, for the tests. */
export const advancedChoicesEmpty: Example = t => <Choices t={t} start={{ category: null, several: [], rights: [], filter: { match: 'all', rules: [] } }} />;
