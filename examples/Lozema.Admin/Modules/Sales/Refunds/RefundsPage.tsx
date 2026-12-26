/** @jsxImportSource react */
import { ListGrid, type ListLayout } from '@lozema/bridge/list-grid';
import { formatMoney } from '@lozema/core';
import { Badge, DatePicker, Field, SegmentedControl, showToast, Toasts, useAddress } from '@lozema/react';
import { gridPageInit, resolveUrl, stringFormat } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ExportMenu } from '../../Shared/ExportMenu.tsx';
import { layoutOf } from '../../Shared/keepLayout.ts';
import { drawn, inPage, momentText, pageData, reader, say, zone } from '../../Shared/page.tsx';
import { ListColumnFilters, ListLook, ListQuery, ListViews, withAsked } from '../../Shared/tools.tsx';
import { useViews } from '../../Shared/useViews.ts';
import { openingOf, type Shown } from '../../Shared/views.ts';
import { REFUND_TONES } from '../Orders/money.ts';
import { CURRENCY } from '../Orders/orders.ts';
import { readFilters, refundFields, toRequest, writeFilters, type Filters, type PageData, type RefundLine } from './refunds.ts';

const RefundPanel = lazy(() => import('./RefundPanel.tsx'));
/** In the address: the refund that is open. */
const RECORD = 'refund';
const page = pageData<PageData>();
const text = (key: string) => say(`Site.Refunds.${key}`);
const title = (field: string) => say(`Db.Sales.Refund.${field}`);
const fields = refundFields(title, page);
const statuses = Object.keys(page.RefundStatuses);
const filtersIn = (address: string) => withAsked(readFilters(address, statuses), fields);
let openRefund = (_id: number) => {};

/** All refunds, the newest first. A press on the number opens one. */
class RefundsGrid extends ListGrid<RefundLine, Filters, { filters: Filters; layout?: ListLayout }> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Sales.RefundsGrid');
  protected override getIdProperty() { return 'RefundId'; }
  protected override getService() { return 'Sales/Refund'; }
  protected override getInitialTitle(): string { return text('List'); }
  protected override toRequest(filters: Filters) { return toRequest(filters, zone); }
  protected override phoneLines(): [string, string?][] { return [['RefundId', 'Status'], ['CustomerName', 'Amount'], ['RequestedDate', 'OrderId']]; }
  protected override createColumns(): Column<RefundLine>[] {
    const time = (moment: string | undefined) => (moment ? drawn(<span className="lz-num lz-ltr">{momentText(moment)}</span>) : '');
    const columns: Column<RefundLine>[] = [
      { field: 'RefundId', name: title('RefundId'), width: 155, minWidth: 150, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open lz-num';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = this.isPhone ? stringFormat(text('Refund'), item.RefundId) : String(item.RefundId);
        open.addEventListener('click', () => openRefund(item.RefundId));
        return open;
      } },
      { field: 'OrderId', name: title('OrderId'), width: 115, minWidth: 110, format: ({ item }) => item ? drawn(<a className="lz-num" href={resolveUrl(`~/orders/${item.OrderId}`)}>{this.isPhone ? <>{title('OrderId')} </> : null}{item.OrderId}</a>) : '' },
      { field: 'CustomerName', name: title('CustomerName'), width: 190, minWidth: 130, format: ({ item }) => drawn(<bdi>{item?.CustomerName}</bdi>) },
      { field: 'Amount', name: title('Amount'), width: 140, minWidth: 125, format: ({ item }) => item ? drawn(<span className="lz-num">{formatMoney(item.Amount, CURRENCY, reader)}</span>) : '' },
      { field: 'Status', name: title('Status'), width: 180, minWidth: 175, format: ({ item }) => item ? drawn(<span className="host-line"><Badge tone={REFUND_TONES[item.Status]}>{page.RefundStatuses[item.Status] ?? item.Status}</Badge></span>) : '' },
      { field: 'RequestedDate', name: title('RequestedDate'), width: 150, minWidth: 140, format: ({ item }) => time(item?.RequestedDate) },
      { field: 'RequestedBy', name: title('RequestedBy'), width: 130, minWidth: 95, format: ({ item }) => drawn(<bdi>{item?.RequestedBy}</bdi>) },
      { field: 'DecidedBy', name: title('DecidedBy'), width: 130, minWidth: 95, format: ({ item }) => drawn(<bdi>{item?.DecidedBy}</bdi>) },
      { field: 'Reason', name: title('Reason'), width: 170, minWidth: 140, format: ({ item }) => drawn(<bdi>{item?.Reason}</bdi>) },
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: true })));
  }
}

const opening = await openingOf(location.search, page.Views, RECORD);
const initial = await filtersIn(opening.address);
const grid = new RefundsGrid({ element: '#list', filters: initial, layout: layoutOf('refunds', page.Views.Layout) });
grid.prepare(initial, opening.sort);
gridPageInit(grid);

function RefundFilters() {
  const [filters, setFilters] = useState(initial);
  const { view, sort, setSort, keep } = useViews(grid, opening, RECORD);
  const [asked, setOpen] = useAddress(RECORD);
  const open = asked && /^[1-9]\d{0,8}$/.test(asked) ? Number(asked) : null;
  useEffect(() => { openRefund = id => setOpen(String(id)); });
  const change = (part: Partial<Filters>) => {
    const next = { ...filters, ...part };
    setFilters(next);
    keep(writeFilters(next));
    grid.filterBy(next);
  };
  const openView = async (id: number | null, shown?: Shown) => {
    const next = shown ? await filtersIn(shown.address) : filters;
    keep(writeFilters(next), id);
    if (!shown) return;
    setFilters(next);
    setSort(shown.sort);
    grid.prepare(next, shown.sort);
    grid.filterBy(next);
  };
  return (
    <>
      <div className="host-tabs-and-tools">
        <div className="host-tabs">
          <SegmentedControl label={title('Status')} value={filters.status ?? 'all'} onChange={status => change({ status: status === 'all' ? null : status })}
            items={[{ value: 'all', text: text('All') }, ...Object.entries(page.RefundStatuses).map(([value, name]) => ({ value, text: name }))]} />
        </div>
        <ListViews list="refunds" grid={grid} data={page.Views} fields={fields} view={view} shown={{ address: writeFilters(filters), sort }} tidy={address => writeFilters(readFilters(address, statuses))} onView={(id, shown) => void openView(id, shown)} />
        <ListLook grid={grid} title="RefundId" />
        <ExportMenu service="Sales/Refund/Export" request={() => grid.exportRequest()} grid={grid} />
      </div>
      <div className="host-query">
        <ListQuery fields={fields} value={filters.q} hint={text('SearchHint')} onChange={change} />
        <Field label={text('From')}><DatePicker value={filters.from} max={filters.to ?? undefined} onChange={(from, problem) => { if (!problem) change({ from }); }} /></Field>
        <Field label={text('To')}><DatePicker value={filters.to} min={filters.from ?? undefined} onChange={(to, problem) => { if (!problem) change({ to }); }} /></Field>
      </div>
      {open === null ? null : <Suspense><RefundPanel key={open} id={open} page={page} onClose={() => setOpen(null)} onChange={() => { showToast(say('Site.Orders.Saved')); grid.refresh(); }} /></Suspense>}
      <ListColumnFilters grid={grid} fields={fields} asked={filters.asked} onChange={change} />
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<RefundFilters />));
