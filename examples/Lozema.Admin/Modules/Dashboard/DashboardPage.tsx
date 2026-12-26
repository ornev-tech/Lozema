/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { Badge, Button, Callout, SegmentedControl, Skeleton } from '@lozema/react';
import { KpiTile, Meter, RankedList } from '@lozema/react/charts';
import { stringFormat, type ListResponse, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Entry } from '../Audit/entries.ts';
import { TONES, type Order } from '../Sales/Orders/orders.ts';
import { CURRENCY, nameIn, STOCK_LOOK, type Product } from '../Sales/Products/products.ts';
import { PageActions } from '../Shared/PageActions.tsx';
import { ask, inPage, momentText, pageData, reader, say, zone } from '../Shared/page.tsx';
import { standardOf, type PartKey } from './board.ts';
import { growth, ordersOf, PERIODS, readPeriod, type CategorySales, type PageData, type Period, type ProgressResponse, type SalesResponse } from './dashboard.ts';

/* The first answers come at different times and have different heights. Shown one by one they would push each other down while somebody reads,
   so the parts appear together, once nothing that `begins` is left to arrive. */
const first = { left: 0, arrived: () => {} };
const begins = () => { first.left++; };
const ends = () => { if (--first.left === 0) first.arrived(); };
const withFirst = <T,>(file: Promise<T>) => { begins(); void file.then(ends, ends); return file; };

/* Not waited for: its place is kept. */
const SalesChart = lazy(() => import('./SalesChart.tsx'));
const BoardEditor = lazy(() => import('./BoardEditor.tsx'));
const StatusRing = lazy(() => withFirst(import('./StatusRing.tsx')));
const OrderSteps = lazy(() => withFirst(import('./OrderSteps.tsx')));
const EnoughStock = lazy(() => withFirst(import('./EnoughStock.tsx')));
const LatestChanges = lazy(() => withFirst(import('./LatestChanges.tsx')));
const page = pageData<PageData>();
const text = (key: string) => say(`Site.Dashboard.${key}`);
const money = (amount: number) => formatMoney(amount, CURRENCY, reader);
const count = (value: number) => formatNumber(value, reader);
const FIGURE_TEXT = { sales: 'Sales', orders: 'Orders', average: 'Average' } as const;
const SHOWN = 5;
const LAST_PERIOD = 'lozema-dashboard-period';
const PERIOD_TEXT: Record<Period, string> = { 7: text('Week'), 30: stringFormat(text('Days'), 30), 90: stringFormat(text('Days'), 90), 365: text('Year') };

interface Part<Answer> { answer: Answer | null; problem: string | null; retry: () => void }
/** One part of the page. It loads and fails alone. Without a service it asks for nothing. While it loads again, the last answer stays. */
function usePart<Answer extends ServiceResponse>(service: string | null, request: object): Part<Answer> {
  const [state, setState] = useState<{ answer: Answer | null; problem: string | null }>({ answer: null, problem: null });
  const turn = useRef(0);
  const sent = JSON.stringify(request);
  const load = useCallback(async () => {
    if (service === null) return;
    const own = ++turn.current;
    const next = await ask<Answer>(service, JSON.parse(sent) as object).then(answer => ({ answer, problem: null }), (error: Error) => ({ answer: null, problem: error.message }));
    /* An answer to an earlier question does not replace a later one. */
    if (own === turn.current) setState(next);
  }, [service, sent]);
  useEffect(() => { void load(); }, [load]);
  const hasFirst = service === null || state.answer !== null || state.problem !== null;
  /* Ends with the answer, and also when the part leaves the page before that. */
  useLayoutEffect(() => { if (hasFirst) return; begins(); return ends; }, [hasFirst]);
  return { ...state, retry: () => void load() };
}

function Shown<Answer>({ part, children }: { part: Part<Answer>; children: (answer: Answer) => ReactNode }) {
  if (part.problem) return <Callout tone="danger" title={text('Failed')} announce actions={<Button size="sm" onClick={part.retry}>{text('Again')}</Button>}>{part.problem}</Callout>;
  return part.answer ? children(part.answer) : <Skeleton />;
}

function Card({ title, note, link, children }: { title: string; note?: string; link?: { href: string; text: string }; children: ReactNode }) {
  return (
    <section className="host-card" aria-label={title}>
      <div className="host-card-head"><h2>{title}{note ? <small> {note}</small> : null}</h2>{link ? <a href={link.href}>{link.text}</a> : null}</div>
      {children}
    </section>
  );
}

type Sales = Part<SalesResponse>;
interface PartProps { period: Period; choose: (next: Period) => void; sales: Sales }

const FIGURES = {
  sales: { value: 'Total', show: money }, orders: { value: 'Orders', show: count }, average: { value: 'Average', show: money },
} as const;
function Figure({ of, sales }: { of: keyof typeof FIGURES; sales: Sales }) {
  const { value, show } = FIGURES[of];
  return (
    <Shown part={sales}>{({ Current, Previous, Points }) => {
      const change = growth(Current[value], Previous[value]);
      return (
        <KpiTile label={text(FIGURE_TEXT[of])} value={show(Current[value])} change={change ?? undefined} note={stringFormat(text('Before'), show(Previous[value]))}
          trend={of === 'average' ? undefined : Points.map(point => (of === 'sales' ? point.Total : point.Orders))} href={ordersOf(Points)} action={text('AllOrders')} />
      );
    }}</Shown>
  );
}

function OverTime({ period, choose, sales }: PartProps) {
  return (
    <Card title={text('SalesOverTime')}>
      <Shown part={sales}>{answer => (answer.Current.Orders > 0 ? <Suspense fallback={<div className="host-chart-place"><Skeleton /></div>}><SalesChart sales={answer} period={period} /></Suspense> : (
        <>
          <p>{text('NoSales')}</p>
          {period === '365' ? null : <p><Button size="sm" onClick={() => choose('365')}>{text('Longer')}</Button></p>}
        </>
      ))}</Shown>
    </Card>
  );
}

function LatestOrders() {
  const latest = usePart<ListResponse<Order>>('Sales/Order/List', { Take: SHOWN, Sort: ['OrderDate DESC'] });
  return (
    <Card title={text('LatestOrders')} link={{ href: 'orders', text: text('AllOrders') }}>
      <Shown part={latest}>{({ Entities = [] }) => Entities.length === 0 ? <p>{text('NoOrders')}</p> : (
        <ul className="host-rows">{Entities.map(order => (
          <li key={order.OrderId}>
            <span><a href={`orders/${order.OrderId}`}><bdi className="lz-num">{order.OrderId}</bdi> · <bdi>{order.CustomerName}</bdi></a><small><span className="lz-num lz-ltr">{momentText(order.OrderDate)}</span></small></span>
            <Badge tone={TONES[order.Status]}>{page.OrderStatuses[order.Status] ?? order.Status}</Badge>
            <span className="lz-num">{money(order.Total)}</span>
          </li>
        ))}</ul>
      )}</Shown>
    </Card>
  );
}

function ByStatus() {
  const part = usePart<ServiceResponse & { Counts: { Status: string; Orders: number }[] }>('Sales/Order/CountByStatus', {});
  return (
    <Card title={text('ByStatus')} link={{ href: 'orders', text: text('AllOrders') }}>
      <Shown part={part}>{({ Counts }) => <Suspense fallback={<Skeleton />}><StatusRing counts={Counts} names={page.OrderStatuses} /></Suspense>}</Shown>
    </Card>
  );
}

function Progress({ days }: { days: number }) {
  const part = usePart<ProgressResponse>('Dashboard/Progress', { Days: days, TimeZone: zone });
  return (
    <Card title={text('Progress')} link={{ href: 'orders', text: text('AllOrders') }}>
      <Shown part={part}>{progress => progress.Placed === 0 ? <p>{text('NoSales')}</p> : <Suspense fallback={<Skeleton />}><OrderSteps progress={progress} names={page.OrderStatuses} /></Suspense>}</Shown>
    </Card>
  );
}

function Enough() {
  const part = usePart<ServiceResponse & { Active: number; Products: number }>('Dashboard/Restock', {});
  return (
    <Card title={text('Enough')} link={{ href: 'products', text: text('AllProducts') }}>
      <Shown part={part}>{({ Active, Products }) => Active === 0 ? <p>{text('NoProducts')}</p> : <Suspense fallback={<Skeleton />}><EnoughStock enough={Active - Products} active={Active} /></Suspense>}</Shown>
    </Card>
  );
}

function Activity() {
  const part = usePart<ListResponse<Entry>>('Audit/AuditEntry/List', { Take: SHOWN, Sort: ['Time DESC'] });
  return (
    <Card title={text('Activity')} link={{ href: 'audit', text: text('AllActivity') }}>
      <Shown part={part}>{({ Entities = [] }) => <Suspense fallback={<Skeleton />}><LatestChanges entries={Entities} names={page} /></Suspense>}</Shown>
    </Card>
  );
}

function TopCategories({ days }: { days: number }) {
  const part = usePart<ServiceResponse & { Categories: CategorySales[] }>('Dashboard/TopCategories', { Days: days, TimeZone: zone });
  return (
    <Card title={text('TopCategories')} note={text('BeforeTax')}>
      <Shown part={part}>{({ Categories }) => Categories.length === 0 ? <p>{text('NoSales')}</p> : (
        <RankedList label={text('TopCategories')} items={Categories.map(one => ({ id: String(one.CategoryId), label: nameIn(reader.language, one), value: one.Total }))} format={money} />
      )}</Shown>
    </Card>
  );
}

function Restock() {
  const part = usePart<ListResponse<Product>>('Sales/Product/List', { Take: SHOWN, Sort: ['Available'], EqualityFilter: { Status: 'active' }, Criteria: [['StockState'], 'in', [['low', 'out']]] });
  return (
    <Card title={text('Restock')} note={text('OfLimit')} link={{ href: 'products', text: text('AllProducts') }}>
      <Shown part={part}>{({ Entities = [], TotalCount = 0 }) => TotalCount === 0 ? <p>{text('EnoughStock')}</p> : (
        <>
          <p className="host-figure"><strong className="lz-num">{count(TotalCount)}</strong></p>
          <ul className="host-rows">{Entities.map(product => (
            <li key={product.ProductId}>
              {/* Without a limit there is nothing to measure against. */}
              <span>{product.LowStockLimit ? <Meter label={nameIn(reader.language, product)} value={product.Available} max={product.LowStockLimit} /> : <bdi>{nameIn(reader.language, product)}</bdi>}<small><span className="lz-num lz-ltr">{product.Code}</span></small></span>
              <Badge {...STOCK_LOOK[product.StockState]}>{page.StockStates[product.StockState]}</Badge>
            </li>
          ))}</ul>
        </>
      )}</Shown>
    </Card>
  );
}

const PART_NAME: Record<PartKey, string> = {
  sales: text('Sales'), orders: text('Orders'), average: text('Average'), chart: text('SalesOverTime'), latest: text('LatestOrders'),
  status: text('ByStatus'), progress: text('Progress'), categories: text('TopCategories'), restock: text('Restock'), enough: text('Enough'), activity: text('Activity'),
};
/** The parts that the chosen period changes, and that the sales service answers for. */
const FROM_SALES: readonly PartKey[] = ['sales', 'orders', 'average', 'chart'];

function OnePart({ of, ...props }: PartProps & { of: PartKey }) {
  switch (of) {
    case 'sales': case 'orders': case 'average': return <Figure of={of} sales={props.sales} />;
    case 'chart': return <OverTime {...props} />;
    case 'latest': return <LatestOrders />;
    case 'status': return <ByStatus />;
    case 'progress': return <Progress days={Number(props.period)} />;
    case 'categories': return <TopCategories days={Number(props.period)} />;
    case 'restock': return <Restock />;
    case 'enough': return <Enough />;
    case 'activity': return <Activity />;
  }
}

function Dashboard() {
  const [period, setPeriod] = useState(() => readPeriod(location.search, localStorage.getItem(LAST_PERIOD)));
  const [board, setBoard] = useState(page.Board ?? standardOf(page.Allowed));
  const [isArranging, setArranging] = useState(false);
  const arrange = useRef<HTMLButtonElement>(null);
  const [hasArrived, setArrived] = useState(board.length === 0);
  useLayoutEffect(() => { first.arrived = () => setArrived(true); }, []);
  const choose = (next: Period) => { setPeriod(next); localStorage.setItem(LAST_PERIOD, next); history.replaceState(null, '', `${location.pathname}?days=${next}`); };
  const hasSales = isArranging ? page.Allowed.includes('sales') : board.some(part => FROM_SALES.includes(part.Key));
  const sales = usePart<SalesResponse>(hasSales ? 'Dashboard/Sales' : null, { Days: Number(period), TimeZone: zone });
  const show = (key: PartKey) => <OnePart of={key} period={period} choose={choose} sales={sales} />;
  const close = () => { setArranging(false); setTimeout(() => arrange.current?.focus()); };
  return (
    <>
      <header className="host-record-head lz-in-content">
        <h1>{text('Title')}</h1>
        <PageActions><div className="host-filter-ends">
          {hasSales || board.some(part => part.Key === 'categories' || part.Key === 'progress') ? <SegmentedControl<Period> label={text('Period')} value={period} onChange={choose} items={PERIODS.map(value => ({ value, text: PERIOD_TEXT[value] }))} /> : null}
          {isArranging ? null : <Button ref={arrange} icon="columns" onClick={() => setArranging(true)}>{text('Arrange')}</Button>}
        </div></PageActions>
      </header>
      {hasArrived || isArranging ? null : <div className="host-arriving"><Skeleton shape="card" count={3} /></div>}
      {isArranging ? (
        <Suspense fallback={<Skeleton />}><BoardEditor board={board} onChange={setBoard} allowed={page.Allowed} nameOf={key => PART_NAME[key]} show={show} onClose={close} /></Suspense>
      ) : board.length ? (
        <div className="host-board" hidden={!hasArrived}>{board.map(({ Key, Size }) => <div key={Key} data-part={Key} data-size={Size}>{show(Key)}</div>)}</div>
      ) : <p>{text('EmptyBoard')}</p>}
      {hasSales && hasArrived ? <p className="host-field">{text('NotCounted')}</p> : null}
    </>
  );
}

createRoot(document.getElementById('dashboard')!).render(inPage(<Dashboard />));
