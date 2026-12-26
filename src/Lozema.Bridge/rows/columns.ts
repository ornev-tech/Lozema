import type { List } from './framework.ts';

/* The parts of the framework's columns that this file uses. */
interface Column { id?: string; field?: string; name?: string; width?: number; minWidth?: number; maxWidth?: number; visible?: boolean; frozen?: boolean | 'start' | 'end'; togglable?: boolean }
interface ColumnsGrid {
  getAllColumns(): Column[];
  getColumns(): Column[];
  getContainerNode(): HTMLElement;
  reorderColumns(ids: string[], options: { notify?: boolean; setVisible?: string[] }): void;
  setColumns(columns: Column[]): void;
  invalidate(): void;
}
interface KeptList extends List { persistSettings(): void }
const STEP = 20;
const NARROWEST = 48;
const gridOf = (list: List) => list.slickGrid as ColumnsGrid;
/** The boxes and buttons at the start and the end of a row belong to no field. They are neither chosen nor moved. */
const isOwn = (column: Column) => !column.field;

export interface ArrangedColumn {
  id: string;
  title: string;
  isShown: boolean;
  /** In place at the start, or at the end, while the others scroll. */
  isPinned: boolean | 'end';
  /** `togglable: false` in the column: the name of the record always stays. */
  isFixed: boolean;
  /** In pixels. */
  width?: number | undefined;
}

/** The columns as they stand now, with the hidden ones, for `ColumnChooser` of `@lozema/react/grid-panels`. */
export const arrangedColumns = (list: List): ArrangedColumn[] => gridOf(list).getAllColumns().filter(column => !isOwn(column))
  .map(({ id, name, visible, frozen, togglable, width }) => ({ id: id!, title: name ?? id!, isShown: visible !== false, isPinned: frozen === 'end' ? 'end' : Boolean(frozen), isFixed: togglable === false, width }));

/** Shows these columns in this order and keeps that for the person. A `width` is taken where there is one. `isPinned` is `true` for the start of the row and `'end'` for its end. Pinning needs a layout of the grid that can do it; `ListGrid` with a `layout` has it. */
export function arrangeColumns(list: List, columns: readonly (Pick<ArrangedColumn, 'id' | 'isShown' | 'width'> & { isPinned?: boolean | 'start' | 'end' | undefined })[]): void {
  const grid = gridOf(list);
  const all = grid.getAllColumns();
  const wanted = new Map(columns.map(one => [one.id, one]));
  const placeOf = (isPinned: boolean | 'start' | 'end' | undefined) => (isPinned === 'end' ? 'end' : isPinned ? 'start' : undefined);
  const isUsed = (place: 'start' | 'end') => columns.some(one => one.isShown && placeOf(one.isPinned) === place);
  const firstField = all.findIndex(column => !isOwn(column));
  const [before, after] = [all.filter((column, at) => isOwn(column) && at < firstField), all.filter((column, at) => isOwn(column) && at > firstField)].map(own => own.map(column => column.id!)) as [string[], string[]];
  for (const column of all) {
    /* The boxes at the start of the row stay before the columns that are pinned there, and its buttons behind those that are pinned at the end. */
    const edge = before.includes(column.id!) ? 'start' : 'end';
    const place = isOwn(column) ? (isUsed(edge) ? edge : undefined) : placeOf(wanted.get(column.id!)?.isPinned);
    if (place) column.frozen = place;
    else delete column.frozen;
    const width = wanted.get(column.id!)?.width;
    if (width) column.width = Math.min(column.maxWidth ?? Infinity, Math.max(column.minWidth ?? NARROWEST, width));
  }
  const shown = columns.filter(one => one.isShown || all.find(({ id }) => id === one.id)?.togglable === false);
  grid.reorderColumns([...before, ...columns.map(one => one.id), ...after], { notify: false, setVisible: [...before, ...shown.map(one => one.id), ...after] });
  grid.invalidate();
  letKeysScroll(grid);
  (list as KeptList).persistSettings();
}

/** With pinned columns nothing in the part that scrolls may take the focus, so that part takes it itself, and the arrow keys scroll it. */
function letKeysScroll(grid: ColumnsGrid): void {
  const isPinned = grid.getColumns().some(column => column.frozen);
  for (const part of grid.getContainerNode().querySelectorAll<HTMLElement>('.slick-viewport.sg-body'))
    if (isPinned && part.classList.contains('sg-main')) part.tabIndex = 0;
    else if (part.tabIndex === 0) part.tabIndex = -1;
}

/** Makes a column wider or narrower, as dragging the edge of its header does, and returns the new width in pixels. */
export function widenColumn(list: List, id: string, step: -1 | 1): number {
  const grid = gridOf(list);
  const column = grid.getAllColumns().find(one => one.id === id);
  if (!column) return 0;
  const { width = 0, minWidth = NARROWEST, maxWidth = Infinity } = column;
  column.width = Math.min(maxWidth, Math.max(minWidth, width + step * STEP));
  if (column.width !== width) {
    /* The same columns, so everything but the widths stays. */
    grid.setColumns(grid.getAllColumns());
    (list as KeptList).persistSettings();
  }
  return column.width;
}
