/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { LineChart } from '@lozema/react/charts';
import { stringFormat } from '@serenity-is/corelib';
import { CURRENCY } from '../Sales/Products/products.ts';
import { reader, say } from '../Shared/page.tsx';
import { ordersOf, partNames, type Period, type SalesResponse } from './dashboard.ts';

const text = (key: string) => say(`Site.Dashboard.${key}`);
const AXIS: Record<Period, string> = { 7: 'Day', 30: 'Day', 90: 'WeekFrom', 365: 'Month' };

/** A file of its own, loaded after the figures: the page is readable before the chart is there. */
export default function SalesChart({ sales, period }: { sales: SalesResponse; period: Period }) {
  const { Current, Previous, Points, PreviousPoints } = sales;
  const money = (amount: number) => formatMoney(amount, CURRENCY, reader);
  return (
    <LineChart
      time
      title={text('SalesOverTime')}
      summary={stringFormat(text('ChartSummary'), money(Current.Total), formatNumber(Current.Orders, reader), money(Previous.Total))}
      axis={text(AXIS[period])}
      categories={partNames(Points, period, reader.language)}
      series={[{ id: 'now', name: text('ThisPeriod'), values: Points.map(point => point.Total) }, { id: 'before', name: text('PeriodBefore'), values: PreviousPoints.map(point => point.Total) }]}
      format={money}
      onSelect={at => { location.assign(ordersOf(Points.slice(at, at + 1))); }}
    />
  );
}
