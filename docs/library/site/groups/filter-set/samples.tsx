/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Dates from '@lozema/react/dynamic-dates';
import * as Filters from '@lozema/react/filter-set';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/filter-set/filter-set.css';

export const FilterSet: Sample = ({ t }) => {
  const reader = L.useReader();
  const usual = ['date', 'Status', 'Customer'];
  const fields: Filters.FilterField[] = [
    { name: 'Customer', text: t('العميل', 'Customer'), type: 'text' },
    { name: 'Status', text: t('الحالة', 'Status'), type: 'choice', items: [{ value: 'new', text: t('جديد', 'New') }, { value: 'sent', text: t('تم الشحن', 'Sent') }, { value: 'cancelled', text: t('ملغي', 'Cancelled') }] },
    { name: 'City', text: t('المدينة', 'City'), type: 'text' },
    { name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' },
    { name: 'Paid', text: t('مدفوع', 'Paid'), type: 'yesNo' },
  ];
  const [shown, setShown] = useState<readonly string[]>(usual);
  const [search, setSearch] = useState('');
  const [period, setPeriod] = useState<Dates.DateRule | null>({ kind: 'last', count: 30, unit: 'day' });
  const [conditions, setConditions] = useState<readonly Filters.FilterCondition[]>([{ field: 'Status', operator: 'noneOf', value: ['cancelled'] }]);
  const said = period && Dates.describeRule(period, reader);
  const date = {
    id: 'date', label: t('تاريخ الطلب', 'Order date'), group: true, required: true, active: said, onRemove: () => setPeriod(null),
    control: <Filters.FilterButton label={t('تاريخ الطلب', 'Order date')} active={said}><L.Field group label={t('تاريخ الطلب', 'Order date')}><Dates.DynamicDateRange value={period} onChange={(next, isComplete) => { if (isComplete) setPeriod(next); }} /></L.Field></Filters.FilterButton>,
  };
  const others = Filters.useConditionFilters(fields, conditions, setConditions);
  return (
    <Filters.FilterSet
      filters={[date, ...others]} shown={shown} usual={usual} onShown={setShown}
      search={search} onSearch={setSearch} placeholder={t('الرقم أو اسم العميل', 'Number or customer')}
      onClear={() => { setPeriod(null); setConditions([]); setSearch(''); }}
    />
  );
};

export const ConditionFilter: Sample = ({ t }) => {
  const [condition, setCondition] = useState<Filters.FilterCondition | null>({ field: 'City', operator: 'without', value: t('الرياض', 'Riyadh') });
  return (
    <L.Field group label={t('المدينة', 'City')}>
      <Filters.ConditionFilter field={{ name: 'City', text: t('المدينة', 'City'), type: 'text' }} value={condition} onChange={setCondition} />
    </L.Field>
  );
};

export const FilterButton: Sample = ({ t }) => {
  const [stock, setStock] = useState(false);
  return (
    <L.Field group label={t('المخزون', 'Stock')}>
      <Filters.FilterButton label={t('المخزون', 'Stock')} active={stock ? t('المتوفر فقط', 'Only in stock') : null}>
        <L.Checkbox label={t('المتوفر فقط', 'Only in stock')} checked={stock} onChange={setStock} />
      </Filters.FilterButton>
    </L.Field>
  );
};
