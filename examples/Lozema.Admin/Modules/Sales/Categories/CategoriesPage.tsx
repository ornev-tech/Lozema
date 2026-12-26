/** @jsxImportSource react */
import { holdTree, type HeldBranches } from '@lozema/bridge/list-local';
import { ListGrid } from '@lozema/bridge/list-grid';
import { readInOrder, tellProblem } from '@lozema/bridge/list-parts';
import { formatNumber } from '@lozema/core';
import { Button, EmptyState, FilterBar, Toasts } from '@lozema/react';
import { gridPageInit, resolveUrl, stringFormat, type ListRequest } from '@serenity-is/corelib';
import type { Column, GridOptions } from '@serenity-is/sleekgrid';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { PageActions } from '../../Shared/PageActions.tsx';
import { drawn, inPage, reader } from '../../Shared/page.tsx';
import { name, nameOf, page, text, treeOf, type Category } from './categories.ts';

const CategoryPanel = lazy(async () => ({ default: (await import('./CategoryPanel.tsx')).CategoryPanel }));

interface Counts { shown: number; all: number }

const NAME = reader.language === 'en' ? 'EnglishName' : 'ArabicName';
const heard: { open?: (one: Category) => void; shown?: (counts: Counts) => void } = {};

/** The whole tree is in the page: searching, sorting, opening and closing ask no server. */
class CategoriesGrid extends ListGrid<Category, null, { filters: null }> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Sales.CategoriesGrid');
  /* Set while the constructor of the framework runs, so a field with a value would empty it again. */
  declare held: HeldBranches<Category>;
  declare private counted: { of: readonly Category[]; sums: Map<number, number> } | undefined;

  protected override getIdProperty() { return 'CategoryId'; }
  protected override getService() { return 'Sales/Category'; }
  protected override getInitialTitle(): string { return text('Title'); }
  protected override usePager() { return false; }
  protected override getDefaultSortBy() { return [NAME]; }
  protected override toRequest() { return {}; }
  protected override onViewSubmit(): boolean {
    if (!super.onViewSubmit()) return false;
    (this.view.params as ListRequest).IncludeColumns = ['Products'];
    return true;
  }
  protected override phoneLines(): [string, string?][] { return [[NAME, 'Products']]; }
  protected override getSlickOptions(): GridOptions { return { ...super.getSlickOptions(), enableCellNavigation: !this.isPhone }; }
  protected override createColumns(): Column<Category>[] {
    const number = (value: number) => <span className="lz-num">{formatNumber(value, reader)}</span>;
    const columns: Column<Category>[] = [
      { field: NAME, name: text('Category'), width: 420, minWidth: 220, format: ({ item }) => {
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
      { field: 'Products', name: name('Products'), width: 140, minWidth: 100, format: ({ item }) => {
        if (!item) return '';
        return drawn(item.Products ? <a href={resolveUrl(`~/products?category=${item.CategoryId}`)} aria-label={`${name('Products')}: ${nameOf(item)}, ${formatNumber(item.Products, reader)}`}>{number(item.Products)}</a> : number(0));
      } },
      { field: 'WithBelow', name: text('WithBelow'), width: 160, minWidth: 120, format: ({ item }) => item ? drawn(number(this.withBelow(item))) : '' },
    ];
    return this.fit(columns.map(column => ({ ...column, sortable: true })));
  }
  protected override afterInit() {
    super.afterInit();
    this.held = holdTree<Category>(this, {
      parentOf: one => one.ParentId,
      toggle: NAME,
      text: one => `${one.ArabicName} ${one.EnglishName ?? ''}`,
      /* Without an English name the Arabic one is shown, and stands where that one belongs. */
      sortValue: { [NAME]: nameOf, WithBelow: one => this.withBelow(one) },
      onShown: counts => heard.shown?.(counts),
    });
  }
  /** Its own products and those of every category below it, whatever is searched or closed. */
  private withBelow(one: Category): number {
    const { rows } = this.held;
    if (this.counted?.of !== rows) {
      const sums = new Map<number, number>();
      const { first, below } = treeOf(rows);
      const count = (row: Category): number => {
        const sum = below(row).reduce((all, child) => all + count(child), row.Products);
        sums.set(row.CategoryId, sum);
        return sum;
      };
      first.forEach(count);
      this.counted = { of: rows, sums };
    }
    return this.counted.sums.get(one.CategoryId) ?? 0;
  }
}
const grid = new CategoriesGrid({ element: '#list', filters: null });
gridPageInit(grid);

function CategoriesTop() {
  const [search, setSearch] = useState('');
  const [counts, setCounts] = useState<Counts | null>(null);
  const [opened, setOpened] = useState<Category | 'new' | null>(null);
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
      <FilterBar search={search} placeholder={text('SearchHint')} count={0} onSearch={find} onClear={() => find('')}
        result={search && counts ? stringFormat(text('Shown'), formatNumber(counts.shown, reader), formatNumber(counts.all, reader)) : undefined}
        tools={(
          <>
            <Button onClick={() => grid.held.openAll()}>{text('OpenAll')}</Button>
            <Button onClick={() => grid.held.closeAll()}>{text('CloseAll')}</Button>
            {page.MayEdit ? <PageActions><Button variant="main" icon="plus" onClick={() => setOpened('new')}>{text('Add')}</Button></PageActions> : null}
          </>
        )} />
      {counts?.shown === 0 ? <EmptyState kind={search ? 'noResults' : 'noData'} /> : null}
      {opened === null ? null : <Suspense><CategoryPanel key={opened === 'new' ? 0 : opened.CategoryId} one={opened === 'new' ? null : opened} rows={grid.held.rows} onSaved={() => grid.refresh()} onClose={() => setOpened(null)} /></Suspense>}
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<CategoriesTop />));
