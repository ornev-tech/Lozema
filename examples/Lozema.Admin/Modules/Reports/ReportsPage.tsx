/** @jsxImportSource react */
import { formatDate, formatMoney, formatNumber, fromMoment } from '@lozema/core';
import { Button, Callout, Checkbox, DateRangePicker, Field, RadioGroup, Select, Spinner, Toasts } from '@lozema/react';
import { PivotTable } from '@lozema/react/pivot-table';
import { stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { CURRENCY } from '../Sales/Products/products.ts';
import { PageActions } from '../Shared/PageActions.tsx';
import { ask, inPage, pageData, reader, say, zone } from '../Shared/page.tsx';
import { openingOf, withView } from '../Shared/views.ts';
import { daysOf, PERIODS, readAsked, REPORTS, SHAPES, showOrders, showProducts, writeAsked, type Asked, type OrderRow, type PageData, type Period, type ProductRow, type ReportId } from './reports.ts';

const ViewsMenu = lazy(() => import('../Shared/ViewsMenu.tsx'));
const page = pageData<PageData>();
const text = (key: string) => say(`Site.Reports.${key}`);
const today = fromMoment(new Date().toISOString(), zone).date;
const asPage = (address: string) => readAsked(address, page.MaySeeProducts);
const opening = await openingOf(location.search, page.Views);
const reports = REPORTS.filter(report => report !== 'Products' || page.MaySeeProducts);

type Answer = { report: 'Orders'; rows: OrderRow[] } | { report: 'Products'; rows: ProductRow[] };
interface State { answer: Answer | null; problem: string | null; isRunning: boolean }

/** Asks the server again when the report, its days or the cancelled orders change. Another arrangement of the table needs no answer. */
function useReport({ report, period, days, cancelled }: Asked, turn: number): State {
  const { from, to } = daysOf(period, days, today);
  const wanted = from && to ? JSON.stringify([report, { From: from, To: to, TimeZone: zone, WithCancelled: cancelled }, turn]) : null;
  const [state, setState] = useState<{ of: string | null; answer: Answer | null; problem: string | null }>({ of: null, answer: null, problem: null });
  useEffect(() => {
    if (!wanted) return undefined;
    let isLast = true;
    const [service, request] = JSON.parse(wanted) as [ReportId, object];
    ask<ServiceResponse & { Rows: unknown[] }>(`Reports/${service}`, request).then(
      ({ Rows }) => { if (isLast) setState({ of: wanted, answer: { report: service, rows: Rows } as Answer, problem: null }); },
      (error: Error) => { if (isLast) setState({ of: wanted, answer: null, problem: error.message }); });
    return () => { isLast = false; };
  }, [wanted]);
  if (!wanted) return { answer: null, problem: null, isRunning: false };
  /* Until the new answer is there, the last one stays. */
  return state.of === wanted ? { ...state, isRunning: false } : { answer: state.answer, problem: null, isRunning: true };
}

function Reports() {
  const [asked, setAsked] = useState(() => asPage(opening.address));
  const [view, setView] = useState(opening.view);
  const [turn, setTurn] = useState(0);
  const { answer, problem, isRunning } = useReport(asked, turn);
  const { report, period, cancelled, layout } = asked;
  const days = daysOf(period, asked.days, today);
  const show = (next: Asked, open = view) => {
    setAsked(next);
    setView(open);
    history.replaceState(null, '', location.pathname + withView(writeAsked(next), open));
  };
  const change = (part: Partial<Asked>) => show({ ...asked, ...part });
  const shown = useMemo(() => (answer === null ? null : answer.report === 'Orders' ? showOrders(answer.rows, page, text, reader) : showProducts(answer.rows, text, reader)), [answer]);
  const { count } = SHAPES[report];
  const heading = days.from && days.to ? `${text(report)}, ${stringFormat(text('From'), formatDate(days.from, reader), formatDate(days.to, reader))}` : text(report);
  return (
    <>
      <header className="host-record-head lz-in-content">
        <h1>{text('Title')}</h1>
        <PageActions><Suspense>
          <ViewsMenu list="reports" data={page.Views} view={view} shown={{ address: writeAsked(asked), sort: [] }} tidy={address => writeAsked(asPage(address))} onView={(id, next) => show(next ? asPage(next.address) : asked, id)} />
        </Suspense></PageActions>
      </header>
      <section className="host-card host-fields lz-no-print" aria-label={text('Report')}>
        {reports.length > 1 ? (
          <Field label={text('Report')} group>
            <RadioGroup<ReportId> row value={report} onChange={next => change({ report: next, layout: SHAPES[next].first })} items={reports.map(value => ({ value, text: text(value), hint: text(`${value}Hint`) }))} />
          </Field>
        ) : null}
        <div className="host-query">
          <div className="host-narrow"><Field label={text('Period')}><Select value={period} items={PERIODS.map(value => ({ value, text: text(value) }))} onChange={value => change({ period: value as Period, days })} /></Field></div>
          {period === 'OwnDays' ? <Field label={text('Dates')} group><DateRangePicker value={asked.days} presets={[]} onChange={(next, wrong) => { if (!wrong || wrong === 'incomplete') change({ days: next }); }} /></Field> : null}
          <div className="host-query-end"><Checkbox label={text('Cancelled')} checked={cancelled} onChange={next => change({ cancelled: next })} /></div>
        </div>
      </section>
      <div className="host-card" aria-busy={isRunning}>
        <div className="host-card-head"><h2>{text(report)}{days.from && days.to ? <small> <bdi>{stringFormat(text('From'), formatDate(days.from, reader), formatDate(days.to, reader))}</bdi></small> : null}</h2></div>
        {isRunning ? <Spinner label={text('Running')} /> : null}
        {problem ? <Callout tone="danger" title={text('Failed')} announce actions={<Button size="sm" onClick={() => setTurn(turn + 1)}>{text('Again')}</Button>}>{problem}</Callout> : null}
        {!days.from || !days.to ? <p>{text('ChooseDates')}</p> : null}
        {shown && answer?.report === report && days.from ? (
          <PivotTable label={heading} records={shown.records} fields={shown.fields} value={layout} onChange={next => change({ layout: next })} count={{ field: count.field, title: text(count.title) }}
            format={(value, measure) => (measure === 'Total' || measure === 'Amount' ? formatMoney(value, CURRENCY, reader) : formatNumber(value, reader))} />
        ) : null}
      </div>
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('reports')!).render(inPage(<Reports />));
