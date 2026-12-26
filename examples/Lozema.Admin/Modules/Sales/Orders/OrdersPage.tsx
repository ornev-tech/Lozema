/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { SegmentedControl, Skeleton, Toasts, useAddress } from '@lozema/react';
import { gridPageInit, serviceCall, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useEffectEvent, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { createPortal } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ExportMenu } from '../../Shared/ExportMenu.tsx';
import { layoutOf } from '../../Shared/keepLayout.ts';
import { inPage, pageData, reader, say, zone } from '../../Shared/page.tsx';
import { ListColumnFilters, ListGroups, ListLook, ListQuery, ListViews, Waiting, withAsked } from '../../Shared/tools.tsx';
import { useViews } from '../../Shared/useViews.ts';
import { openingOf, type Shown } from '../../Shared/views.ts';
import { conditionFields, GROUPS, hasMore, orderFields, readFilters, tidied, USUAL_FILTERS, writeFilters, type Filters, type PageData } from './orders.ts';
import { OrdersGrid } from './OrdersGrid.tsx';

interface Counts extends ServiceResponse { Counts: { Status: string; Orders: number }[]; All: number }
const OrderFilterSet = lazy(() => import('./OrderFilterSet.tsx'));
const OrderBeside = lazy(() => import('./OrderBeside.tsx'));
/** In the address: the order that stands beside the list. */
const RECORD = 'order';
const page = pageData<PageData>();
const { Statuses: statuses } = page;
const title = (field: string) => say(`Db.Sales.Order.${field}`);
const fields = orderFields(title, page);
const conditions = conditionFields(title, page);
/** What this person may see of an order. A shared view can hold more. */
const known = { columns: fields.map(field => field.id), fields: conditions };
const groupColumns = GROUPS.map(id => ({ id, title: title(id) }));
const filtersIn = async (address: string): Promise<Filters> => {
  const filters = await withAsked(readFilters(address, Object.keys(statuses)), fields);
  return hasMore(address) ? { ...filters, ...(await import('./orderConditions.ts')).readMore(address, conditions, zone) } : filters;
};
const isUsual = (shown: readonly string[]) => shown.join() === USUAL_FILTERS.join();
const opening = await openingOf(location.search, page.Views!, RECORD, known);
const initial = await filtersIn(opening.address);
/* The list tells what it shows, and which order was pressed. React listens as soon as it is there. */
let rows: readonly number[] = [];
let tellRows = () => {};
let openOrder = (_id: number) => {};
const hearRows = (tell: () => void) => { tellRows = tell; return () => { tellRows = () => {}; }; };
const place = document.getElementById('order')!;
/** Below this width there is room for one of them at a time. The same number stands in host.css. */
const bothFit = matchMedia('(min-width: 1200px)');
const hearWidth = (tell: () => void) => { bothFit.addEventListener('change', tell); return () => bothFit.removeEventListener('change', tell); };
const grid = new OrdersGrid({ element: '#orders', page, filters: initial, layout: layoutOf('orders', page.Views!.Layout), onOpen: id => openOrder(id), onRows: ids => { rows = ids; tellRows(); } });
/* On a phone each order is a card, and the line of a group would be as high as one. */
const isWide = !grid.isPhone;
grid.prepare(initial, opening.sort);
if (isWide && initial.groups.length) grid.showGroups(initial.groups);
gridPageInit(grid);

function OrderFilters() {
  const [filters, setFilters] = useState(initial);
  const [counts, setCounts] = useState<Counts | null>(null);
  const { view, sort, setSort, keep } = useViews(grid, opening, RECORD);
  const [asked, setOpen] = useAddress(RECORD);
  const open = asked && /^[1-9]\d{0,8}$/.test(asked) ? Number(asked) : null;
  const ids = useSyncExternalStore(hearRows, () => rows);
  const hasRoom = useSyncExternalStore(hearWidth, () => bothFit.matches);
  const wasOpen = useRef(open);
  /* The filters above the list belong to the open view when it has any, and otherwise to the person. */
  const [above, setAbove] = useState({ shown: opening.filters ?? grid.wantedFilters ?? USUAL_FILTERS, isOfView: opening.filters !== undefined });
  const showFilters = (shown: readonly string[]) => {
    setAbove({ ...above, shown });
    if (!above.isOfView) grid.keepFilters(isUsual(shown) ? null : shown);
  };
  useEffect(() => { openOrder = id => setOpen(String(id)); });
  useLayoutEffect(() => {
    place.hidden = open === null;
    const closed = open === null ? wasOpen.current : null;
    /* The cells are drawn by React too, which cannot happen in the middle of this drawing. */
    queueMicrotask(() => {
      grid.showOpen(open, open !== null && hasRoom && isWide);
      if (closed !== null) grid.focusOn(closed);
    });
    wasOpen.current = open;
  }, [open, hasRoom]);
  /* Without the counts the tabs still work. */
  const readCounts = () => { serviceCall<Counts>({ service: 'Sales/Order/CountByStatus', request: {} }).then(setCounts, () => {}); };
  useEffect(readCounts, []);
  const change = (part: Partial<Filters>) => {
    const next = { ...filters, ...part };
    setFilters(next);
    keep(writeFilters(next));
    if (part.groups) grid.showGroups(part.groups);
    else grid.filterBy(next);
  };
  /* Back can lead to an address with other filters. */
  const goBack = useEffectEvent(async () => {
    const next = await filtersIn(location.search);
    if (writeFilters(next) === writeFilters(filters)) return;
    setFilters(next);
    grid.prepare(next, sort);
    if (isWide) grid.showGroups(next.groups); else grid.filterBy(next);
  });
  useEffect(() => {
    const listen = () => { void goBack(); };
    addEventListener('popstate', listen);
    return () => removeEventListener('popstate', listen);
  }, []);
  const openView = async (id: number | null, shown?: Shown) => {
    const next = shown ? await filtersIn(shown.address) : filters;
    keep(writeFilters(next), id);
    /* The view was just saved from what the list shows. */
    if (!shown) {
      setAbove({ ...above, isOfView: !isUsual(above.shown) });
      return;
    }
    setAbove({ shown: shown.filters ?? grid.wantedFilters ?? USUAL_FILTERS, isOfView: shown.filters !== undefined });
    setFilters(next);
    setSort(shown.sort);
    grid.prepare(next, shown.sort);
    if (isWide && next.groups.join() !== filters.groups.join()) grid.showGroups(next.groups);
    else grid.filterBy(next);
  };
  const views = <ListViews list="orders" grid={grid} data={page.Views!} fields={fields} view={view} shown={{ address: writeFilters(filters), sort, filters: isUsual(above.shown) ? undefined : above.shown }} known={known} tidy={address => tidied(address, Object.keys(statuses))} onView={(id, shown) => void openView(id, shown)} />;
  const at = open === null ? -1 : ids.indexOf(open);
  const goTo = (id: number | undefined) => (id === undefined || at < 0 ? undefined : () => setOpen(String(id)));
  const count = (number: number | undefined) => (number === undefined ? undefined : formatNumber(number, reader));
  return (
    <>
      <div className="host-tabs-and-tools">
        <div className="host-tabs">
          <SegmentedControl label={say('Db.Sales.Order.Status')} value={filters.status ?? 'all'} onChange={status => change({ status: status === 'all' ? null : status })}
            items={[{ value: 'all', text: say('Site.Orders.All'), count: count(counts?.All) },
              ...Object.entries(statuses).map(([value, text]) => ({ value, text, count: count(counts?.Counts.find(c => c.Status === value)?.Orders) }))]} />
        </div>
        {isWide ? views : null}
        {isWide ? <ListGroups columns={groupColumns} value={filters.groups} onChange={groups => change({ groups })} /> : null}
      </div>
      <Suspense fallback={<Waiting />}>
        <OrderFilterSet page={page} value={filters} onChange={change} shown={above.shown} onShown={showFilters} search={filters.q} query={<ListQuery fields={fields} value={filters.q} hint={say('Site.Orders.SearchHint')} onChange={change} />}
          tools={<>{isWide ? null : views}<ListLook grid={grid} title="OrderId" isHidden={open !== null && hasRoom} /><ExportMenu service="Sales/Order/Export" request={() => grid.exportRequest()} grid={grid} /></>} />
      </Suspense>
      {open === null ? null : createPortal(
        <Suspense fallback={<Skeleton shape="record" />}>
          <OrderBeside key={open} id={open} onClose={() => setOpen(null)} onPrevious={goTo(ids[at - 1])} onNext={goTo(ids[at + 1])}
            onChange={order => { if (grid.changeOrder(order)) readCounts(); }} />
        </Suspense>, place)}
      <ListColumnFilters grid={grid} fields={fields} asked={filters.asked} onChange={change} />
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<OrderFilters />));
