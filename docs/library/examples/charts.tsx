/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import { LozemaProvider, showToast, Toasts, useReader } from '@lozema/react';
import { ColumnChart, KpiTile, LineChart, Meter, RankedList, type ChartSeries } from '@lozema/react/charts';
import { Card } from '@lozema/react/content';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const useMoney = () => {
  const reader = useReader();
  return (value: number) => formatMoney(value, 'SAR', reader);
};
const days = Array.from({ length: 14 }, (_, at) => `2026-12-${String(at + 9).padStart(2, '0')}`);
const now = [4200, 5100, 4800, null, null, 6900, 7400, 7100, 8800, 8300, 9600, 9100, 10_400, 11_250];
const before = [3900, 4100, 4700, 5200, 4900, 5600, 5300, 6100, 6000, 6400, 7000, 6600, 7200, 7500];

function Figures({ t }: { t: Words }) {
  const money = useMoney();
  const note = t('عن 14 يومًا قبلها', 'against the 14 days before');
  return (
    <div className="lz-kpis lib-part">
      <KpiTile label={t('المبيعات', 'Sales')} value={money(125_000)} change={0.12} note={note} trend={now} href="#orders" action={t('عرض الطلبات', 'View orders')} />
      <KpiTile label={t('تكلفة الشحن', 'Shipping cost')} value={money(8400)} change={-0.08} better="down" note={note} trend={before.toReversed()} href="#costs" action={t('عرض التكاليف', 'View costs')} />
      <KpiTile label={t('المرتجعات', 'Returns')} value={money(987_654_321.5)} change={0.034} better="down" note={note} />
      <KpiTile label={t('العملاء الجدد', 'New customers')} value="18" change={0} note={note} />
    </div>
  );
}

function Pictures({ t }: { t: Words }) {
  const money = useMoney();
  const sales: ChartSeries[] = [{ id: 'now', name: t('الفترة الحالية', 'This period'), values: now }, { id: 'before', name: t('الفترة السابقة', 'Previous period'), values: before }];
  const months = [t('يوليو', 'Jul'), t('أغسطس', 'Aug'), t('سبتمبر', 'Sep'), t('أكتوبر', 'Oct'), t('نوفمبر', 'Nov'), t('ديسمبر', 'Dec')];
  const groups: ChartSeries[] = [
    { id: 'desks', name: t('مكاتب', 'Desks'), values: [120, 90, 140, 160, 130, 180] },
    { id: 'chairs', name: t('كراسي', 'Chairs'), values: [80, 110, 95, 120, 150, 140] },
    { id: 'lamps', name: t('إضاءة', 'Lamps'), values: [40, 35, 60, 55, 70, 65] },
    { id: 'shelves', name: t('أرفف', 'Shelves'), values: [30, 45, 25, 40, 35, 50] },
    { id: 'other', name: t('أخرى', 'Other'), values: [20, 15, 30, 10, 25, 20] },
  ];
  return (
    <div className="lib-cards">
      <Card title={t('المبيعات عبر الفترة', 'Sales over the period')}>
        <LineChart title={t('المبيعات عبر الفترة', 'Sales over the period')} summary={t('ارتفعت المبيعات في الأسبوع الأخير.', 'Sales went up in the last week.')} axis={t('اليوم', 'Day')} categories={days} series={sales} format={money} onSelect={at => showToast(t(`فُتح اليوم ${at + 1}`, `Day ${at + 1} was opened`))} />
      </Card>
      <Card title={t('العملاء الجدد', 'New customers')}>
        <LineChart title={t('العملاء الجدد', 'New customers')} summary={t('18 عميلًا جديدًا.', '18 new customers.')} axis={t('الشهر', 'Month')} categories={months} series={[{ id: 'new', name: t('العملاء', 'Customers'), values: [1, 3, 2, 4, 3, 5] }]} target={{ value: 4, text: t('الهدف', 'Goal') }} />
      </Card>
      <Card title={t('القطع المبيعة حسب الشهر', 'Items sold by month')}>
        <ColumnChart time stacked title={t('القطع المبيعة حسب الشهر', 'Items sold by month')} summary={t('ديسمبر هو الأعلى.', 'December is the highest.')} axis={t('الشهر', 'Month')} categories={months} series={groups} target={{ value: 400, text: t('هدف الشهر', 'Goal of the month') }} />
      </Card>
      <Card title={t('صافي الربح', 'Net profit')}>
        <ColumnChart title={t('صافي الربح', 'Net profit')} summary={t('الرياض هي الأعلى، وجدة خاسرة.', 'Riyadh is the highest, Jeddah has a loss.')} axis={t('الفرع', 'Branch')} categories={[t('الرياض', 'Riyadh'), t('جدة', 'Jeddah'), t('الدمام', 'Dammam'), t('أبها', 'Abha')]} series={[{ id: '2025', name: '2025', values: [320_000, 60_000, 150_000, 0] }, { id: '2026', name: '2026', values: [410_000, -90_000, 170_000, 1200] }]} format={money} />
      </Card>
      <Card title={t('الأكثر مبيعًا', 'Best sellers')}>
        <RankedList format={money} items={[{ id: '1', label: t('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'), value: 123_456_789, href: '#p1' }, { id: '2', label: t('مكتب خشبي', 'Wooden desk'), value: 61_000_000, href: '#p2' }, { id: '3', label: t('مصباح', 'Lamp'), value: 1250 }, { id: '4', label: t('رف', 'Shelf'), value: 0 }]} />
      </Card>
      <Card title={t('الحدود', 'Limits')}>
        <Meter label={t('مساحة الملفات', 'File storage')} value={45} max={100} limits={{ near: 80, past: 95 }} />
        <Meter label={t('المستخدمون', 'Users')} value={84} max={100} limits={{ near: 80, past: 95 }} />
        <Meter label={t('مخزون الكراسي', 'Stock of chairs')} value={3} max={60} limits={{ near: 10, past: 5 }} />
      </Card>
      <Card title={t('الزيارات', 'Visits')}>
        <LineChart title={t('الزيارات', 'Visits')} summary="" axis={t('اليوم', 'Day')} categories={[]} series={[]} />
      </Card>
    </div>
  );
}

export const charts: Example = t => (
  <>
    <h1>{t('لوحة المعلومات', 'Dashboard')}</h1>
    <Figures t={t} />
    <Pictures t={t} />
    <Toasts />
  </>
);

/* For people who are used to time from left to right in Arabic too. */
export const chartsLtr: Example = t => (
  <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ chartsLtr: true }}>
    <h1>{t('الزمن من اليسار', 'Time from the left')}</h1>
    <Pictures t={t} />
  </LozemaProvider>
);
