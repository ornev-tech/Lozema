/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { announce, Badge, Button, PageHeader, SegmentedControl, useReader } from '@lozema/react';
import { KpiTile, LineChart, RankedList } from '@lozema/react/charts';
import { Card, ItemList } from '@lozema/react/content';
import { useState, type ReactNode } from 'react';
import { allOrders, statuses } from './orders';
import { PageState, type PatternProps, type State } from './PageState';
import { wait } from './words';

type Period = 'week' | 'month';
const figures = {
  week: { sales: 18_450, orders: 23, average: 802, late: 2, days: ['2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22'], values: [2100, 1850, 3200, 2400, 2900, 2550, 3450] },
  month: { sales: 71_300, orders: 96, average: 743, late: 5, days: ['2026-11-24', '2026-12-01', '2026-12-08', '2026-12-15', '2026-12-22'], values: [11_200, 13_900, 12_450, 15_300, 18_450] },
};

export function Dashboard({ t, state = 'ready' }: PatternProps) {
  const reader = useReader();
  const [period, setPeriod] = useState<Period>('week');
  const [isLoading, setLoading] = useState(false);
  const refresh = async () => {
    setLoading(true);
    await wait();
    setLoading(false);
    announce(t('الأرقام محدّثة الآن', 'The figures are up to date'));
  };
  const money = (value: number) => formatMoney(value, 'SAR', reader);
  const now = figures[period];
  /* Each part asks the server by itself. One that fails says so in its own place, and the others work. */
  const part = (content: ReactNode, own: State = state === 'error' ? 'ready' : state) => (
    <PageState t={t} state={own} shape="card" empty={<p className="lz-muted">{t('لا طلبات في هذه الفترة', 'No orders in this period')}</p>}>{content}</PageState>
  );
  if (state === 'denied') return <><PageHeader title={t('لوحة التحكم', 'Dashboard')} /><PageState t={t} state="denied">{null}</PageState></>;
  return (
    <>
      <PageHeader title={t('لوحة التحكم', 'Dashboard')} actions={(
        <>
          <SegmentedControl label={t('الفترة', 'Period')} value={period} onChange={setPeriod} items={[{ value: 'week', text: t('7 أيام', '7 days') }, { value: 'month', text: t('30 يومًا', '30 days') }]} />
          <Button icon="refresh" busy={isLoading} onClick={refresh}>{t('تحديث', 'Refresh')}</Button>
        </>
      )} />
      <div className="pattern-board">
        {part(<KpiTile label={t('المبيعات', 'Sales')} value={money(now.sales)} change={0.12} trend={now.values} href="#reports" />)}
        {part(<KpiTile label={t('الطلبات', 'Orders')} value={formatNumber(now.orders, reader)} change={0.04} href="#orders" />)}
        {part(<KpiTile label={t('متوسط الطلب', 'Average order')} value={money(now.average)} change={-0.02} />)}
        {part(<KpiTile label={t('طلبات متأخرة', 'Late orders')} value={formatNumber(now.late, reader)} change={-0.5} better="down" href="#orders" />)}
        <div data-size="2">
          <Card title={t('المبيعات حسب اليوم', 'Sales by day')}>
            {part(<LineChart time title={t('المبيعات', 'Sales')} summary={t('أعلى قيمة في آخر الفترة.', 'The highest value is at the end of the period.')} axis={t('اليوم', 'Day')} categories={now.days} series={[{ id: 'sales', name: t('المبيعات', 'Sales'), values: now.values }]} format={money} />)}
          </Card>
        </div>
        <div data-size="2">
          <Card title={t('الأكثر مبيعًا', 'Best sellers')}>
            {part(<RankedList label={t('الأكثر مبيعًا', 'Best sellers')} items={[
              { id: '1', label: t('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'), value: 42 },
              { id: '2', label: t('مكتب خشبي', 'Wooden desk'), value: 27 },
              { id: '3', label: t('مصباح مكتب', 'Desk lamp'), value: 19 },
            ]} />, state)}
          </Card>
        </div>
        <div data-size="4">
          <Card title={t('أحدث الطلبات', 'Latest orders')} footer={<a href="#orders">{t('كل الطلبات', 'All orders')}</a>}>
            {part(<ItemList label={t('أحدث الطلبات', 'Latest orders')} items={allOrders.slice(0, 4).map(({ id, customer, status, total }) => ({
              id, title: `${t('طلب', 'Order')} ${id}`, href: `#order-${id}`, text: <bdi>{t(...customer)}</bdi>,
              value: <><Badge tone={statuses[status].tone}>{t(...statuses[status].name)}</Badge> <bdi className="lz-num">{money(total)}</bdi></>,
            }))} />)}
          </Card>
        </div>
      </div>
    </>
  );
}
