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

export const WaterfallChart: Sample = ({ t }) => {
  const reader = L.useReader();
  return (
    <Reports.WaterfallChart
      title={t('من المبيعات إلى صافي الربح', 'From sales to net profit')}
      summary={t('تكلفة البضاعة تأخذ أكثر من نصف صافي المبيعات.', 'The cost of the goods takes more than half of the net sales.')}
      format={value => t(`${formatNumber(value, reader)} ألف ر.س`, `SAR ${formatNumber(value, reader)}K`)}
      steps={[
        { id: 'sales', name: t('المبيعات', 'Sales'), value: 480.5 },
        { id: 'returns', name: t('المرتجعات', 'Returns'), value: -32.3 },
        { id: 'net', name: t('صافي المبيعات', 'Net sales'), total: true },
        { id: 'goods', name: t('تكلفة البضاعة', 'Cost of goods'), value: -251.7 },
        { id: 'shipping', name: t('الشحن والتغليف', 'Shipping and packing'), value: -48.2 },
        { id: 'services', name: t('إيراد الخدمات', 'Income from services'), value: 36.4 },
        { id: 'profit', name: t('صافي الربح', 'Net profit'), total: true },
      ]}
    />
  );
};

export const BulletChart: Sample = ({ t }) => {
  const reader = L.useReader();
  return (
    <Reports.BulletChart
      title={t('مبيعات الفروع مقابل الهدف', 'Sales of the branches against their target')}
      summary={t('تجاوزت الرياض هدفها، وجدة أبعد الفروع عن هدفها.', 'Riyadh is past its target, and Jeddah is the furthest from its own.')}
      comparison={t('العام الماضي', 'Last year')}
      format={value => t(`${formatNumber(value, reader)} ألف ر.س`, `SAR ${formatNumber(value, reader)}K`)}
      ranges={[
        { name: t('ضعيف', 'Weak'), to: row => row.target! * 0.7 },
        { name: t('مقبول', 'Fair'), to: row => row.target! * 0.95 },
        { name: t('جيد', 'Good'), to: row => row.target! * 1.2 },
      ]}
      rows={[
        { id: 'riyadh', name: t('الرياض', 'Riyadh'), value: 312, target: 290, compare: 265 },
        { id: 'jeddah', name: t('جدة', 'Jeddah'), value: 158, target: 240, compare: 210 },
        { id: 'dammam', name: t('الدمام', 'Dammam'), value: 171, target: 180, compare: 160 },
      ]}
    />
  );
};
