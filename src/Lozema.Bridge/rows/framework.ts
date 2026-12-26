import type { Grid, GridColumn } from '../grid/grid.ts';

/* The parts of the framework's list that this folder uses. Only public members, and the protected ones it offers for views that load their rows in another way. */

interface Event<Args> {
  subscribe(handler: (e: { preventDefault?(): void; stopImmediatePropagation?(): void } & Event<unknown>, args: Args) => void): void;
}
export type Item = Record<string, unknown>;
/** In the empty rows that hold the details of the row above them: the key of that row. */
export const DETAIL = '__detail';

export interface EditedColumn extends GridColumn {
  id: string;
  field: string;
  name?: string;
  editor?: unknown;
}
export interface RowsGrid extends Omit<Grid, 'getColumns' | 'setOptions'> {
  getColumns(): EditedColumn[];
  setOptions(options: { autoHeight?: boolean; editable?: boolean; autoEdit?: boolean; asyncEditorLoading?: boolean; editCommandHandler?: (item: Item, column: EditedColumn, command: EditCommand) => void }): void;
  getDataLength(): number;
  /** Private in the framework, so `keepEditor` leaves everything as it is when it is missing. */
  makeActiveCellNormal?(): void;
  prepareForOptionsChange?(): void;
  getActiveCell(): { row: number; cell: number } | null;
  getEditorLock(): { isActive(): boolean; commitCurrentEdit(): boolean; cancelCurrentEdit(): boolean };
  getViewport(): { top: number; bottom: number };
  setCellCssStyles(key: string, rows: Record<number, Record<string, string>>): void;
  scrollRowIntoView(row: number): void;
  readonly onScroll: Event<unknown>;
  readonly onBeforeCellEditorDestroy: Event<unknown>;
  readonly onKeyDown: Event<{ row: number; cell: number }>;
  readonly onBeforeEditCell: Event<{ item: Item; column: EditedColumn }>;
  readonly onValidationError: Event<{ cellNode: HTMLElement; validationResults: { msg?: string } }>;
}
export interface EditCommand {
  serializedValue: unknown;
  prevSerializedValue: unknown;
}
export interface RowsView {
  rowsPerPage: number;
  populate(): unknown;
  getItems(): Item[];
  getItem(row: number): Item | undefined;
  getItemById(id: unknown): Item | undefined;
  getRowById(id: unknown): number | undefined;
  getIdPropertyName(): string;
  setItems(items: Item[], isNew?: boolean): void;
  updateItem(id: unknown, item: Item): void;
  getPagingInfo(): { totalCount?: number | null; loading?: unknown; error?: string | null };
  readonly onDataLoaded: Event<unknown>;
  readonly onDataChanged: Event<unknown>;
  readonly onRowsChanged: Event<unknown>;
  readonly onRowCountChanged: Event<unknown>;
}
/** A list of the framework, such as `EntityGrid`. */
export interface List {
  readonly domNode: HTMLElement;
  readonly slickGrid: unknown;
  readonly view: unknown;
}
export const gridOf = (list: List) => list.slickGrid as RowsGrid;
export const viewOf = (list: List) => list.view as RowsView;
export const isArabic = (at: Element) => at.closest('[lang]')?.getAttribute('lang')?.startsWith('ar') ?? true;

/** `data-digits="arab"` on `<html>`: the reader has chosen Arabic digits. English always shows Latin ones. */
export const digitsOf = () => (document.documentElement.dataset['digits'] === 'arab' ? 'arab' : 'latn');

/** Does something that draws the rows anew. The active cell is then another element, and gets the focus that the old one had. */
export function keepFocus(grid: RowsGrid, draw: () => void): void {
  const had = grid.getContainerNode().contains(document.activeElement);
  draw();
  if (had) focusCell(grid);
}
export function focusCell(grid: RowsGrid): void {
  const cell = grid.getActiveCellNode();
  if (!cell) return;
  cell.tabIndex = 0;
  cell.focus({ preventScroll: true });
}
/**
 * The grid closes an open cell, and forgets what was typed, whenever it measures itself: when the window changes, or when the keyboard of
 * a phone comes up. The framework also gives it new options then, and that closes the cell too. This keeps the cell open as long as its row
 * is there.
 */
export function keepEditor(grid: RowsGrid): void {
  const { makeActiveCellNormal, prepareForOptionsChange, updateRowCount } = grid;
  if (!makeActiveCellNormal) return;
  let isMeasuring = false;
  const hasRow = () => (grid.getActiveCell()?.row ?? Infinity) < grid.getDataLength();
  grid.makeActiveCellNormal = () => {
    if (!isMeasuring) makeActiveCellNormal.call(grid);
  };
  grid.prepareForOptionsChange = () => {
    if (!hasRow()) prepareForOptionsChange?.call(grid);
  };
  grid.updateRowCount = () => {
    isMeasuring = hasRow();
    try { updateRowCount.call(grid); } finally { isMeasuring = false; }
  };
}
