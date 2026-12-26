/** @jsxImportSource react */
import { loadWhileScrolling } from '@lozema/bridge/rows';
import { formatNumber } from '@lozema/core';
import { Badge, DatePicker, Field, Select, Toasts } from '@lozema/react';
import { gridPageInit, resolveUrl } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ExportMenu } from '../Shared/ExportMenu.tsx';
import { ListGrid, type ListLayout } from '@lozema/bridge/list-grid';
import { layoutOf } from '../Shared/keepLayout.ts';
import { drawn, inPage, momentText, pageData, reader, say, zone } from '../Shared/page.tsx';
import { ListLook, ListQuery, ListViews, withAsked } from '../Shared/tools.tsx';
import { useViews } from '../Shared/useViews.ts';
import { openingOf, type Shown } from '../Shared/views.ts';
import { movementFields, readFilters, TONES, toRequest, writeFilters, type Filters, type Movement, type PageData } from './movements.ts';

const page = pageData<PageData>();
const text = (key: string) => say(`Site.Inventory.${key}`);
const title = (field: string) => say(`Db.Inventory.StockMovement.${field}`);
const fields = movementFields(title, page);
const filtersIn = (address: string) => withAsked(readFilters(address, page), fields);
const number = (value: number) => <span className="lz-num">{formatNumber(value, reader)}</span>;
/** The sign stands before the number in both directions, and nothing stands where nothing changed. */
const change = (value: number) => <span className="lz-num lz-ltr">{value === 0 ? '—' : `${value > 0 ? '+' : '\u2212'}${formatNumber(Math.abs(value), reader)}`}</span>;

/** The ledger, newest first. Nothing in it can be changed. It is read back in time, so the older lines follow while the reader scrolls. */
class MovementsGrid extends ListGrid<Movement, Filters, { filters: Filters; layout?: ListLayout }> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Inventory.MovementsGrid');
  protected override getIdProperty() { return 'MovementId'; }
  protected override getService() { return 'Inventory/StockMovement'; }
  protected override getInitialTitle(): string { return text('Movements'); }
  protected override usePager() { return false; }
  protected override afterInit() {
    super.afterInit();
    loadWhileScrolling(this);
  }
  protected override toRequest(filters: Filters) { return toRequest(filters, zone); }
  protected override phoneLines(): [string, string?][] { return [['ProductName', 'Kind'], ['Time', 'OnHandChange'], ['WarehouseId', 'ReservedChange'], ['ProductCode', 'QuarantineChange']]; }
  protected override createColumns(): Column<Movement>[] {
    const columns: Column<Movement>[] = [
      { field: 'Time', name: title('Time'), width: 150, minWidth: 140, format: ({ item }) => item ? drawn(<span className="lz-num lz-ltr">{momentText(item.Time)}</span>) : '' },
      { field: 'Kind', name: title('Kind'), width: 180, minWidth: 165, format: ({ item }) => item ? drawn(<span className="host-line"><Badge tone={TONES[item.Kind]}>{page.Kinds[item.Kind] ?? item.Kind}</Badge></span>) : '' },
      { field: 'ProductCode', name: title('ProductCode'), width: 110, minWidth: 105, format: ({ item }) => drawn(<span className="lz-num" dir="ltr">{item?.ProductCode}</span>) },
      { field: 'ProductName', name: title('ProductName'), width: 200, minWidth: 130, format: ({ item }) => drawn(<bdi>{item?.ProductName}</bdi>) },
      { field: 'WarehouseId', name: title('WarehouseId'), width: 140, minWidth: 110, format: ({ item }) => item ? drawn(<bdi>{page.Warehouses[item.WarehouseId] ?? item.WarehouseId}</bdi>) : '' },
      { field: 'OnHandChange', name: title('OnHandChange'), width: 110, minWidth: 90, format: ({ item }) => item ? drawn(this.isPhone ? <>{text('OnHand')} {change(item.OnHandChange)}</> : change(item.OnHandChange)) : '' },
      { field: 'ReservedChange', name: title('ReservedChange'), width: 115, minWidth: 95, format: ({ item }) => item ? drawn(this.isPhone ? <>{text('Reserved')} {change(item.ReservedChange)}</> : change(item.ReservedChange)) : '' },
      { field: 'QuarantineChange', name: title('QuarantineChange'), width: 110, minWidth: 90, format: ({ item }) => item ? drawn(this.isPhone ? item.QuarantineChange ? <>{text('Quarantined')} {change(item.QuarantineChange)}</> : null : change(item.QuarantineChange)) : '' },
      { field: 'OrderId', name: title('OrderId'), width: 95, minWidth: 70, format: ({ item }) => item?.OrderId ? drawn(<a className="lz-num" href={resolveUrl(`~/orders/${item.OrderId}`)}>{item.OrderId}</a>) : '' },
      { field: 'Reason', name: title('Reason'), width: 150, minWidth: 90, format: ({ item }) => drawn(<bdi>{item?.Reason}</bdi>) },
      { field: 'Username', name: title('Username'), width: 110, minWidth: 80, format: ({ item }) => drawn(<bdi>{item?.Username}</bdi>) },
      { field: 'OnHandAfter', name: title('OnHandAfter'), width: 115, minWidth: 95, format: ({ item }) => item ? drawn(number(item.OnHandAfter)) : '' },
      { field: 'ReservedAfter', name: title('ReservedAfter'), width: 115, minWidth: 95, format: ({ item }) => item ? drawn(number(item.ReservedAfter)) : '' },
      { field: 'QuarantineAfter', name: title('QuarantineAfter'), width: 110, minWidth: 95, format: ({ item }) => item ? drawn(number(item.QuarantineAfter)) : '' },
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: true })));
  }
}

const opening = await openingOf(location.search, page.Views);
const initial = await filtersIn(opening.address);
const grid = new MovementsGrid({ element: '#list', filters: initial, layout: layoutOf('movements', page.Views.Layout) });
grid.prepare(initial, opening.sort);
gridPageInit(grid);

function MovementFilters() {
  const [filters, setFilters] = useState(initial);
  const { view, sort, setSort, keep } = useViews(grid, opening);
  const items = (names: Record<string, string>) => Object.entries(names).map(([value, name]) => ({ value, text: name }));
  const ask = (part: Partial<Filters>) => {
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
        <ListViews list="movements" grid={grid} data={page.Views} fields={fields} view={view} shown={{ address: writeFilters(filters), sort }} tidy={address => writeFilters(readFilters(address, page))} onView={(id, shown) => void openView(id, shown)} />
        <ListLook grid={grid} title="ProductName" />
        <ExportMenu service="Inventory/StockMovement/Export" request={() => grid.exportRequest()} grid={grid} />
      </div>
      <div className="host-query">
        <ListQuery fields={fields} value={filters.q} hint={text('SearchHint')} onChange={ask} />
        <Field label={title('Kind')}><Select items={items(page.Kinds)} value={filters.kind} placeholder={text('AllKinds')} onChange={kind => ask({ kind })} /></Field>
        <Field label={title('WarehouseId')}><Select items={items(page.Warehouses)} value={filters.warehouse} placeholder={text('AllWarehouses')} onChange={warehouse => ask({ warehouse })} /></Field>
        <Field label={text('From')}><DatePicker value={filters.from} max={filters.to ?? undefined} onChange={(from, problem) => { if (!problem) ask({ from }); }} /></Field>
        <Field label={text('To')}><DatePicker value={filters.to} min={filters.from ?? undefined} onChange={(to, problem) => { if (!problem) ask({ to }); }} /></Field>
      </div>
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<MovementFilters />));
