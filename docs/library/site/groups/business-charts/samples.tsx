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

export const ScatterChart: Sample = ({ t }) => {
  const reader = L.useReader();
  const pieces = (value: number) => t(`${formatNumber(value, reader)} قطعة`, `${formatNumber(value, reader)} pieces`);
  return (
    <Reports.ScatterChart
      title={t('سعر المنتجات ومبيعاتها', 'Price and sales of the products')}
      summary={t('الأرخص يُباع أكثر، إلا الساعة الذكية فهي غالية وكثيرة البيع.', 'What is cheaper sells more, except the smart watch: it is expensive and sells well.')}
      pointName={t('المنتج', 'Product')}
      x={{ title: t('السعر بالريال', 'Price in SAR'), format: value => t(`${formatNumber(value, reader)} ر.س`, `SAR ${formatNumber(value, reader)}`), zero: true }}
      y={{ title: t('المبيعات بالقطعة', 'Pieces sold'), format: pieces, zero: true }}
      groups={[{ id: 'tech', name: t('إلكترونيات', 'Electronics') }, { id: 'home', name: t('منزل', 'Home') }, { id: 'kids', name: t('أطفال', 'Children') }]}
      points={[
        { id: 'watch', name: t('ساعة ذكية', 'Smart watch'), x: 640, y: 410, group: 'tech' },
        { id: 'phones', name: t('سماعات', 'Headphones'), x: 280, y: 330, group: 'tech' },
        { id: 'cable', name: t('كابل شحن', 'Charging cable'), x: 35, y: 540, group: 'tech' },
        { id: 'speaker', name: t('مكبر صوت', 'Speaker'), x: 420, y: 150, group: 'tech' },
        { id: 'lamp', name: t('مصباح مكتب', 'Desk lamp'), x: 160, y: 280, group: 'home' },
        { id: 'kettle', name: t('غلاية', 'Kettle'), x: 190, y: 300, group: 'home' },
        { id: 'vacuum', name: t('مكنسة', 'Vacuum cleaner'), x: 710, y: 60, group: 'home' },
        { id: 'towels', name: t('مناشف', 'Towels'), x: 90, y: 460, group: 'home' },
        { id: 'blocks', name: t('مكعبات', 'Building blocks'), x: 120, y: 390, group: 'kids' },
        { id: 'puzzle', name: t('أحجية', 'Puzzle'), x: 60, y: 430, group: 'kids' },
        { id: 'bike', name: t('دراجة', 'Bicycle'), x: 560, y: 90, group: 'kids' },
      ]}
    />
  );
};
