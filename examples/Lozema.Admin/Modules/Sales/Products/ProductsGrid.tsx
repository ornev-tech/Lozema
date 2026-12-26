/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { Badge } from '@lozema/react';
import { RecordMark } from '@lozema/react/record-marks';
import { ColumnSelection, GridRowSelectionMixin, type ListResponse } from '@serenity-is/corelib';
import type { Column, GridOptions } from '@serenity-is/sleekgrid';
import { ListGrid, type ListLayout } from '@lozema/bridge/list-grid';
import { ask, drawn, groupTitle, momentText, reader, say, zone } from '../../Shared/page.tsx';
import { StatusBadge } from './StatusBadge.tsx';
import { toRequest, type Filters } from './productFilters.ts';
import { CURRENCY, hasMark, nameIn, STOCK_LOOK, type PageData, type Product } from './products.ts';

/** How many products are chosen, and how many of them stand on this page. */
export interface Chosen { count: number; onPage: number }
interface Options { page: PageData; filters: Filters; layout?: ListLayout; onOpen: (product: Product) => void; onSelect: (chosen: Chosen) => void }

export const StockText = ({ page, product }: { page: PageData; product: Product }) => (
  <span className="host-line"><span className="lz-num">{formatNumber(product.Available, reader)}</span>{STOCK_LOOK[product.StockState] ? <Badge {...STOCK_LOOK[product.StockState]}>{page.StockStates[product.StockState]}</Badge> : null}</span>
);
export const categoryOf = (product: Product): string => nameIn(reader.language, { ArabicName: product.CategoryArabicName, EnglishName: product.CategoryEnglishName });

/** The most that one read of the list gives, and more is hardly meant to change at once. */
export const MOST_CHOSEN = 1000;

/** The names of the columns, also for conditions and groups. */
export const productTitle = (field: string): string => say(field === 'Price' ? `Site.Products.${field}` : `Db.Sales.Product.${field}`);

/** The box of the framework has no name for a screen reader, so this one brings it. It stands beside the box, which is hidden while the list is empty. */
function chooseAll(): DocumentFragment {
  const box = document.createElement('span');
  box.className = 'select-all-items check-box no-float';
  const name = document.createElement('span');
  name.className = 'lz-sr';
  name.textContent = say('Site.Products.ChooseAll');
  const cell = document.createDocumentFragment();
  cell.append(box, name);
  return cell;
}

/** A press on the name opens the product. Rows can be chosen by those who may do something with them. */
export class ProductsGrid extends ListGrid<Product, Filters, Options> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.Sales.ProductsGrid');
  /** Set while the constructor of the framework runs, so a field of its own would empty it again. */
  declare selection?: GridRowSelectionMixin;

  protected override getIdProperty() { return 'ProductId'; }
  protected override getService() { return 'Sales/Product'; }
  protected override getInitialTitle(): string { return say('Site.Products.Title'); }
  protected override toRequest(filters: Filters) { return toRequest(filters, zone); }

  override conditionOf(field: string) { return field.startsWith('Category') ? 'CategoryId' : field; }
  protected override usualSort() { return ['ProductId']; }

  /** The number is that of the loaded products, because the group can go on on the next page. */
  showGroups(groups: readonly string[]) {
    const { Statuses, StockStates } = this.options.page;
    const names: Record<string, Record<string, string>> = { Status: Statuses, StockState: StockStates };
    this.groupBy(groups.map(group => ({ field: group === 'CategoryId' ? (reader.language === 'en' ? 'CategoryEnglishName' : 'CategoryArabicName') : group, title: (value, rows) =>
      groupTitle(productTitle(group), group === 'CategoryId' ? categoryOf(rows[0]!) : names[group]?.[String(value)] ?? String(value), rows.length) })));
  }

  protected override phoneLines(): [string, string?][] { return [[reader.language === 'en' ? 'EnglishName' : 'ArabicName', 'Price'], ['Code', 'Available'], [reader.language === 'en' ? 'CategoryEnglishName' : 'CategoryArabicName', 'Status']]; }

  /** On a phone the price is a part of a card and changes on the page of the product. */
  private get writesPrices(): boolean { return this.options.page.MayEdit && this.options.page.MayPrice && !this.isPhone; }
  protected override getSlickOptions(): GridOptions { return { ...super.getSlickOptions(), enableCellNavigation: !this.isPhone && (this.options.page.MayEdit || this.options.page.MayDelete) }; }

  protected override createColumns(): Column<Product>[] {
    const { page, onOpen } = this.options;
    const english = reader.language === 'en';
    const columns: Column<Product>[] = [
      { field: english ? 'EnglishName' : 'ArabicName', name: say('Site.Products.Product'), width: 260, minWidth: 128, togglable: false, format: ({ item }) => {
        if (!item) return '';
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'host-open';
        open.setAttribute('aria-haspopup', 'dialog');
        open.textContent = nameIn(reader.language, item);
        open.addEventListener('click', () => onOpen(item));
        if (!item.Marks) return open;
        const cell = document.createDocumentFragment();
        cell.append(open, ' ', drawn(<>{hasMark(item, 'favorite') ? <RecordMark quiet kind="favorite" /> : null}{hasMark(item, 'flag') ? <RecordMark quiet kind="flagged" /> : null}</>));
        return cell;
      } },
      { field: 'Code', name: productTitle('Code'), width: 130, minWidth: 112, format: ({ item }) => drawn(<span className="lz-num" dir="ltr">{item?.Code}</span>) },
      { field: english ? 'CategoryEnglishName' : 'CategoryArabicName', name: productTitle('CategoryId'), width: 150, minWidth: 117, format: ({ item }) => item ? drawn(<bdi>{categoryOf(item)}</bdi>) : '' },
      { field: 'Price', name: productTitle('Price'), width: 140, minWidth: 105, format: ({ item }) => item ? drawn(<span className="lz-num">{formatMoney(item.Price, CURRENCY, reader)}</span>) : '', ...(this.writesPrices ? { toolTip: say('Site.Products.PriceHint') } : {}) },
      { field: 'Available', name: productTitle('Available'), width: 165, minWidth: 165, format: ({ item }) => item ? drawn(<StockText page={page} product={item} />) : '' },
      { field: 'Status', name: productTitle('Status'), width: 140, minWidth: 110, format: ({ item }) => item ? drawn(<span className="host-line"><StatusBadge page={page} status={item.Status} /></span>) : '' },
      { field: 'LastChanged', name: productTitle('LastChanged'), width: 160, minWidth: 150, format: ({ item }) => item ? drawn(<span className="lz-num lz-ltr">{momentText(item.LastChanged)}</span>) : '' },
    ];
    const sortable = columns.map(column => ({ ...column, sortable: true }));
    if (!page.MayEdit && !page.MayDelete) return this.fit(sortable);
    const select = GridRowSelectionMixin.createSelectColumn({ nameFormat: chooseAll, toolTip: say('Site.Products.ChooseAll'), width: 44, minWidth: 44, maxWidth: 44 }) as Column<Product>;
    /* The line of a group is no product, and a box in it would choose nothing. */
    return this.fit([{ ...select, format: context => (context.item?.ProductId ? select.format!(context) : '') }, ...sortable]);
  }

  protected override afterInit() {
    super.afterInit();
    const { page, onSelect } = this.options;
    /* Loaded beside the list, which does not wait for it. */
    if (this.writesPrices) void import('./writePrices.ts').then(({ writePrices }) => writePrices(this));
    if (!page.MayEdit && !page.MayDelete) return;
    this.selection = new GridRowSelectionMixin(this);
    this.selection.onSelectionChanged.subscribe(({ count, onPage }: Chosen) => onSelect({ count, onPage }));
  }

  get chosen(): number[] { return this.selection?.getSelectedAsInt32() ?? []; }
  /** Every product of the search and the filters, on all pages. */
  async chooseAll() {
    const { Entities = [] } = await ask<ListResponse<Product>>('Sales/Product/List', { ...this.exportRequest(), ColumnSelection: ColumnSelection.KeyOnly, Take: MOST_CHOSEN });
    this.selection!.setSelectedKeys(Entities.map(product => String(product.ProductId)));
    this.view.setItems(this.view.getItems(), true);
    this.options.onSelect(this.selection!.getSelectionState());
  }
  get total(): number { return this.view.getPagingInfo().totalCount ?? 0; }
  chooseNone() { this.selection?.resetCheckedAndRefresh(); }

  /** What was chosen under other filters is out of sight, so it must not be changed with the rest. */
  override filterBy(filters: Filters) {
    this.selection?.clear();
    super.filterBy(filters);
  }
}
