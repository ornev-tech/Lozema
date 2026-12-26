import { gridOf, viewOf, type Item, type List } from './framework.ts';

export interface RowPress<Row> {
  row: Row;
  /** In the window: where the pointer was, or below the cell when a key opened it. */
  at: { x: number; y: number };
  /** Gives the focus back to the cell. */
  back: () => void;
}

/** Tells of a right press, a long press on a touch screen, or the menu key on a row, for `RowMenu` of `@lozema/react/grid-panels`. With Shift the menu of the browser comes. Returns a function that ends it. */
export function hearRowMenu<Row = Item>(list: List, tell: (press: RowPress<Row>) => void): () => void {
  const container = gridOf(list).getContainerNode();
  const hear = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    const line = target.closest<HTMLElement>('.slick-row');
    const row = line && viewOf(list).getItem(Number(line.dataset['row']));
    /* The line of a group is no record. In a field the browser offers to paste, and a link can be opened in a new tab. */
    if (!row || row['__group'] || event.shiftKey || target.closest('a[href], input, textarea')) return;
    event.preventDefault();
    const cell = target.closest<HTMLElement>('.slick-cell') ?? line;
    const box = cell.getBoundingClientRect();
    /* The menu key has no place of its own. */
    const isKey = event.button !== 2 && (event as PointerEvent).pointerType === '';
    tell({ row: row as Row, at: isKey ? { x: getComputedStyle(cell).direction === 'rtl' ? box.right : box.left, y: box.bottom } : { x: event.clientX, y: event.clientY }, back: () => (cell.tabIndex >= 0 ? cell : target).focus({ preventScroll: true }) });
  };
  container.addEventListener('contextmenu', hear);
  return () => container.removeEventListener('contextmenu', hear);
}
