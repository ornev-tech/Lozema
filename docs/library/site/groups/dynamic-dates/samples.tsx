/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Dates from '@lozema/react/dynamic-dates';
import { useState } from 'react';
import type { Sample } from '../../samples';

export const DynamicDateRange: Sample = ({ t }) => {
  const [period, setPeriod] = useState<Dates.DateRule | null>({ kind: 'last', count: 30, unit: 'day' });
  return (
    <L.Field group label={t('تاريخ الطلب', 'Order date')}>
      <Dates.DynamicDateRange value={period} onChange={setPeriod} />
    </L.Field>
  );
};
