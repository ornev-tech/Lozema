/* The lists of these pages, on the real grid of the admin framework. This file is loaded when a page with such a list opens, because it needs the scripts of the framework. */
import { ListGrid } from '@lozema/bridge/list-grid';
import { chooseWithArrows, reachTotals } from '@lozema/bridge/list-keys';
import { holdRows, holdTree, type Held, type HeldBranches } from '@lozema/bridge/list-local';
import { openRows, showTotals, withTotals, type OpenRows } from '@lozema/bridge/list-parts';
import { ratio, showSummaries, SUMMARY_ROW, withSummaries, type Figure, type Figures, type Summary } from '@lozema/bridge/list-summaries';
import { editCells, loadWhileScrolling, type RowProblem } from '@lozema/bridge/rows';
import { formatDate, formatMoney, formatNumber, iconMarkup, type Reader } from '@lozema/core';
import { addLocalText, EntityGrid, GridRowSelectionMixin, serviceCall, type ServiceResponse } from '@serenity-is/corelib';
import type { Column, GridOptions } from '@serenity-is/sleekgrid';
import type { Order, Status } from './server';

export type Words = (ar: string, en: string) => string;
/** The words of the framework's pager. An application gets them from its server. */
export const pagerWords = (t: Words): void => addLocalText({
  DefaultLoadError: t('تعذر تحميل القائمة', 'The list could not be loaded'),
  LoadingStatus: t('جارٍ التحميل', 'Loading'),
  NextPage: t('الصفحة التالية', 'Next page'),
  NoRowStatus: t('لا توجد سجلات', 'No records'),
  Page: t('رقم الصفحة', 'Page number'),
  PageStatus: t('السجلات من {from} إلى {to} من {total}', 'Records {from}-{to} of {total}'),
  PreviousPage: t('الصفحة السابقة', 'Previous page'),
  Refresh: t('تحديث', 'Refresh'),
  RowsPerPage: t('عدد السجلات في الصفحة', 'Records on a page'),
}, 'Controls.Pager.');
export interface Filters { q: string; status: Status | null }
export interface OrdersOptions {
  t: Words;
  reader: Reader;
  filters: Filters;
  /** All orders, when the page has them and no server is asked. */
  local?: readonly Order[] | undefined;
  hasBoxes: boolean;
  hasDetails: boolean;
  isGrouped: boolean;
  totals: 'none' | 'page' | 'all';
  /** Averages and the like below the columns, for the person to choose. */
  hasSummaries: boolean;
  /** One title over several columns. */
  hasTitles: boolean;
  hasKeys: boolean;
  isEndless: boolean;
  layout: { content: string | null; keep: (content: string | null) => void };
  onChosen: (chosen: { count: number; onPage: number }) => void;
}

const money = (value: number, reader: Reader) => formatMoney(value, 'SAR', reader);
/** A piece of a cell. Text goes in as text. */
const part = (look: string, text: string, tag: 'span' | 'bdi' | 'strong' = 'span') => {
  const one = document.createElement(tag);
  if (look) one.className = look;
  one.textContent = text;
  return one;
};
export const statusText = (t: Words): Record<Status, string> => ({ new: t('جديد', 'New'), sent: t('مشحون', 'Shipped'), late: t('متأخر', 'Late'), done: t('مكتمل', 'Completed') });
const TONES: Record<Status, string> = { new: 'lz-badge-info', sent: '', late: 'lz-badge-danger', done: 'lz-badge-success' };
const STATUS_ICONS = { new: 'info', sent: 'box', late: 'alert', done: 'check' } as const;

/** The box in the header, with a name for a screen reader. */
const chooseAll = (text: string): DocumentFragment => {
  const cell = document.createDocumentFragment();
  cell.append(part('select-all-items check-box no-float', ''), part('lz-sr', text));
  return cell;
};

/** The orders. Everything that the page around it offers is asked for in the options. */
export class OrdersGrid extends ListGrid<Order, Filters, OrdersOptions> {
  static override [Symbol.typeInfo] = this.registerClass('Library.OrdersGrid');
  /* These are set while the constructor of the framework runs, so fields with a value would empty them again. */
  declare selection?: GridRowSelectionMixin;
  declare rows?: OpenRows;
  declare held?: Held<Order>;

  protected override getIdProperty() { return 'id'; }
  protected override getService() { return 'Library/Order'; }
  protected override getInitialTitle(): string { return this.options.t('الطلبات', 'Orders'); }
  protected override usualSort() { return ['id desc']; }
  protected override getDefaultSortBy() { return ['id desc']; }
  protected override toRequest({ q, status }: Filters) { return { ContainsText: q, EqualityFilter: { status } }; }
  protected override phoneLines(): [string, string?][] { return [['code', 'status'], ['customer'], ['date', 'total']]; }

  protected override usePager() { return !this.options.local && !this.options.isEndless; }
  protected override getViewOptions() { return { ...super.getViewOptions(), ...(this.options.local ? { url: '' } : {}) }; }
  protected override getSlickOptions(): GridOptions { return { ...super.getSlickOptions(), enableCellNavigation: this.options.hasKeys || this.options.hasBoxes, ...(this.options.hasSummaries ? SUMMARY_ROW : {}), showFooterRow: this.options.totals !== 'none' }; }

  protected override createColumns(): Column<Order>[] {
    const { t, reader, hasBoxes, hasTitles } = this.options;
    const titles: Record<string, string> = hasTitles ? { customer: t('المشتري', 'Buyer'), city: t('المشتري', 'Buyer'), lines: t('الكمية والمبلغ', 'Quantity and amount'), total: t('الكمية والمبلغ', 'Quantity and amount') } : {};
    const columns: Column<Order>[] = [
      { field: 'code', name: t('الطلب', 'Order'), width: 160, minWidth: 148, togglable: false, format: ({ item }) => part('lz-num', item?.code ?? '', 'bdi') },
      { field: 'customer', name: t('العميل', 'Customer'), width: 220, minWidth: 150, format: ({ item }) => part('', item?.customer ?? '', 'bdi') },
      { field: 'city', name: t('المدينة', 'City'), width: 130, minWidth: 110, format: ({ item }) => part('', item?.city ?? '', 'bdi') },
      { field: 'date', name: t('التاريخ', 'Date'), width: 130, minWidth: 115, format: ({ item }) => part('lz-num', item ? formatDate(item.date, reader) : '', 'bdi') },
      { field: 'status', name: t('الحالة', 'Status'), width: 130, minWidth: 115, format: ({ item }) => {
        if (!item) return '';
        const badge = part(`lz-badge ${TONES[item.status]}`.trim(), '');
        badge.innerHTML = iconMarkup(STATUS_ICONS[item.status]);
        badge.append(statusText(t)[item.status]);
        return badge;
      } },
      { field: 'lines', name: t('المنتجات', 'Products'), width: 110, minWidth: 100, format: ({ item }) => part('lz-num', item ? formatNumber(item.lines, reader) : '') },
      { field: 'total', name: t('الإجمالي', 'Total'), width: 150, minWidth: 130, format: ({ item }) => part('lz-num', item ? money(item.total, reader) : '', 'bdi') },
    ];
    const sortable = columns.map(column => ({ ...column, id: column.field!, sortable: true, headerGroups: [titles[column.field!] ?? []].flat().map(name => ({ name })) }));
    if (!hasBoxes) return this.fit(sortable);
    const select = GridRowSelectionMixin.createSelectColumn({ nameFormat: () => chooseAll(t('اختيار كل طلبات الصفحة', 'Choose all orders of the page')), width: 44, minWidth: 44, maxWidth: 44 }) as Column<Order>;
    /* The line of a group is no order. */
    return this.fit([{ ...select, format: context => (context.item?.id ? select.format!(context) : '') }, ...sortable]);
  }

  protected override afterInit() {
    super.afterInit();
    const { t, reader, hasBoxes, hasDetails, isGrouped, isEndless, totals, onChosen } = this.options;
    if (hasBoxes) {
      this.selection = new GridRowSelectionMixin(this, { selectable: item => !this.rows?.isDetail(item) });
      this.selection.onSelectionChanged.subscribe(({ count, onPage }: { count: number; onPage: number }) => onChosen({ count, onPage }));
      chooseWithArrows(this, this.selection);
    }
    if (hasDetails) this.rows = openRows<Order>(this, { name: order => order.code, render: (order, place) => { place.append(linesOf(order, this.options)); } });
    if (totals !== 'none') reachTotals(this);
    if (totals !== 'none' && this.options.hasSummaries) this.summarize();
    else if (totals !== 'none') showTotals(this, {
      label: totals === 'page' ? t('إجمالي هذه الصفحة', 'Total of this page') : t('إجمالي كل النتائج', 'Total of all results'),
      columns: { total: sum => part('lz-num', money(sum, reader), 'bdi') },
      read: totals === 'all' && !this.options.local ? async () => {
        const { total } = await serviceCall<ServiceResponse & { total: number }>({ service: 'Library/Order/Sum', request: this.toRequest(this.options.filters), errorMode: 'none', blockUI: false });
        return { total };
      } : undefined,
    });
    if (isGrouped) this.groupBy([{ field: 'status', title: (value, rows) => this.options.hasSummaries ? withSummaries(this.groupText(value as Status, rows), rows, Object.entries(this.kinds('total')).filter(([key]) => key !== 'perItem').map(([, summary]) => ({ ...summary, field: 'total' })))
      : withTotals(this.groupText(value as Status, rows), rows, [{ name: t('الإجمالي', 'Total'), of: order => order.total, format: sum => part('lz-num', money(sum, reader), 'bdi') }]) }]);
    if (isEndless) loadWhileScrolling(this);
    if (this.options.local) {
      this.held = holdRows<Order>(this, { text: ({ code, customer, city }) => `${code} ${customer} ${city}`, fits: ({ status }) => !this.options.filters.status || status === this.options.filters.status });
      this.held.give(this.options.local);
      this.held.show(this.options.filters.q);
    }
  }
  /** What stands below a column. The names say what each number is. */
  private kinds(field: 'total' | 'lines'): Record<string, Summary> {
    const { t, reader } = this.options;
    const format = (value: Figure) => part('lz-num', field === 'total' ? money(Number(value), reader) : formatNumber(Number(value), reader, { maximumFractionDigits: 2 }), 'bdi');
    return {
      sum: { name: t('المجموع', 'Sum'), of: 'sum', format },
      average: { name: t('المتوسط', 'Average'), of: 'average', format },
      min: { name: t('الأقل', 'Smallest'), of: 'min', format },
      max: { name: t('الأكبر', 'Largest'), of: 'max', format },
      /* An own formula, from two columns. */
      ...(field === 'total' ? { perItem: { name: t('لكل منتج', 'Per product'), of: get => ratio(get('sum', 'total'), get('sum', 'lines')), format } satisfies Summary } : {}),
    };
  }
  private summarize() {
    const { t, reader, totals, local } = this.options;
    const date = (value: Figure) => part('lz-num', formatDate(String(value), reader), 'bdi');
    showSummaries(this, {
      label: totals === 'page' ? t('هذه الصفحة', 'This page') : t('كل النتائج', 'All results'),
      choose: column => t(`الرقم أسفل ${column}`, `Number below ${column}`),
      columns: {
        code: { count: { name: t('العدد', 'Count'), of: 'count', format: value => part('lz-num', formatNumber(Number(value), reader), 'bdi') } },
        date: { min: { name: t('الأول', 'First'), of: 'min', format: date }, max: { name: t('الأخير', 'Last'), of: 'max', format: date } },
        lines: this.kinds('lines'),
        total: this.kinds('total'),
      },
      chosen: this.wantedSummaries,
      onChoose: chosen => this.keepSummaries(chosen),
      read: totals === 'all' && !local ? async () => (await serviceCall<ServiceResponse & { figures: Record<string, Figures> }>({ service: 'Library/Order/Figures', request: this.toRequest(this.options.filters), errorMode: 'none', blockUI: false })).figures : undefined,
    });
  }
  /** How many of them are loaded, because the group can go on on the next page. */
  private groupText(status: Status, rows: readonly Order[]): string {
    const { t, reader } = this.options;
    const count = formatNumber(rows.filter(row => !this.rows?.isDetail(row)).length, reader);
    return `${t('الحالة', 'Status')}: ${statusText(t)[status]} ${t(`(${count} في هذه الصفحة)`, `(${count} on this page)`)}`;
  }

  override filterBy(filters: Filters) {
    this.selection?.clear();
    if (!this.held) { super.filterBy(filters); return; }
    this.options.filters = filters;
    this.held.show(filters.q);
  }
  get total(): number { return this.options.local ? this.view.getItems().length : this.view.getPagingInfo().totalCount ?? 0; }
  /** Every order of the search and the filter, on all pages. */
  async chooseAll() {
    const { Entities = [] } = await serviceCall<ServiceResponse & { Entities?: Order[] }>({ service: 'Library/Order/List', request: this.toRequest(this.options.filters), blockUI: false });
    this.selection!.setSelectedKeys((this.options.local ? this.view.getItems() : Entities).map(order => String(order.id)));
    this.view.setItems(this.view.getItems(), true);
    this.options.onChosen(this.selection!.getSelectionState());
  }
  chooseNone() { this.selection?.resetCheckedAndRefresh(); }
}

/** What an open order shows. */
function linesOf({ id, lines }: Order, { t, reader }: OrdersOptions): HTMLElement {
  const list = document.createElement('ul');
  const goods = [t('مصباح مكتب', 'Desk lamp'), t('كرسي قابل للطي', 'Folding chair'), t('رف خشبي', 'Wooden shelf'), t('سجادة', 'Carpet'), t('طاولة جانبية', 'Side table')];
  list.append(...Array.from({ length: lines }, (_, at) => {
    const line = document.createElement('li');
    line.append(part('', goods[(id + at) % goods.length]!, 'bdi'), ' × ', part('lz-num', formatNumber(1 + ((id + at) % 4), reader)));
    return line;
  }));
  return list;
}

/** One product of the list whose cells are edited. */
export interface Product { id: number; code: string; name: string; price: number; stock: number; status: string; date: string }

/** Cells that are edited in the list and saved together. The product LZ-103 is locked, and the played server refuses a price above 5,000. */
export class ProductsGrid extends EntityGrid<Product, { t: Words; reader: Reader; products: Product[]; isLocked: boolean; hasFailure: boolean }> {
  static override [Symbol.typeInfo] = this.registerClass('Library.ProductsGrid');
  protected override getIdProperty() { return 'id'; }
  protected override getInitialTitle(): string { return this.options.t('المنتجات', 'Products'); }
  protected override usePager() { return false; }
  protected override getButtons() { return []; }
  protected override createQuickSearchInput() { /* A few products need no search. */ }
  protected override getViewOptions() { return { ...super.getViewOptions(), url: '', localSort: true }; }
  protected override getSlickOptions(): GridOptions { return { ...super.getSlickOptions(), enableCellNavigation: true }; }
  protected override createColumns(): Column<Product>[] {
    const { t, reader } = this.options;
    const states: Record<string, string> = { active: t('معروض', 'On sale'), draft: t('مسودة', 'Draft') };
    return [
      { field: 'code', name: t('الرمز', 'Code'), width: 110, format: ({ item }: { item?: Product }) => part('lz-num', item?.code ?? '', 'bdi') },
      { field: 'name', name: t('المنتج', 'Product'), width: 240, format: ({ item }: { item?: Product }) => part('', item?.name ?? '', 'bdi') },
      { field: 'price', name: t('السعر', 'Price'), width: 130, format: ({ item }: { item?: Product }) => part('lz-num', item?.price == null ? '' : money(item.price, reader), 'bdi') },
      { field: 'stock', name: t('المخزون', 'Stock'), width: 110, format: ({ item }: { item?: Product }) => part('lz-num', item?.stock == null ? '' : formatNumber(item.stock, reader)) },
      { field: 'status', name: t('الحالة', 'Status'), width: 130, format: ({ item }: { item?: Product }) => states[item?.status ?? ''] ?? '' },
      { field: 'date', name: t('متاح من', 'Available from'), width: 140, format: ({ item }: { item?: Product }) => part('lz-num', item?.date ? formatDate(item.date, reader) : '', 'bdi') },
    ].map(column => ({ ...column, id: column.field, sortable: true })) as Column<Product>[];
  }
  protected override afterInit() {
    super.afterInit();
    const { t, products, isLocked, hasFailure } = this.options;
    editCells(this, {
      columns: {
        name: { kind: 'text', required: true, maxLength: 60 },
        price: { kind: 'number', required: true, decimals: 2, min: 0.01 },
        stock: { kind: 'number', decimals: 0, min: 0 },
        status: { kind: 'choice', required: true, items: [{ value: 'active', text: t('معروض', 'On sale') }, { value: 'draft', text: t('مسودة', 'Draft') }] },
        date: { kind: 'date' },
      },
      isLocked: item => isLocked && item['id'] === 3,
      onSave: async changes => {
        await new Promise(done => setTimeout(done, 400));
        if (hasFailure) throw new Error(t('الخادم لا يرد الآن.', 'The server does not answer now.'));
        return changes.filter(({ values }) => Number(values['price'] ?? 0) > 5000).map(({ id }): RowProblem => ({ id, field: 'price', message: t('السعر فوق المسموح: 5000.', 'The price is above the allowed 5,000.') }));
      },
    });
    this.view.setItems(products, true);
  }
}

export interface Category { id: number; parent?: number; name: string; products: number }
/** A tree: each row names the row above it. */
export class CategoriesGrid extends EntityGrid<Category, { t: Words; reader: Reader; categories: Category[]; isClosed: boolean; hasKeys: boolean }> {
  declare held: HeldBranches<Category>;
  static override [Symbol.typeInfo] = this.registerClass('Library.CategoriesGrid');
  protected override getIdProperty() { return 'id'; }
  protected override getInitialTitle(): string { return this.options.t('التصنيفات', 'Categories'); }
  protected override usePager() { return false; }
  protected override getButtons() { return []; }
  protected override createQuickSearchInput() { /* A tree is opened and closed. */ }
  protected override getViewOptions() { return { ...super.getViewOptions(), url: '' }; }
  protected override getSlickOptions(): GridOptions { return { ...super.getSlickOptions(), enableCellNavigation: this.options.hasKeys }; }
  protected override createColumns(): Column<Category>[] {
    const { t, reader } = this.options;
    return [
      { id: 'name', field: 'name', name: t('التصنيف', 'Category'), width: 320, sortable: true, format: ({ item }) => part('', item?.name ?? '', 'bdi') },
      { id: 'products', field: 'products', name: t('المنتجات', 'Products'), width: 140, sortable: true, format: ({ item }) => part('lz-num', item ? formatNumber(item.products, reader) : '') },
    ];
  }
  protected override afterInit() {
    super.afterInit();
    const { categories, isClosed } = this.options;
    this.held = holdTree<Category>(this, { parentOf: item => item.parent, toggle: 'name', text: item => item.name, isClosed });
    this.held.give(categories);
  }
}
