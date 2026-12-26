import { homes } from './details.ts';
import { DETAIL, isArabic, type Item, type List } from './framework.ts';

/* The parts of the framework that this file uses. */
interface Column { id: string; field?: string; name?: string; format?: (context: object) => Node | string; frozen?: unknown }
interface CardsGrid {
  getColumns(): Column[];
  getContainerNode(): HTMLElement;
  getFormatterContext(row: number, cell: number): object;
  getFormatter(row: number, column: Column): (context: object) => Node | string | null;
  resizeCanvas(): void;
  getFooterRowColumn(id: string): HTMLElement | null;
  getOptions(): { showFooterRow?: boolean };
  readonly onColumnsReordered: { subscribe(handler: () => void): void };
}
interface CardsView {
  getIdPropertyName(): string;
  getLength(): number;
  getItem(row: number): Item & { collapsed?: number | boolean; groupingKey?: string } | undefined;
  collapseGroup(key: string): void;
  expandGroup(key: string): void;
  /** Without an address the rows come from the page. `totalCount` is there after the first answer. */
  readonly url?: string;
  getPagingInfo(): { loading?: boolean; totalCount?: number | null };
  readonly onDataLoaded: { subscribe(handler: () => void): void };
  readonly onRowsChanged: { subscribe(handler: () => void): void };
}
/** The mixin of the framework that keeps the chosen rows, by their keys. */
interface Selection {
  isItemSelected(item: Item): boolean;
  canSelectItem(item: Item): boolean;
  setItemSelected(item: Item, isChosen: boolean): boolean;
}
/** The column of boxes that the mixin makes. The card has a box of its own. */
const SELECT = '__select__';
const words = { ar: { choose: 'اختيار #', empty: 'لا نتائج' }, en: { choose: 'Select #', empty: 'No results' } };

export interface RowCards {
  /** Shows the cards in place of the table, or the table again. */
  show: (isOn: boolean) => void;
  /** After the columns were arranged. */
  draw: () => void;
}

/**
 * The rows of a list as cards, on any screen. They are the same rows: search, filters, order, pages and chosen rows stay as they are, and a card shows
 * the columns that the table shows. What is open below a row stands in its card, and the totals of the footer after the last card. The column of the first field is the heading of the card, or the one named in `title`. Buttons of the row stand beside it.
 */
export function cardsOf(list: List, { title, selection }: { title?: string; selection?: unknown } = {}): RowCards {
  const [grid, view, chosen] = [list.slickGrid as CardsGrid, list.view as CardsView, selection as Selection | undefined];
  const container = grid.getContainerNode();
  const w = words[isArabic(list.domNode) ? 'ar' : 'en'];
  const place = document.createElement('ul');
  place.className = 'lz-row-cards';
  place.hidden = true;
  let isOn = false;

  const card = (row: number, columns: [Column, number][], own: [Column, number][]): HTMLElement => {
    const item = view.getItem(row)!;
    const line = document.createElement('li');
    const content = ([column, cell]: [Column, number]) => {
      const part = document.createElement('div');
      part.append(grid.getFormatter(row, column)(grid.getFormatterContext(row, cell)) ?? '');
      return part;
    };
    if (item['__group']) {
      line.className = 'lz-row-cards-group';
      const [first] = columns;
      if (first) line.append(content(first));
      /* In the table the grid does this. */
      const arrow = line.querySelector<HTMLElement>('.slick-group-toggle');
      if (arrow) Object.assign(arrow, { role: 'button', tabIndex: 0, ariaExpanded: String(!item.collapsed), ariaLabel: line.textContent.trim() });
      const turn = (event: Event) => {
        if (event.target !== arrow) return;
        event.preventDefault();
        if (item.collapsed) view.expandGroup(item.groupingKey!); else view.collapseGroup(item.groupingKey!);
      };
      line.addEventListener('click', turn);
      line.addEventListener('keydown', event => { if (event.key === 'Enter' || event.key === ' ') turn(event); });
      return line;
    }
    line.dataset['key'] = String(item[view.getIdPropertyName()]);
    const head = document.createElement('div');
    const name = content(columns[0]!);
    head.append(name);
    if (chosen?.canSelectItem(item)) {
      const box = Object.assign(document.createElement('input'), { type: 'checkbox', className: 'lz-check-box', checked: chosen.isItemSelected(item) });
      box.setAttribute('aria-label', w.choose.replace('#', () => name.textContent.trim()));
      line.toggleAttribute('data-chosen', box.checked);
      box.addEventListener('change', () => {
        chosen.setItemSelected(item, box.checked);
        line.toggleAttribute('data-chosen', box.checked);
      });
      head.prepend(box);
    }
    /* The buttons of the row. */
    head.append(...own.map(content));
    line.append(head);
    for (const one of columns.slice(1)) {
      const part = document.createElement('div');
      const label = document.createElement('span');
      label.className = 'lz-muted';
      label.textContent = one[0].name ?? '';
      part.append(label, content(one));
      line.append(part);
    }
    return line;
  };

  /** The numbers below the columns, as the last thing after the cards. The footer of the table keeps them. */
  const totals = (columns: [Column, number][]): HTMLElement | null => {
    const line = document.createElement('li');
    line.className = 'lz-row-cards-group lz-row-cards-totals';
    for (const [{ id, name }] of columns) {
      const cell = grid.getFooterRowColumn(id)?.cloneNode(true) as HTMLElement | undefined;
      const label = cell?.querySelector('.lz-total-name');
      if (label) {
        const head = document.createElement('div');
        head.append(label);
        line.prepend(head);
      }
      if (!cell?.textContent.trim()) continue;
      const part = document.createElement('div');
      const about = document.createElement('span');
      about.className = 'lz-muted';
      about.textContent = name ?? '';
      const value = document.createElement('div');
      value.append(...cell.childNodes);
      part.append(about, value);
      line.append(part);
    }
    return line.childElementCount > 1 ? line : null;
  };

  const FOCUS = 'a, button, input, [role="button"]';
  const draw = () => {
    if (!isOn) return;
    const all = grid.getColumns().map((column, cell): [Column, number] => [column, cell]);
    const columns = all.filter(([column]) => column.field);
    const own = all.filter(([column]) => !column.field && column.id !== SELECT);
    const first = columns.findIndex(([column]) => column.field === title);
    if (first > 0) columns.unshift(...columns.splice(first, 1));
    /* The cards are new, so the box or link that has the focus is found again by its place. */
    const focused = place.contains(document.activeElement) ? [...place.querySelectorAll(FOCUS)].indexOf(document.activeElement!) : -1;
    const rows = Array.from({ length: view.getLength() }, (_, row) => row).filter(row => !(DETAIL in view.getItem(row)!));
    place.replaceChildren(...rows.map(row => card(row, columns, own)));
    /* A list that waits for its answer or never got one is not empty. */
    const { loading, totalCount } = view.getPagingInfo();
    if (!place.children.length && !loading && (!view.url || totalCount != null)) {
      const nothing = document.createElement('li');
      nothing.className = 'lz-row-cards-group';
      nothing.textContent = w.empty;
      place.append(nothing);
    }
    const below = grid.getOptions().showFooterRow && totals(columns);
    if (below) place.append(below);
    homes.get(grid)?.(key => [...place.children].find(line => (line as HTMLElement).dataset['key'] === key) as HTMLElement | undefined);
    /* Without a box or a button in it the list itself takes the focus, so that the keys scroll it. */
    if (place.querySelector(FOCUS)) place.removeAttribute('tabindex');
    else place.tabIndex = 0;
    if (focused >= 0) place.querySelectorAll<HTMLElement>(FOCUS)[focused]?.focus({ preventScroll: true });
  };
  let isWaiting = false;
  /* Several changes of the rows in one step are drawn once. */
  const drawSoon = () => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() => { isWaiting = false; draw(); });
  };
  view.onDataLoaded.subscribe(drawSoon);
  view.onRowsChanged.subscribe(drawSoon);
  grid.onColumnsReordered.subscribe(drawSoon);
  container.after(place);
  /* The totals come after the rows, and change without them. */
  const footer = new MutationObserver(drawSoon);
  return {
    draw,
    show(next) {
      isOn = next;
      place.hidden = !next;
      container.hidden = next;
      footer.disconnect();
      if (next) {
        for (const row of container.querySelectorAll('.slick-footerrow')) footer.observe(row, { childList: true, subtree: true });
        draw();
      } else {
        homes.get(grid)?.(null);
        place.replaceChildren();
        grid.resizeCanvas();
      }
    },
  };
}
