/** @jsxImportSource react */
import { Button, Field, FilterBar, Icon, Select, Toasts } from '@lozema/react';
import { gridPageInit, type ListResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { ExportMenu } from '../../Shared/ExportMenu.tsx';
import { NOTHING } from '../../Shared/conditions.ts';
import { layoutOf } from '../../Shared/keepLayout.ts';
import { ask, inPage, pageData, reader, say } from '../../Shared/page.tsx';
import { ListColumnFilters, ListGroups, ListLook, ListQuery, ListViews, withAsked } from '../../Shared/tools.tsx';
import { useViews } from '../../Shared/useViews.ts';
import { openingOf, type Shown } from '../../Shared/views.ts';
import { ProductsGrid, productTitle, type Chosen } from './ProductsGrid.tsx';
import { GROUPS, productFields, readFilters, writeFilters, type Filters } from './productFilters.ts';
import { nameIn, type Category, type PageData, type Product } from './products.ts';

const page = pageData<PageData>();
const opening = await openingOf(location.search, page.Views!);
/* A condition on the category names it, so the list waits for them. */
const { Entities: categories = [] } = await ask<ListResponse<Category>>('Sales/Category/List', { Sort: [reader.language === 'en' ? 'EnglishName' : 'ArabicName'] });
const fields = productFields(productTitle, page, categories, reader.language);
const groupColumns = GROUPS.map(id => ({ id, title: productTitle(id) }));
const filtersIn = (address: string) => withAsked(readFilters(address, page), fields);
const initial = await filtersIn(opening.address);
/* Loaded beside the list. It also hears a right press on a row. */
const ChosenProducts = lazy(() => import('./ChosenProducts.tsx'));
const ProductImport = lazy(() => import('./ProductImport.tsx'));
const ProductPanel = lazy(() => import('./ProductPanel.tsx'));
/** Set by React below. The grid of the framework calls them. */
const heard: { open?: (product: Product) => void; select?: (chosen: Chosen) => void } = {};
const grid = new ProductsGrid({ element: '#products', page, filters: initial, layout: layoutOf('products', page.Views!.Layout), onOpen: product => heard.open?.(product), onSelect: chosen => heard.select?.(chosen) });
grid.prepare(initial, opening.sort);
/* On a phone each product is a card, and the line of a group would be as high as one. */
const isWide = !grid.isPhone;
if (isWide && initial.groups.length) grid.showGroups(initial.groups);
gridPageInit(grid);

function ProductsTop() {
  const [filters, setFilters] = useState(initial);
  const [chosen, setChosen] = useState<Chosen>({ count: 0, onPage: 0 });
  const [isImporting, setImporting] = useState(false);
  const [opened, setOpened] = useState<number | null>(null);
  useEffect(() => {
    heard.open = product => setOpened(product.ProductId);
    heard.select = setChosen;
  }, []);
  const { view, sort, setSort, keep } = useViews(grid, opening);
  const change = (part: Partial<Filters>) => {
    const next = { ...filters, ...part };
    setFilters(next);
    keep(writeFilters(next));
    if (part.groups && isWide) grid.showGroups(part.groups);
    else grid.filterBy(next);
  };
  const openView = async (id: number | null, shown?: Shown) => {
    const next = shown ? await filtersIn(shown.address) : filters;
    keep(writeFilters(next), id);
    if (!shown) return;
    setFilters(next);
    setSort(shown.sort);
    grid.prepare(next, shown.sort);
    if (isWide && next.groups.join() !== filters.groups.join()) grid.showGroups(next.groups);
    else grid.filterBy(next);
  };
  const list = (texts: Record<string, string>) => Object.entries(texts).map(([value, text]) => ({ value, text }));

  return (
    <>
      <FilterBar search={filters.q} query={<ListQuery fields={fields} value={filters.q} hint={say('Site.Products.SearchHint')} onChange={change} />} count={[filters.category, filters.status, filters.stock, filters.marks].filter(Boolean).length}
        onClear={() => change({ q: '', asked: NOTHING, category: null, status: null, stock: null, marks: null })} tools={(
          <>
            {isWide ? <ListGroups columns={groupColumns} value={filters.groups} onChange={groups => change({ groups })} /> : null}
            <ListViews list="products" grid={grid} data={page.Views!} fields={fields} view={view} shown={{ address: writeFilters(filters), sort }} tidy={address => writeFilters(readFilters(address, page))} onView={(id, shown) => void openView(id, shown)} />
            <ListLook grid={grid} title={reader.language === 'en' ? 'EnglishName' : 'ArabicName'} />
            <ExportMenu service="Sales/Product/Export" request={() => grid.exportRequest()} grid={grid} {...(page.MayEdit || page.MayDelete ? { chosen: () => grid.chosen } : {})} />
            {page.ImportFields ? <Button onClick={() => setImporting(true)}><Icon name="upload" />{say('Site.Products.Import')}</Button> : null}
            {page.MayEdit && page.MayPrice ? <a className="lz-btn lz-btn-main lz-in-content" href="products/new"><Icon name="plus" />{say('Site.Products.Add')}</a> : null}
          </>
        )}>
        <Field label={say('Db.Sales.Product.CategoryId')}><Select items={categories.map(one => ({ value: String(one.CategoryId), text: nameIn(reader.language, one) }))} value={filters.category} placeholder={say('Site.Products.AllCategories')} onChange={category => change({ category })} /></Field>
        <Field label={say('Db.Sales.Product.Status')}><Select items={list(page.Statuses)} value={filters.status} placeholder={say('Site.Products.AllStatuses')} onChange={status => change({ status })} /></Field>
        <Field label={say('Site.Products.Stock')}><Select items={list(page.StockStates)} value={filters.stock} placeholder={say('Site.Products.AllStock')} onChange={stock => change({ stock })} /></Field>
        <Field label={say('Site.RecordMarks.Label')}><Select items={[{ value: 'favorite', text: say('Site.RecordMarks.Favorites') }, { value: 'flag', text: say('Site.RecordMarks.Flagged') }]} value={filters.marks} placeholder={say('Site.RecordMarks.All')} onChange={marks => change({ marks })} /></Field>
      </FilterBar>
      {page.MayEdit || page.MayDelete ? <Suspense><ChosenProducts page={page} grid={grid} chosen={chosen} onOpen={product => setOpened(product.ProductId)} /></Suspense> : null}
      {isImporting ? <Suspense><ProductImport fields={page.ImportFields!} onSaved={() => grid.refresh()} onClose={() => setImporting(false)} /></Suspense> : null}
      {opened === null ? null : <Suspense><ProductPanel key={opened} page={page} id={opened} onMarked={() => grid.refresh()} onClose={() => setOpened(null)} /></Suspense>}
      <ListColumnFilters grid={grid} fields={fields} asked={filters.asked} onChange={change} />
      <Toasts />
    </>
  );
}

createRoot(document.getElementById('filters')!).render(inPage(<ProductsTop />));
