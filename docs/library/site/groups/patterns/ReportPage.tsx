/** @jsxImportSource react */
/* oxlint-disable react/no-unstable-nested-components -- the cells of a table are functions that return a part of a row, not components */
import { formatMoney, formatNumber } from '@lozema/core';
import { Button, Callout, DateRangePicker, DateText, EmptyState, Field, MenuButton, PageHeader, ProgressBar, Select, showToast, useReader, type DateRange } from '@lozema/react';
import { ColumnChart, KpiTile } from '@lozema/react/charts';
import { Card, ItemList } from '@lozema/react/content';
import { SimpleTable } from '@lozema/react/simple-table';
import { useEffect, useRef, useState } from 'react';
import { PageState, type PatternProps } from './PageState';
import type { Both } from './words';

const reports: readonly { id: string; name: Both; text: Both }[] = [
  { id: 'sales', name: ['المبيعات حسب الفرع', 'Sales by branch'], text: ['إجمالي الطلبات المسلّمة لكل فرع', 'Delivered orders of each branch'] },
  { id: 'stock', name: ['المخزون الراكد', 'Stock that does not move'], text: ['منتجات لم تُبع خلال الفترة', 'Products not sold in the period'] },
];
const rows: readonly { id: string; name: Both; orders: number; total: number }[] = [
  { id: 'riyadh', name: ['الرياض', 'Riyadh'], orders: 48, total: 38_200 },
  { id: 'jeddah', name: ['جدة', 'Jeddah'], orders: 31, total: 21_450 },
  { id: 'cairo', name: ['القاهرة', 'Cairo'], orders: 17, total: 11_650 },
];

export function ReportPage({ t, state = 'ready' }: PatternProps) {
  const reader = useReader();
  const [report, setReport] = useState<string>('sales');
  const [days, setDays] = useState<DateRange>({ from: '2026-12-01', to: '2026-12-22' });
  const [branch, setBranch] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | undefined>();
  /* Null: not run yet. Below 1: running. The result keeps the choices it was made with. */
  const [progress, setProgress] = useState<number | null>(null);
  const [made, setMade] = useState<{ days: DateRange; branch: string | null } | null>(null);
  const timer = useRef<ReturnType<typeof setInterval>>(undefined);
  useEffect(() => () => clearInterval(timer.current), []);
  const isRunning = progress !== null && progress < 1;
  const money = (value: number) => formatMoney(value, 'SAR', reader);
  const stop = () => { clearInterval(timer.current); setProgress(null); };
  const run = () => {
    if (!days.from || !days.to) return setProblem(t('اختر بداية الفترة ونهايتها', 'Choose the start and the end of the period'));
    setProblem(undefined);
    setMade(null);
    setProgress(0);
    let part = 0;
    timer.current = setInterval(() => {
      part += 0.25;
      setProgress(part);
      if (part < 1) return;
      clearInterval(timer.current);
      setMade({ days, branch });
    }, 350);
  };
  const shown = rows.filter(({ id }) => !made?.branch || id === made.branch);
  const total = shown.reduce((sum, row) => sum + row.total, 0);
  const chosen = reports.find(({ id }) => id === report)!;
  const save = (kind: string) => showToast(`${t('بدأ تنزيل ملف', 'The download has started:')} ${kind}`);
  return (
    <>
      <PageHeader title={t('التقارير', 'Reports')} />
      <PageState t={t} state={state} empty={<EmptyState kind="noData" title={t('لا تقارير متاحة', 'No reports yet')} />}>
        <div className="pattern">
          <Card title={t(...chosen.name)} footer={(
            <div className="pattern-row">
              <Button variant="main" icon="chart" busy={isRunning} onClick={run}>{t('تشغيل التقرير', 'Run the report')}</Button>
              {isRunning ? <Button onClick={stop}>{t('إيقاف', 'Stop')}</Button> : null}
              <MenuButton label={t('تنزيل', 'Download')} icon="download" disabled={!made} items={[{ text: 'Excel', onSelect: () => save('Excel') }, { text: 'PDF', onSelect: () => save('PDF') }, { text: 'CSV', onSelect: () => save('CSV') }]} />
            </div>
          )}>
            <div className="pattern">
              <p className="lz-muted">{t(...chosen.text)}</p>
              <div className="pattern-fields">
                <Field label={t('التقرير', 'Report')}><Select value={report} onChange={id => { setReport(id ?? 'sales'); setMade(null); }} items={reports.map(({ id, name }) => ({ value: id, text: t(...name) }))} /></Field>
                <Field label={t('الفترة', 'Period')} group required error={problem}><DateRangePicker value={days} onChange={setDays} /></Field>
                <Field label={t('الفرع', 'Branch')}><Select value={branch} onChange={setBranch} placeholder={t('كل الفروع', 'Every branch')} items={rows.map(({ id, name }) => ({ value: id, text: t(...name) }))} /></Field>
              </div>
            </div>
          </Card>
          {isRunning ? <ProgressBar label={t('يُحسب التقرير', 'The report is being made')} value={progress} /> : null}
          {made && report === 'stock' ? <EmptyState kind="noResults" title={t('كل المنتجات بيعت في هذه الفترة', 'Every product was sold in this period')} /> : null}
          {made && report === 'sales' ? (
            <section className="pattern" aria-label={t('نتيجة التقرير', 'Result of the report')}>
              <Callout tone="success" announce title={t('التقرير جاهز', 'The report is ready')}>{t('من', 'From')} <DateText value={made.days.from!} /> {t('إلى', 'to')} <DateText value={made.days.to!} /></Callout>
              <div className="pattern-fields">
                <KpiTile label={t('إجمالي المبيعات', 'Total sales')} value={money(total)} />
                <KpiTile label={t('عدد الطلبات', 'Orders')} value={formatNumber(shown.reduce((sum, row) => sum + row.orders, 0), reader)} />
              </div>
              <Card title={t('المبيعات حسب الفرع', 'Sales by branch')}>
                <ColumnChart title={t('المبيعات حسب الفرع', 'Sales by branch')} summary={t('الرياض هي الأعلى.', 'Riyadh is the highest.')} axis={t('الفرع', 'Branch')} categories={shown.map(({ name }) => t(...name))} series={[{ id: 'total', name: t('المبيعات', 'Sales'), values: shown.map(row => row.total) }]} format={money} />
              </Card>
              <SimpleTable label={t('المبيعات حسب الفرع', 'Sales by branch')} rows={shown} rowId={({ id }) => id} rowName={({ name }) => t(...name)} columns={[
                { id: 'name', title: t('الفرع', 'Branch'), cell: ({ name }) => t(...name) },
                { id: 'orders', title: t('الطلبات', 'Orders'), number: true, cell: row => <bdi className="lz-num">{formatNumber(row.orders, reader)}</bdi> },
                { id: 'total', title: t('المبيعات', 'Sales'), number: true, cell: row => <bdi className="lz-num">{money(row.total)}</bdi> },
              ]} />
            </section>
          ) : null}
          <Card title={t('آخر ما شُغّل', 'Run lately')}><ItemList items={[{ id: '1', title: t('المبيعات حسب الفرع', 'Sales by branch'), text: <DateText value="2026-12-21" />, actions: <Button size="sm" icon="download" onClick={() => save('Excel')}>Excel</Button> }]} /></Card>
        </div>
      </PageState>
    </>
  );
}
