import { iconMarkup } from '@lozema/core';
import { DETAIL, isArabic, type Item, type List } from './framework.ts';

/* The parts of the framework that this file uses. */
interface Column { id?: string; field?: string; frozen?: unknown; format?: (context: { item?: Item }) => Node | string | null }
interface Metadata { cssClasses?: string; focusable?: boolean; selectable?: boolean; columns?: Record<number, { colspan?: number | '*'; format?: () => string }> }
interface DetailsGrid {
  getColumns(): Column[];
  getAllColumns(): Column[];
  getCanvases(): ArrayLike<HTMLElement>;
  getCellNode(row: number, cell: number): HTMLElement | null;
  getContainerNode(): HTMLElement;
  getOptions(): { rowHeight?: number };
  invalidate(): void;
  scrollRowIntoView(row: number): void;
  readonly onBeforeDestroy: { subscribe(handler: () => void): void };
}
interface DetailsView {
  beginUpdate(): void;
  endUpdate(): void;
  insertItem(at: number, item: Item): void;
  deleteItem(id: unknown): void;
  getItems(): Item[];
  getItem(row: number): Item | undefined;
  getItemById(id: unknown): Item | undefined;
  getRowById(id: unknown): number | undefined;
  getIdPropertyName(): string;
  getItemMetadata?(row: number): Metadata | null;
  readonly onDataLoaded: { subscribe(handler: () => void): void };
}
const words = {
  ar: { details: 'تفاصيل #', loading: 'جارٍ تحميل التفاصيل', failed: 'تعذّر تحميل التفاصيل.', again: 'إعادة المحاولة' },
  en: { details: 'Details of #', loading: 'Loading the details', failed: 'The details could not be loaded.', again: 'Try again' },
};
/** What the person does in the details is no matter of the grid: its arrow keys would move the active cell. */
const OWN = ['keydown', 'click', 'dblclick', 'mousedown', 'contextmenu'];
const NEXT = iconMarkup('next');

export interface RowDetail<Row> {
  /** Fills the place. With a promise the row says that it loads, and when it fails, that and a button to ask again. `signal` ends when the row is closed or filled anew. */
  render: (row: Row, place: HTMLElement, signal: AbortSignal) => void | Promise<unknown>;
  /** The name of the record, for the button: "Details of 1001". */
  name: (row: Row) => string;
  /** The whole name of the button and of what it opens, when "Details of 1001" says too little. */
  label?: ((row: Row) => string) | undefined;
  /** `false` for a row that has no details. */
  has?: ((row: Row) => boolean) | undefined;
  /** The most that the details take, in pixels. Longer ones scroll. */
  height?: number | undefined;
}
export interface OpenRows {
  /** The keys of the open rows. They stay open when the list is read again. */
  readonly keys: ReadonlySet<string>;
  toggle: (key: string) => void;
  closeAll: () => void;
  /** The rows of the grid that hold the details are no records. A list whose rows can be chosen asks this in `selectable`. */
  isDetail: (item: object) => boolean;
  /** After the list has got new columns. */
  adapt: () => void;
}
/** Where the details of a list stand while it is made of cards: the card of a row, by its key. `null` puts them back below the rows of the table. */
export type Home = (key: string) => HTMLElement | null | undefined;
export const homes = new WeakMap<object, (home: Home | null) => void>();
interface Detail { host: HTMLElement; parts: number; ends: AbortController }

/**
 * Rows of a list that open and show something below them, before the text of the first column. All rows of the grid have one height, so the details lie over as
 * many empty rows as they need. The grid takes rows out of the page while it scrolls, and the details move to the first empty row that is there.
 */
export function openRows<Row extends object>(list: List, { render, name, label, has = () => true, height = 400 }: RowDetail<Row>): OpenRows {
  const [grid, view] = [list.slickGrid as DetailsGrid, list.view as DetailsView];
  const container = grid.getContainerNode();
  const w = words[isArabic(list.domNode) ? 'ar' : 'en'];
  const nameOf = label ?? ((row: Row) => w.details.replace('#', () => name(row)));
  const id = view.getIdPropertyName();
  const keyOf = (item: Item) => String(item[id]);
  const open = new Map<string, Detail>();
  const keys = new Set<string>();
  const isDetail = (item: object) => DETAIL in item;
  const partId = (key: string, part: number) => `${key}/${part}`;
  const rowHeight = () => grid.getOptions().rowHeight ?? 30;
  const rowOf = (key: string) => view.getItems().find(item => !isDetail(item) && keyOf(item) === key);

  const change = (step: () => void) => {
    view.beginUpdate();
    try { step(); } finally { view.endUpdate(); }
  };
  /** Puts in or takes out empty rows until there are as many as wanted. */
  const setParts = (key: string, detail: Detail, wanted: number) => {
    const row = rowOf(key);
    if (!row) return;
    change(() => {
      for (; detail.parts > wanted; detail.parts -= 1) view.deleteItem(partId(key, detail.parts - 1));
      const at = view.getItems().indexOf(row) + 1;
      /* With the values of its record, so that it stays in the group of it. */
      for (; detail.parts < wanted; detail.parts += 1) view.insertItem(at + detail.parts, { ...row, [id]: partId(key, detail.parts), [DETAIL]: key });
    });
  };

  /* The empty rows hold one wide cell each. A pinned part of the table stays as it is, and the details stand beside it. */
  const usual = view.getItemMetadata?.bind(view);
  view.getItemMetadata = row => {
    const item = view.getItem(row);
    if (!item || !isDetail(item)) return usual?.(row) ?? null;
    const first = Math.max(0, grid.getColumns().findIndex(column => !column.frozen));
    const none = { format: () => '' };
    return { cssClasses: 'lz-detail-part', focusable: false, selectable: false, columns: Object.fromEntries(grid.getColumns().map((_, at) => [at, at === first ? { ...none, colspan: '*' } : none])) };
  };

  let home: Home | null = null;
  const settle = () => {
    if (home) {
      for (const [key, { host }] of open) {
        const card = home(key);
        if (card && host.parentElement !== card) card.append(host);
      }
      return;
    }
    for (const [key, { host, parts }] of open) {
      const top = view.getRowById(partId(key, 0));
      if (top === undefined) continue;
      const cellAt = Math.max(0, grid.getColumns().findIndex(column => !column.frozen));
      let isHeld = false;
      for (let part = 0; part < parts; part += 1) {
        const cell = grid.getCellNode(top + part, cellAt);
        const line = cell?.parentElement;
        if (!cell || !line) continue;
        /* Only the row with the details is read out. */
        line.ariaHidden = isHeld ? 'true' : null;
        line.classList.toggle('lz-detail-holder', !isHeld);
        if (isHeld) continue;
        isHeld = true;
        host.style.setProperty('--lz-value', `${-part * rowHeight()}px`);
        if (host.parentElement === cell) continue;
        const focused = host.contains(document.activeElement) ? (document.activeElement as HTMLElement) : null;
        cell.replaceChildren(host);
        focused?.focus({ preventScroll: true });
      }
    }
    for (const { host } of open.values()) host.style.setProperty('--lz-width', `${host.closest<HTMLElement>('.slick-viewport')?.clientWidth ?? 0}px`);
  };
  const rows = new MutationObserver(settle);
  for (const canvas of Array.from(grid.getCanvases())) rows.observe(canvas, { childList: true });
  const sizes = new ResizeObserver(entries => {
    for (const { target } of entries) {
      const key = (target as HTMLElement).dataset['key']!;
      const detail = open.get(key);
      /* So that the arrow keys scroll what is longer than its place. */
      (target as HTMLElement).tabIndex = target.scrollHeight > target.clientHeight || target.scrollWidth > target.clientWidth ? 0 : -1;
      const wanted = Math.max(1, Math.ceil(Math.min(height, target.scrollHeight) / rowHeight()));
      if (detail && !home && target.isConnected && wanted !== detail.parts) setParts(key, detail, wanted);
    }
    settle();
  });

  homes.set(grid, next => {
    const isBack = home && !next;
    home = next;
    settle();
    /* The table has another width than a card, so the empty rows are counted again. */
    if (isBack) for (const { host } of open.values()) {
      sizes.unobserve(host);
      sizes.observe(host);
    }
  });

  const fill = (key: string, detail: Detail) => {
    const row = rowOf(key) as Row | undefined;
    if (!row) return;
    detail.ends.abort();
    const ends = new AbortController();
    detail.ends = ends;
    const { host } = detail;
    const place = document.createElement('div');
    /* What was shown before the list was read again stays until the new details are there. */
    const show = (node: HTMLElement) => { if (!ends.signal.aborted) host.replaceChildren(node); };
    const work = render(row, place, ends.signal);
    if (!(work instanceof Promise)) {
      show(place);
      return;
    }
    host.ariaBusy = 'true';
    if (!host.firstChild) {
      const loading = document.createElement('output');
      loading.className = 'lz-muted';
      loading.textContent = w.loading;
      show(loading);
    }
    work.then(() => show(place), () => {
      const problem = document.createElement('div');
      problem.className = 'lz-detail-problem';
      problem.setAttribute('role', 'alert');
      const again = Object.assign(document.createElement('button'), { type: 'button', className: 'lz-btn lz-btn-sm', textContent: w.again });
      again.addEventListener('click', () => { host.tabIndex = -1; host.focus({ preventScroll: true }); host.replaceChildren(); fill(key, detail); });
      problem.append(w.failed, ' ', again);
      show(problem);
    }).finally(() => { if (!ends.signal.aborted) host.ariaBusy = null; });
  };

  const hostId = (key: string) => `lz-detail-${key.replaceAll(/\s/g, '_')}`;
  const close = (key: string) => {
    const detail = open.get(key);
    keys.delete(key);
    if (!detail) return;
    detail.ends.abort();
    sizes.unobserve(detail.host);
    setParts(key, detail, 0);
    open.delete(key);
  };
  const show = (key: string) => {
    if (open.has(key) || !rowOf(key)) return;
    const host = document.createElement('div');
    host.className = 'lz-detail';
    host.id = hostId(key);
    host.dataset['key'] = key;
    host.style.setProperty('--lz-height', `${height}px`);
    host.setAttribute('role', 'group');
    host.setAttribute('aria-label', nameOf(rowOf(key) as Row));
    for (const event of OWN) host.addEventListener(event, one => one.stopPropagation());
    const detail: Detail = { host, parts: 0, ends: new AbortController() };
    keys.add(key);
    open.set(key, detail);
    setParts(key, detail, 1);
    settle();
    sizes.observe(host);
    fill(key, detail);
  };
  const toggle = (key: string) => {
    if (keys.has(key)) close(key); else show(key);
    for (const button of container.querySelectorAll<HTMLElement>('.lz-detail-toggle')) if (button.dataset['key'] === key) button.ariaExpanded = String(keys.has(key));
  };

  const done = new WeakSet<Column>();
  const adapt = () => {
    const column = grid.getColumns().find(one => one.field);
    if (!column || done.has(column)) return;
    done.add(column);
    const { format } = column;
    column.format = context => {
      const { item } = context;
      const content = (format ? format(context) : String(item?.[column.field!] ?? '')) ?? '';
      if (!item || isDetail(item) || item['__group']) return content;
      const box = document.createElement('span');
      box.className = 'lz-detail-cell';
      if (has(item as Row)) {
        const button = document.createElement('button');
        Object.assign(button, { type: 'button', className: 'lz-detail-toggle', innerHTML: NEXT, ariaExpanded: String(keys.has(keyOf(item))), ariaLabel: nameOf(item as Row) });
        button.dataset['key'] = keyOf(item);
        button.setAttribute('aria-controls', hostId(keyOf(item)));
        button.addEventListener('click', event => { event.stopPropagation(); toggle(keyOf(item)); });
        box.append(button);
      } else box.append(Object.assign(document.createElement('span'), { className: 'lz-detail-toggle' }));
      const text = document.createElement('span');
      text.append(content);
      box.append(text);
      const cell = document.createDocumentFragment();
      cell.append(box);
      return cell;
    };
  };
  adapt();
  grid.invalidate();

  /* The rows are new, without the empty ones. Those that are on this page open again, and the others when their page comes back. */
  view.onDataLoaded.subscribe(() => {
    for (const key of keys) {
      const detail = open.get(key);
      if (!rowOf(key)) {
        detail?.ends.abort();
        if (detail) sizes.unobserve(detail.host);
        open.delete(key);
      } else if (!detail) show(key);
      else if (!view.getItemById(partId(key, 0))) {
        const { parts } = detail;
        detail.parts = 0;
        setParts(key, detail, parts);
        fill(key, detail);
      }
    }
    settle();
  });
  grid.onBeforeDestroy.subscribe(() => {
    rows.disconnect();
    sizes.disconnect();
    for (const { ends } of open.values()) ends.abort();
  });
  return { keys, toggle, isDetail, adapt, closeAll: () => { for (const key of keys) toggle(key); } };
}
