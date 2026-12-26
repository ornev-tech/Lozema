import { EntityGrid, omitAllGridPersistenceFlags, type GridPersistenceFlags, type ListRequest, type SettingStorage, type ToolButton } from '@serenity-is/corelib';
import type { Column, GridOptions } from '@serenity-is/sleekgrid';
import { groupRows, type RowGroup } from './grid/groups.ts';
import { PinLayout } from './grid/pin-layout.ts';
import { reachCells } from './grid/reach.ts';

/** Decided when the page opens: a phone that is turned keeps its cards. */
const isPhone = matchMedia('(max-width: 767px)').matches;
const LINE = 26;
const AROUND_LINES = 16;
const BORDERS = 2;
const PAGE_SIZE = 'lozema-page-size';

/** How much of the width the scroll bar of a list takes. */
function scrollBar(): number {
  const box = document.createElement('div');
  box.className = 'lz-list-scroll';
  document.body.append(box);
  const width = box.offsetWidth - box.clientWidth;
  box.remove();
  return width;
}

/** How a person arranged a list. The page keeps it, such as with the account. */
export interface ListLayout {
  /** What was kept last, or null for the usual look. */
  content: string | null;
  keep: (content: string | null) => void;
}
/* The framework offers this to a view that uses an answer in another way, but its type is another one. */
interface Answered { applyResponse(answer: { Entities?: unknown[]; TotalCount?: number; Skip?: number; Take?: number }): boolean | void }
interface KeptLayout { columns?: unknown; cards?: boolean; summaries?: Readonly<Record<string, string>>; filters?: readonly string[] | null }

/**
 * For the script of a page with a list: `import { ListGrid } from '@lozema/bridge/list-grid'`.
 * A grid whose search and filters stand above it in React. The page says what they mean for the list service.
 */
export abstract class ListGrid<Item, Filters, Options extends { filters: Filters; layout?: ListLayout | undefined }> extends EntityGrid<Item, Options> {
  static override [Symbol.typeInfo] = this.registerClass('Lozema.ListGrid');

  private groups: string[] = [];
  private tellOrder?: (sort: readonly string[]) => void;
  private toldOrder = '';
  /** The columns of the open view. Undefined while the list has those that the person arranged for it. */
  private viewColumns?: unknown;
  private tellColumns = new Set<() => void>();
  /** The order of the rows inside a group, until the reader chooses one. */
  protected usualSort(): string[] { return []; }
  protected abstract toRequest(filters: Filters): Pick<ListRequest, 'ContainsText' | 'EqualityFilter' | 'Criteria'>;

  /** The fields of each line of a card, at its start and its end. The first one opens the record. */
  protected abstract phoneLines(): [start: string, end?: string][];
  /** The list has a box of its own on every screen and scrolls in it. As high as its rows, the box would cut off all but the first ones. */
  protected override useNarrowAutoHeight() { return false; }
  /** On a phone each record is a card in one column, and nothing has to be moved sideways. The other columns still draw their parts. */
  protected fit(columns: Column<Item>[]): Column<Item>[] {
    if (!isPhone) return this.fill(columns);
    const lines = this.phoneLines().map(line => line.map(field => columns.find(column => column.field === field)!));
    const card: Column<Item> = { ...lines[0]![0]!, cssClass: 'lz-list-card', format: context => {
      const box = document.createElement('div');
      box.className = 'lz-list-lines';
      for (const line of lines) {
        const row = document.createElement('div');
        for (const column of line) {
          const part = document.createElement('div');
          part.append(column.format!(context) as Node | string);
          row.append(part);
        }
        box.append(row);
      }
      return box;
    } };
    const first = columns.findIndex(column => column.field);
    return columns.flatMap((column, at) => (at === first ? card : column.field ? [] : column));
  }
  /**
   * Shares out the width of the list. What is missing is taken from the columns, down to the `minWidth` of each, so the last one is not cut, which can make
   * another date of a date. What is left over goes to the columns of a field, more to a wide one.
   */
  private fill(columns: Column<Item>[]): Column<Item>[] {
    const { paddingLeft, paddingRight } = getComputedStyle(this.domNode);
    const space = this.domNode.clientWidth - parseFloat(paddingLeft) - parseFloat(paddingRight) - BORDERS - scrollBar();
    const missing = columns.reduce((sum, column) => sum + column.width!, 0) - space;
    const fieldsWidth = columns.reduce((sum, column) => sum + (column.field ? column.width! : 0), 0);
    if (missing <= 0) return columns.map(column => (column.field ? { ...column, width: Math.floor(column.width! * (1 - missing / fieldsWidth)) } : column));
    const roomOf = ({ width, minWidth }: Column<Item>) => width! - (minWidth ?? width!);
    const room = columns.reduce((sum, column) => sum + roomOf(column), 0);
    if (!room) return columns;
    return columns.map(column => ({ ...column, width: Math.floor(column.width! - roomOf(column) * Math.min(1, missing / room)) }));
  }
  protected override getSlickOptions(): GridOptions {
    const options = super.getSlickOptions();
    /* Only with this layout can a person pin columns. */
    if (!isPhone && this.options.layout) return { ...options, layoutEngine: () => new PinLayout() };
    return isPhone ? { ...options, forceFitColumns: true, rowHeight: this.phoneLines().length * LINE + AROUND_LINES } : options;
  }
  get isPhone(): boolean { return isPhone; }

  private get kept(): KeptLayout {
    try { return JSON.parse(this.options.layout?.content ?? '') as KeptLayout; } catch { return {}; }
  }
  private keep(change: KeptLayout) {
    const { layout } = this.options;
    if (!layout) return;
    const next = { ...this.kept, ...change };
    layout.content = next.columns || next.cards || next.summaries || next.filters ? JSON.stringify(next) : null;
    layout.keep(layout.content);
  }
  /** With a `layout` the framework keeps which columns there are, in what order, how wide, and which ones are pinned. */
  protected override gridPersistenceFlags(): GridPersistenceFlags { return { ...omitAllGridPersistenceFlags, columnVisibility: true, columnWidths: true, columnPinning: true, restoreOptions: { newVisibleColumns: true } }; }
  protected override getPersistenceStorage(): SettingStorage {
    if (isPhone || !this.options.layout) return null!;
    return {
      getItem: () => JSON.stringify((this.viewColumns === undefined ? this.kept.columns : this.viewColumns) ?? null),
      setItem: (_, text) => {
        const columns = JSON.parse(text ?? 'null') as unknown;
        if (this.viewColumns === undefined) this.keep({ columns });
        else this.viewColumns = columns;
        for (const tell of this.tellColumns) tell();
      },
    };
  }
  /** Whether the person arranged the columns, or a view did. */
  get hasOwnColumns(): boolean { return Boolean(this.viewColumns === undefined ? this.kept.columns : this.viewColumns); }
  /** Called each time that the columns are shown, hidden, moved, pinned or made wider. Returns how to stop that. */
  hearColumns(tell: () => void): () => void {
    this.tellColumns.add(tell);
    return () => this.tellColumns.delete(tell);
  }
  /**
   * While a saved view with columns of its own is open, they are changed for the view only: what the person arranged for the list stays as it is.
   * `false` brings that back. The columns of the view are set with `arrangeColumns` of `@lozema/bridge/list-parts`.
   */
  holdColumns(isHeld: boolean) {
    if (isHeld === (this.viewColumns !== undefined)) return;
    if (isHeld) {
      this.viewColumns = this.kept.columns ?? null;
      return;
    }
    this.viewColumns = undefined;
    this.restoreSettingsFrom(this.initialSettings, { ...this.gridPersistenceFlags(), restoreOptions: { newVisibleColumns: false } });
    if (this.kept.columns) this.restoreSettings();
    for (const tell of this.tellColumns) tell();
  }
  /** Takes back what the person arranged. */
  usualColumns() {
    this.restoreSettingsFrom(this.initialSettings, { ...this.gridPersistenceFlags(), restoreOptions: { newVisibleColumns: false } });
    if (this.viewColumns === undefined) this.keep({ columns: null });
    else this.viewColumns = null;
    for (const tell of this.tellColumns) tell();
  }
  /** The filters that the person wants above the list, for `FilterSet` of `@lozema/react/filter-set`. Null for the usual ones. */
  get wantedFilters(): readonly string[] | null { return this.kept.filters ?? null; }
  keepFilters(filters: readonly string[] | null) { this.keep({ filters }); }
  /** Whether the person wants cards in place of the table, see `cardsOf` in `@lozema/bridge/list-parts`. */
  get wantsCards(): boolean { return !isPhone && Boolean(this.kept.cards); }
  keepCards(cards: boolean) { this.keep({ cards }); }
  /** Which number the person wants below each column, see `showSummaries` in `@lozema/bridge/list-summaries`. */
  get wantedSummaries(): Readonly<Record<string, string>> { return this.kept.summaries ?? {}; }
  keepSummaries(summaries: Readonly<Record<string, string>>) { this.keep({ summaries }); }

  /** The number of rows that the reader chose last, on this device and for every list. */
  protected override getViewOptions(): ReturnType<EntityGrid<Item>['getViewOptions']> {
    const options = super.getViewOptions();
    const kept = Number(localStorage.getItem(PAGE_SIZE));
    return kept > 0 ? { ...options, rowsPerPage: kept } : options;
  }
  protected override afterInit() {
    super.afterInit();
    if (this.slickGrid.getOptions().enableCellNavigation) reachCells(this.slickGrid);
    /* A list without pages has no number of rows that the reader chose. */
    if (!this.usePager()) return;
    let known = this.view.getPagingInfo().rowsPerPage;
    this.view.onPagingInfoChanged.subscribe((_, args) => {
      const { rowsPerPage } = args!.pagingInfo;
      if (rowsPerPage === known) return;
      known = rowsPerPage;
      localStorage.setItem(PAGE_SIZE, String(rowsPerPage));
    });
    /* When the last rows of the last page are gone, the page before it is the last one. The framework would show an empty one. */
    const view = this.view as unknown as Answered;
    const apply = view.applyResponse.bind(view);
    view.applyResponse = answer => {
      if (answer.Entities?.length || !answer.TotalCount || !answer.Skip) return apply(answer);
      this.view.seekToPage = Math.ceil(answer.TotalCount / (answer.Take || known));
      this.view.populate();
      return false;
    };
  }

  /** The name under which conditions know what a column shows. */
  conditionOf(field: string): string { return field; }
  /** Tells the header of each column, now and each time that the framework draws it again. */
  hearHeaders(tell: (condition: string, header: HTMLElement) => void): () => void {
    const hear = (column: Column, header: HTMLElement) => { if (column.field) tell(this.conditionOf(column.field), header); };
    const drawnAgain = (_: unknown, args?: { column: Column; node: HTMLElement }) => { if (args) hear(args.column, args.node); };
    this.slickGrid.onHeaderCellRendered.subscribe(drawnAgain);
    this.slickGrid.getColumns().forEach((column, at) => hear(column, this.slickGrid.getHeaderColumn(at)));
    return () => this.slickGrid.onHeaderCellRendered.unsubscribe(drawnAgain);
  }

  protected override getButtons(): ToolButton[] { return []; }
  protected override createQuickSearchInput() { /* see getButtons */ }

  protected override onViewSubmit(): boolean {
    if (!super.onViewSubmit()) return false;
    const request = this.view.params as ListRequest;
    delete request.Criteria;
    Object.assign(request, this.toRequest(this.options.filters));
    /* The groups come first in the order. Without this the rows inside a group would have none. */
    const { sortBy } = this.view;
    delete request.Sort;
    if (this.groups.length && !sortBy?.length) request.Sort = [...this.groups, ...this.usualSort()];
    const order = this.order.join();
    if (order !== this.toldOrder) {
      this.toldOrder = order;
      this.tellOrder?.(this.order);
    }
    return true;
  }

  /** What the list shows now, on all its pages. */
  exportRequest(): ListRequest { return { ...this.toRequest(this.options.filters), Sort: this.view.sortBy }; }

  /** Only fields that the list service can sort by. */
  groupBy(groups: readonly RowGroup<Item>[]) {
    this.groups = groups.map(group => group.field);
    this.view.seekToPage = 1;
    groupRows(this.slickGrid as unknown as Parameters<typeof groupRows>[0], groups);
  }

  /** The order that the reader or a saved view chose. Empty while it is the usual one. */
  get order(): readonly string[] {
    const now = this.view.sortBy ?? [];
    return now.join() === this.getDefaultSortBy().join() ? [] : now;
  }

  /** Called when the reader has chosen another order. */
  hearOrder(tell: (sort: readonly string[]) => void) { this.tellOrder = tell; }

  /** Sets what the next request asks for, and asks nothing yet. */
  prepare(filters: Filters, sort: readonly string[]) {
    this.options.filters = filters;
    const order = sort.length ? [...sort] : this.getDefaultSortBy();
    this.view.sortBy = order;
    this.toldOrder = this.order.join();
    this.slickGrid.setSortColumns(order.map(field => ({ columnId: field.replace(/ desc$/i, ''), sortAsc: !/ desc$/i.test(field) })));
  }

  filterBy(filters: Filters) {
    this.options.filters = filters;
    this.view.seekToPage = 1;
    this.refresh();
  }
}
