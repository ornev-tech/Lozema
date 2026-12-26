/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import * as L from '@lozema/react';
import * as Reports from '@lozema/react/business-charts';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/business-charts/business-charts.css';

export const ComboChart: Sample = ({ t }) => {
  const reader = L.useReader();
  const share = (value: number) => formatPercent(value, reader);
  return (
    <Reports.ComboChart
      title={t('المبيعات وهامش الربح', 'Sales and margin')}
      summary={t('تجاوزت المبيعات هدفها منذ أبريل، وهبط الهامش مع ذلك.', 'Sales have been above their goal since April, while the margin fell.')}
      categoryName={t('الشهر', 'Month')}
      categories={[t('يناير', 'Jan'), t('فبراير', 'Feb'), t('مارس', 'Mar'), t('أبريل', 'Apr'), t('مايو', 'May'), t('يونيو', 'Jun')]}
      first={{ title: t('المبيعات بالألف ر.س', 'Sales in thousand SAR'), format: value => t(`${formatNumber(value, reader)} ألف ر.س`, `SAR ${formatNumber(value, reader)}K`) }}
      second={{ title: t('هامش الربح', 'Margin'), format: share, tick: share }}
      series={[
        { id: 'sales', name: t('المبيعات', 'Sales'), values: [180, 210, 195, 260, 290, 310], goals: [200, 220, 230, 240, 250, 260] },
        { id: 'margin', name: t('الهامش', 'Margin'), as: 'line', axis: 'second', values: [0.32, 0.31, 0.33, 0.27, 0.24, 0.22] },
      ]}
    />
  );
};
