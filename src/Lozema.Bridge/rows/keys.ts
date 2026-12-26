import { DETAIL, focusCell, gridOf, viewOf, type Item, type List } from './framework.ts';

/** The part of `GridRowSelectionMixin` that this file uses. */
interface Choosing {
  canSelectItem(item: Item): boolean;
  setItemSelected(item: Item, isChosen: boolean): boolean;
}

/** The arrow keys of a list whose cells take the focus. `hear` says whether it has done what the key asks for. Returns how to stop. */
function hearArrows(list: List, hear: (event: KeyboardEvent, active: { row: number; cell: number }) => boolean): () => void {
  const grid = gridOf(list);
  const place = grid.getContainerNode();
  const onKey = (event: KeyboardEvent) => {
    const active = grid.getActiveCell();
    /* In the choice of a total the arrows go through what it offers. */
    if (!active || (event.target as Element).matches('select') || !event.key.startsWith('Arrow') || event.ctrlKey || event.altKey || event.metaKey || grid.getEditorLock().isActive()) return;
    if (!hear(event, active)) return;
    event.preventDefault();
    event.stopPropagation();
  };
  /* Before the framework, which would go on to the next cell. */
  place.addEventListener('keydown', onKey, true);
  return () => place.removeEventListener('keydown', onKey, true);
}

/**
 * With Shift the arrow up and down take the rows with them, from any cell: the row that they leave and the one that they reach are chosen.
 * For a list with boxes, `GridRowSelectionMixin` and `enableCellNavigation: true`. A group and what is open below a row are passed over. Returns how to stop.
 */
export function chooseWithArrows(list: List, selection: unknown): () => void {
  const [grid, view, choosing] = [gridOf(list), viewOf(list), selection as Choosing];
  const canChoose = (item: Item) => !(DETAIL in item) && choosing.canSelectItem(item);
  return hearArrows(list, ({ key, shiftKey, target }, { row, cell }) => {
    const by = key === 'ArrowDown' ? 1 : key === 'ArrowUp' ? -1 : 0;
    if (!shiftKey || !by || !(target as Element).matches('.slick-cell')) return false;
    let next = row + by;
    while (next >= 0 && next < grid.getDataLength() && !canChoose(view.getItem(next)!)) next += by;
    for (const one of [row, next]) {
      const item = view.getItem(one);
      if (item && canChoose(item)) choosing.setItemSelected(item, true);
    }
    if (view.getItem(next)) {
      grid.scrollRowIntoView(next);
      grid.setActiveCell(next, cell);
    }
    focusCell(grid);
    return true;
  });
}

/** For a list with `showTotals` and `enableCellNavigation: true`: the arrow down goes from the last row to the totals below it, the other arrows from total to total and back. The column stays the same. Returns how to stop. */
export function reachTotals(list: List): () => void {
  const [grid, view] = [gridOf(list), viewOf(list)];
  const total = (cell: number) => {
    const column = grid.getColumns()[cell];
    return column ? (grid as unknown as { getFooterRowColumn(id: string): HTMLElement | null }).getFooterRowColumn(column.id) : null;
  };
  const go = (cell: number) => {
    const place = total(cell);
    if (!place) return;
    place.tabIndex = -1;
    place.focus({ preventScroll: true });
  };
  return hearArrows(list, ({ key, shiftKey, target }, { row, cell }) => {
    if (shiftKey) return false;
    if ((target as Element).closest('.slick-footerrow-column')) {
      if (key === 'ArrowUp') focusCell(grid);
      const by = (key === 'ArrowRight' ? 1 : key === 'ArrowLeft' ? -1 : 0) * (getComputedStyle(grid.getContainerNode()).direction === 'rtl' ? -1 : 1);
      if (by && total(cell + by)) {
        /* The cell above goes along, so that the list scrolls to the column. */
        grid.setActiveCell(row, cell + by);
        go(cell + by);
      }
      return true;
    }
    let last = grid.getDataLength() - 1;
    while (last > 0 && DETAIL in (view.getItem(last) ?? {})) last -= 1;
    if (key !== 'ArrowDown' || row < last || !(target as Element).matches('.slick-cell') || !total(cell)) return false;
    go(cell);
    return true;
  });
}
