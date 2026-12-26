/** @jsxImportSource react */
import { DynamicDateRange, describeRule } from '@lozema/react/dynamic-dates';
import { FilterSet, useConditionFilters, type FilterSetProps } from '@lozema/react/filter-set';
import { useState } from 'react';
import { reader, say, zone } from '../../Shared/page.tsx';
import { withMeaning } from './orderConditions.ts';
import { conditionFields, NO_FILTERS, USUAL_FILTERS, type Filters, type PageData } from './orders.ts';

interface Props extends Omit<FilterSetProps, 'filters' | 'usual' | 'onClear'> {
  page: Pick<PageData, 'Payments'>;
  value: Filters;
  onChange: (part: Partial<Filters>) => void;
}

/** The filters above the orders, where each person chooses which ones stand there. */
export default function OrderFilterSet({ page, value, onChange, ...bar }: Props) {
  const { period, where } = value;
  const [fields] = useState(() => conditionFields(field => say(`Db.Sales.Order.${field}`), page));
  const conditions = useConditionFilters(fields, where, next => onChange(withMeaning(period, next, fields, zone)));
  const changePeriod = (next: Filters['period']) => onChange(withMeaning(next, where, fields, zone));
  return (
    <FilterSet {...bar} usual={USUAL_FILTERS} onClear={() => onChange({ ...NO_FILTERS, status: value.status, groups: value.groups })}
      filters={[{
        id: 'period', label: say('Db.Sales.Order.OrderDate'), group: true, active: period && describeRule(period, reader), onRemove: () => changePeriod(null),
        control: <DynamicDateRange value={period} onChange={(next, isComplete) => { if (isComplete) changePeriod(next); }} />,
      }, ...conditions]} />
  );
}
