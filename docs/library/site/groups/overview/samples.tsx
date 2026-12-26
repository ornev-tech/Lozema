/** @jsxImportSource react */
import * as Arranged from '@lozema/react/arrange';
import * as Compared from '@lozema/react/comparison';
import * as Heat from '@lozema/react/heatmap';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/comparison/comparison.css';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/heatmap/heatmap.css';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/arrange/arrange.css';

export const ComparisonViewer: Sample = ({ t }) => (
  <Compared.ComparisonViewer
    label={t('عرضا سعر للمكاتب', 'Two offers for the desks')}
    records={[{ id: 'a', title: t('شركة الأفق', 'Horizon Co.'), detail: t('العرض الحالي', 'The present offer') }, { id: 'b', title: t('مؤسسة النخيل', 'Palm Est.'), detail: t('عرض جديد', 'A new offer') }]}
    fields={[
      { id: 'price', group: t('السعر', 'Price'), label: t('سعر المكتب', 'Price of a desk'), values: [1250, 1180] },
      { id: 'vat', group: t('السعر', 'Price'), label: t('شامل الضريبة', 'Including tax'), values: [true, true] },
      { id: 'days', group: t('التسليم', 'Delivery'), label: t('أيام التسليم', 'Days to deliver'), values: [5, 12] },
      { id: 'city', group: t('التسليم', 'Delivery'), label: t('المدينة', 'City'), values: [t('الرياض', 'Riyadh'), t('الرياض', 'Riyadh')] },
      { id: 'note', group: t('التسليم', 'Delivery'), label: t('ملاحظة', 'Note'), values: [null, t('التركيب مجاني', 'Free assembly')] },
    ]}
  />
);

export const Heatmap: Sample = ({ t }) => (
  <Heat.Heatmap
    title={t('الطلبات حسب اليوم والساعة', 'Orders by day and hour')}
    rows={[{ id: 'sun', text: t('الأحد', 'Sunday') }, { id: 'mon', text: t('الاثنين', 'Monday') }, { id: 'tue', text: t('الثلاثاء', 'Tuesday') }, { id: 'wed', text: t('الأربعاء', 'Wednesday') }]}
    columns={[{ id: '9', text: '9' }, { id: '12', text: '12' }, { id: '15', text: '15' }, { id: '18', text: '18' }, { id: '21', text: '21' }]}
    values={[[4, 18, 22, 35, 41], [6, 15, 19, 30, 38], [3, 12, 0, 26, 33], [5, 17, 24, 37, null]]}
  />
);

export const Arrange: Sample = ({ t }) => {
  const [order, setOrder] = useState(['sales', 'stock', 'late', 'team']);
  const names: Record<string, string> = { sales: t('مبيعات اليوم', 'Sales today'), stock: t('مخزون قليل', 'Low stock'), late: t('طلبات متأخرة', 'Late orders'), team: t('أداء الفريق', 'Team results') };
  return <Arranged.Arrange label={t('أقسام لوحة المتابعة', 'Parts of the dashboard')} items={order.map(id => ({ id, label: names[id]! }))} onChange={setOrder} />;
};
