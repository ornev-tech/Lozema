import { press, set } from '../shared.ts';
import type { Grid, GridView } from './grid.ts';

/* The grid draws plain <div> elements. This tells screen readers that they are a table: its size, its column names, the
   sorted column, and the place of each cell, although only the visible rows are in the page. It also lets the keyboard sort. */

/** First column and number of columns of a cell, from its classes. They are in the other order from right to left. */
export function columnsOf(classes: string): { first: number; count: number } | null {
  const left = /(?:^|\s)l(\d+)(?=\s|$)/.exec(classes);
  const right = /(?:^|\s)r(\d+)(?=\s|$)/.exec(classes);
  if (!left || !right) return null;
  const [a, b] = [Number(left[1]), Number(right[1])];
  return { first: Math.min(a, b), count: Math.abs(a - b) + 1 };
}

/** How many rows the whole list has, and how many come before the first one of this page. */
export function rowsOf(view: GridView | unknown[], length: number): { total: number; before: number } {
  if (Array.isArray(view) || view.getGrouping?.()?.length) return { total: length, before: 0 };
  const page = view.getPagingInfo?.();
  /* The server may send smaller pages than the grid asked for. */
  const size = page?.actualRowsPerPage || page?.rowsPerPage;
  if (!page || !size) return { total: length, before: 0 };
  const before = ((page.page || 1) - 1) * size;
  /* -1 says that the number is not known */
  return { total: page.totalCount == null ? -1 : Math.max(page.totalCount, before + length), before };
}

let count = 0;

export function describeGrid(grid: Grid): () => void {
  const container = grid.getContainerNode();
  const canvases = Array.from(grid.getCanvases());
  const cellByCell = Boolean(grid.getOptions().enableCellNavigation);
  const all = (selector: string) => container.querySelectorAll<HTMLElement>(selector);
  const watched: { nodes: HTMLElement[]; options: MutationObserverInit }[] = [
    { nodes: [...all('.slick-header, .slick-footerrow')], options: { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] } },
    { nodes: canvases, options: { childList: true, subtree: true } },
  ];

  set(container, 'role', cellByCell ? 'grid' : 'table');
  /* The title above the table is its name, and the hint in the search field is that of the field. Both may be drawn after the table. */
  function describeName(): void {
    const search = container.closest('.s-DataGrid')?.querySelector<HTMLInputElement>('.s-QuickSearchInput');
    if (search && !search.ariaLabel) search.ariaLabel = search.placeholder;
    if (container.hasAttribute('aria-label') || container.hasAttribute('aria-labelledby')) return;
    const title = container.closest('.s-DataGrid')?.querySelector('.title-text');
    if (!title) return;
    title.id ||= `lz-grid-title-${++count}`;
    set(container, 'aria-labelledby', title.id);
  }
  if (cellByCell && grid.getOptions().multiSelect !== false && grid.getSelectionModel()) set(container, 'aria-multiselectable', 'true');

  for (const wrapper of all('.slick-header, .slick-headerrow, .slick-footerrow, .slick-viewport')) set(wrapper, 'role', 'rowgroup');

  /* The grid keeps the focus in two empty elements without a name. Here the focus is on the cell itself, or stays where the reader clicked. */
  const viewports = canvases.map(canvas => canvas.parentElement!);
  for (const canvas of canvases) canvas.removeAttribute('tabindex');
  for (const viewport of viewports) {
    /* Firefox lets the Tab key stop at every part that scrolls. Here it goes to a cell, and the cell scrolls the rows. */
    if (cellByCell) viewport.tabIndex = -1;
    else if (viewport.matches('.sg-start, .sg-end, .sg-top')) viewport.removeAttribute('tabindex');
  }
  for (const sink of all('.slick-focus-sink')) {
    sink.removeAttribute('tabindex');
    sink.focus = () => { if (cellByCell) grid.getActiveCellNode()?.focus({ preventScroll: true }); };
  }

  const rowOf = (cell: Element) => Number((cell.parentElement as HTMLElement).dataset['row']);
  const firstCell = () => container.querySelector<HTMLElement>('.slick-row > .slick-cell:not(.sg-fill)');
  /* One cell is the way in for the Tab key: the active one, or the first. The focus goes with it, also when the grid
     replaced the cell that had it. */
  let entry: HTMLElement | null = null;
  let focused: Element | null = null;
  let focusedRow: string | undefined;
  function moveEntry(): void {
    if (!cellByCell) return;
    const next = grid.getActiveCellNode() ?? firstCell();
    if (entry === next) return;
    const { activeElement: now } = document;
    const follow = viewports.includes(now as HTMLElement) || (entry && entry === focused && (now === entry || now === document.body));
    if (next) next.tabIndex = 0;
    if (follow) next?.focus({ preventScroll: true });
    entry?.removeAttribute('tabindex');
    entry = next;
  }

  /** The part of a pinned side is empty while nothing is pinned there. */
  const describeHeadRow = (row: Element, index: number) => {
    set(row, 'role', row.firstChild && 'row');
    set(row, 'aria-rowindex', row.firstChild && index);
  };
  let headRows = 1;
  function describeHead(): void {
    const sorted = grid.getSortColumns()[0];
    const groups = Math.max(0, ...[...all('.slick-header-groups')].map(g => g.querySelectorAll('.slick-header-group-row').length));
    headRows = groups + 1;
    for (const band of all('.slick-header-groups'))
      band.querySelectorAll<HTMLElement>('.slick-header-group-row').forEach((row, level) => {
        describeHeadRow(row, level + 1);
        for (const cell of row.querySelectorAll<HTMLElement>('.slick-header-group')) {
          set(cell, 'role', cell.textContent ? 'columnheader' : 'cell');
          set(cell, 'aria-colindex', Number(cell.dataset['c']) + 1);
        }
      });
    for (const row of all('.slick-header-columns')) {
      const names = row.querySelectorAll<HTMLElement>('.slick-header-column');
      describeHeadRow(row, headRows);
      for (const name of names) {
        const text = name.querySelector<HTMLElement>('.slick-column-name');
        set(name, 'role', 'columnheader');
        set(name, 'aria-colindex', Number(name.dataset['c']) + 1);
        const sortable = name.classList.contains('slick-header-sortable');
        /* Only one column may say it: with several, the first one decides the order. */
        set(name, 'aria-sort', sortable && sorted?.columnId === name.dataset['id'] ? (sorted?.sortAsc === false ? 'descending' : 'ascending') : null);
        if (sortable && text && text.tabIndex !== 0) {
          text.setAttribute('role', 'button');
          text.tabIndex = 0;
          text.addEventListener('keydown', press);
        }
      }
    }
    for (const row of all('.slick-footerrow-columns')) {
      const cells = row.querySelectorAll<HTMLElement>('.slick-footerrow-column');
      set(row, 'role', row.firstChild && 'row');
      for (const cell of cells) {
        set(cell, 'role', cellByCell ? 'gridcell' : 'cell');
        const place = columnsOf(cell.className);
        if (place) set(cell, 'aria-colindex', place.first + 1);
      }
    }
  }

  let shape = '';
  function describeRows(): void {
    const { total, before } = rowsOf(grid.getData() as GridView, grid.getDataLength());
    const footer = grid.getOptions().showFooterRow ? 1 : 0;
    set(container, 'aria-rowcount', total < 0 ? -1 : total + headRows + footer);
    set(container, 'aria-colcount', grid.getColumns().length);
    for (const row of all('.slick-footerrow-columns[role]')) set(row, 'aria-rowindex', total < 0 ? null : total + headRows + footer);
    const selected = grid.getSelectionModel() ? new Set(grid.getSelectedRows()) : null;
    /* Rows that were described already are left alone while the page scrolls, unless their numbers changed. */
    const now = `${before}/${headRows}`;
    const again = now !== shape;
    shape = now;
    for (const canvas of canvases)
      for (const row of canvas.querySelectorAll<HTMLElement>(again ? '.slick-row' : '.slick-row:not([role]), .slick-row:has(> .slick-cell:not([role], .sg-fill))')) {
        const index = Number(row.dataset['row']);
        set(row, 'role', 'row');
        set(row, 'aria-rowindex', before + index + headRows + 1);
        if (selected && cellByCell) set(row, 'aria-selected', String(selected.has(index)));
        for (const cell of row.children) {
          const place = columnsOf(cell.className);
          if (!place) continue;
          set(cell, 'role', cellByCell ? 'gridcell' : 'cell');
          set(cell, 'aria-colindex', place.first + 1);
          set(cell, 'aria-colspan', place.count > 1 ? place.count : null);
        }
        const toggle = row.querySelector<HTMLElement>('.slick-group-toggle');
        if (toggle && !toggle.hasAttribute('role')) {
          toggle.setAttribute('role', 'button');
          toggle.tabIndex = 0;
          toggle.setAttribute('aria-label', toggle.parentElement!.textContent.trim());
          toggle.setAttribute('aria-expanded', String(!toggle.classList.contains('collapsed')));
          toggle.addEventListener('keydown', press);
        }
      }
  }

  /* The grid draws the line of a group again when it is opened or closed, and the arrow that was pressed is gone. */
  function keepToggle(): void {
    if (!focused?.matches('.slick-group-toggle') || focused.isConnected || document.activeElement !== document.body) return;
    container.querySelector<HTMLElement>(`.slick-row[data-row="${focusedRow}"] .slick-group-toggle`)?.focus({ preventScroll: true });
  }

  const observer = new MutationObserver(() => update());
  function update(): void {
    observer.disconnect();
    describeName();
    describeHead();
    describeRows();
    keepToggle();
    moveEntry();
    for (const { nodes, options } of watched) for (const node of nodes) observer.observe(node, options);
  }
  update();

  /* A cell that gets the focus from the Tab key or a screen reader becomes the active one, so that the arrow keys start there. */
  const onFocus = (e: FocusEvent) => {
    const cell = e.target as HTMLElement;
    focused = cell;
    focusedRow = cell.closest<HTMLElement>('.slick-row')?.dataset['row'];
    if (!cellByCell || !cell.classList.contains('slick-cell') || cell === grid.getActiveCellNode()) return;
    const place = columnsOf(cell.className);
    if (place) grid.setActiveCell(rowOf(cell), place.first);
  };
  /* The grid asks for the focus before it knows the clicked cell. An editor or a link that has the focus keeps it. */
  const onClick = () => {
    const now = document.activeElement;
    if (cellByCell && (now === document.body || now?.classList.contains('slick-cell'))) grid.getActiveCellNode()?.focus({ preventScroll: true });
  };
  /* A cell that is taken out of the page keeps its mark, so that its successor gets the focus. The browser tells the loss before it takes the cell out. */
  const onBlur = () => {
    const left = focused;
    if (document.hasFocus()) queueMicrotask(() => { if (focused === left && left?.isConnected) focused = null; });
  };
  container.addEventListener('focusin', onFocus);
  container.addEventListener('focusout', onBlur);
  container.addEventListener('click', onClick);
  grid.onActiveCellChanged.subscribe(moveEntry);
  grid.onSelectedRowsChanged.subscribe(() => { shape = ''; update(); });
  return () => {
    observer.disconnect();
    container.removeEventListener('focusin', onFocus);
    container.removeEventListener('focusout', onBlur);
    container.removeEventListener('click', onClick);
  };
}
