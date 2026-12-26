/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Badge, Button, EmptyState, FilterBar, Toasts } from '@lozema/react';
import { gridPageInit, stringFormat } from '@serenity-is/corelib';
import type { Column } from '@serenity-is/sleekgrid';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ListGrid } from '@lozema/bridge/list-grid';
import { holdRows, type Held } from '@lozema/bridge/list-local';
import { readInOrder, tellProblem } from '@lozema/bridge/list-parts';
import { PageActions } from '../Shared/PageActions.tsx';
import { drawn, inPage, reader } from '../Shared/page.tsx';
import { name, nameOf, page, text, type Warehouse } from './warehouses.ts';

const WarehousePanel = lazy(async () => ({ default: (await import('./WarehousePanel.tsx')).WarehousePanel }));

interface Counts { shown: number; all: number }

const heard: { open?: (one: Warehouse) => void; shown?: (counts: Counts) => void } = {};
const NAME = reader.language === 'en' ? 'EnglishName' : 'ArabicName';

/** A company has some dozen warehouses at most, so all of them are in the page: searching and sorting ask no server. */
class WarehousesGrid extends ListGrid<Warehouse, null, { filters: null }> {
  /* Set while the constructor of the framework runs, so a field with a value would empty it again. */
  declare held: Held<Warehouse>;
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Inventory.WarehousesGrid');
  protected override getIdProperty() { return 'WarehouseId'; }
  protected override getService() { return 'Inventory/Warehouse'; }
  protected override getInitialTitle(): string { return text('Warehouses'); }
  protected override toRequest() { return {}; }
  protected override usePager() { return false; }
  protected override getDefaultSortBy() { return [NAME]; }
  protected override afterInit() {
    super.afterInit();
    /* Without an English name the Arabic one is shown, and stands where that one belongs. */
    this.held = holdRows<Warehouse>(this, { text: one => `${one.Code} ${one.ArabicName} ${one.EnglishName ?? ''}`, sortValue: { [NAME]: nameOf }, onShown: counts => heard.shown?.(counts) });
  }
  protected override phoneLines(): [string, string?][] { return [[NAME, 'IsActive'], ['Code', 'OnHand']]; }
  protected override createColumns(): Column<Warehouse>[] {
    const quantity = (field: 'OnHand' | 'Reserved'): Column<Warehouse> => ({ field, name: name(field), width: 140, format: ({ item }) => item ? drawn(<span className="lz-num">{formatNumber(item[field], reader)}</span>) : '' });
    const columns: Column<Warehouse>[] = [
      { field: NAME, name: text('Warehouse'), width: 280, format: ({ item }) => {
        if (!item) return '';
        if (!page.MayEdit) return drawn(<bdi>{nameOf(item)}</bdi>);
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = nameOf(item);
        open.addEventListener('click', () => heard.open?.(item));
        return open;
      } },
      { field: 'Code', name: name('Code'), width: 130, format: ({ item }) => drawn(<span className="lz-num" dir="ltr">{item?.Code}</span>) },
      { field: 'IsActive', name: name('IsActive'), width: 200, format: ({ item }) => item ? drawn(<span className="host-line">{item.IsActive === 1 ? <Badge tone="success">{text('InUse')}</Badge> : <Badge tone="neutral">{text('Closed')}</Badge>}{item.IsDefault ? <Badge tone="info">{name('IsDefault')}</Badge> : null}</span>) : '' },
      quantity('OnHand'),
      quantity('Reserved'),
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: true })));
  }
}
const grid = new WarehousesGrid({ element: '#list', filters: null });
gridPageInit(grid);

function WarehousesTop() {
  const [opened, setOpened] = useState<Warehouse | 'new' | null>(null);
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);
  useEffect(() => {
    tellProblem(grid);
    readInOrder(grid);
    heard.open = setOpened;
    heard.shown = setCounts;
    /* The rows can be there before this is. React cannot draw their cells in the middle of this drawing. */
    queueMicrotask(() => { if (grid.held.rows.length) grid.held.show(); });
  }, []);
  const find = (next: string) => { setSearch(next); grid.held.show(next); };
  return (
    <>
      <FilterBar search={search} placeholder={text('WarehouseHint')} count={0} onSearch={find} onClear={() => find('')}
        result={search && counts ? stringFormat(text('WarehousesShown'), formatNumber(counts.shown, reader), formatNumber(counts.all, reader)) : undefined}
        tools={page.MayEdit ? <PageActions><Button variant="main" icon="plus" onClick={() => setOpened('new')}>{text('Add')}</Button></PageActions> : undefined} />
      {counts?.shown === 0 ? <EmptyState kind={search ? 'noResults' : 'noData'} /> : null}
      {opened === null ? null : <Suspense><WarehousePanel key={opened === 'new' ? 0 : opened.WarehouseId} one={opened === 'new' ? null : opened} onSaved={() => grid.refresh()} onClose={() => setOpened(null)} /></Suspense>}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<WarehousesTop />));
