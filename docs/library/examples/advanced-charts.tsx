/** @jsxImportSource react */
import { DonutChart, FunnelChart, GaugeChart, ShareBar, StatusHistory, type StatusRun } from '@lozema/react/advanced-charts';
import { Card } from '@lozema/react/content';
import type { Example } from './main';

export const advancedCharts: Example = t => {
  const runs: StatusRun[] = Array.from({ length: 30 }, (_, at) => {
    const tone = at === 11 || at === 12 ? 'danger' : at === 20 ? 'warning' : 'success';
    const day = String(at + 1).padStart(2, '0');
    return { id: day, tone, text: `${day}/11/2026${tone === 'success' ? '' : t('، ملفان ناقصان', ', 2 files missing')}` };
  });
  return (
    <>
      <h1>{t('رسوم متقدمة', 'Advanced charts')}</h1>
      <div className="lib-cards">
        <Card title={t('الطلبات حسب الحالة', 'Orders by status')}>
          <DonutChart label={t('الطلبات حسب الحالة', 'Orders by status')} parts={[{ id: 'done', name: t('مكتمل', 'Completed'), value: 6400 }, { id: 'sent', name: t('مشحون', 'Shipped'), value: 2100 }, { id: 'new', name: t('جديد', 'New'), value: 1500 }, { id: 'back', name: t('مرتجع', 'Returned'), value: 700 }, { id: 'stop', name: 'Haly Red', value: 400 }, { id: 'rest', name: t('أخرى', 'Other'), value: 250 }]} />
        </Card>
        <Card title={t('المبيعات حسب القناة', 'Sales by channel')}>
          <ShareBar label={t('المبيعات حسب القناة', 'Sales by channel')} parts={[{ id: 'web', name: t('الموقع', 'Website'), value: 62 }, { id: 'store', name: t('المتجر', 'Store'), value: 28 }, { id: 'phone', name: t('الهاتف', 'Phone'), value: 10 }]} />
          <ShareBar label={t('كلها من الموقع', 'All from the website')} parts={[{ id: 'web', name: t('الموقع', 'Website'), value: 5 }, { id: 'store', name: t('المتجر', 'Store'), value: 0 }]} />
        </Card>
        <Card title={t('الحدود', 'Limits')}>
          <div className="lib-row">
            <GaugeChart label={t('امتلاء المخزن', 'Warehouse space')} value={45} max={100} />
            <GaugeChart label={t('المستخدمون', 'Users')} value={84} max={100} limits={{ near: 80, past: 95 }} />
            <GaugeChart label={t('المخزون', 'Stock')} value={3} max={60} limits={{ near: 10, past: 5 }} />
          </div>
        </Card>
        <Card title={t('من الزيارة إلى الطلب', 'From visit to order')}>
          <FunnelChart label={t('من الزيارة إلى الطلب', 'From visit to order')} steps={[{ id: 'visit', name: t('زيارة', 'Visits'), value: 12_000 }, { id: 'cart', name: t('سلة', 'Carts'), value: 3000 }, { id: 'pay', name: t('دفع', 'Payments'), value: 1800 }, { id: 'order', name: t('طلب', 'Orders'), value: 1800 }]} />
        </Card>
        <Card title={t('النسخ الاحتياطي', 'Backup')}>
          <StatusHistory label={t('النسخ الاحتياطي', 'Backup')} runs={runs} />
        </Card>
        <Card title={t('بلا بيانات', 'Without data')}>
          <DonutChart label={t('بلا بيانات', 'Without data')} parts={[]} />
        </Card>
      </div>
    </>
  );
};
