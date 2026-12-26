/* The parts of the framework that this file uses. */
interface Reaching {
  getScrollContainerX(): HTMLElement;
  getActiveCell(): { row: number; cell: number } | null;
  getDataLength(): number;
  getOptions(): { rtl?: boolean };
  gotoCell(row: number, cell: number): void;
  navigateToRow(row: number): boolean;
  internalScrollColumnIntoView(left: number, right: number): void;
  handleScroll(): void;
  render(): void;
}

/**
 * The keys reach every cell of a list that is wider than its box. The framework scrolls the wrong way from right to left, and with Ctrl+End it goes back
 * to the first column, where the cell of the same column is not drawn any more: both times the focus was lost.
 */
export function reachCells(list: unknown): void {
  const grid = list as Reaching;
  if (grid.getOptions().rtl) {
    grid.internalScrollColumnIntoView = (left, right) => {
      const box = grid.getScrollContainerX();
      const start = Math.abs(box.scrollLeft);
      if (left >= start && right <= start + box.clientWidth) return;
      box.scrollLeft = -(left < start ? left : Math.min(left, right - box.clientWidth));
      grid.handleScroll();
      grid.render();
    };
  }
  const usual = grid.navigateToRow.bind(grid);
  grid.navigateToRow = wanted => {
    const now = grid.getActiveCell();
    if (!now) return usual(wanted);
    const row = Math.max(0, Math.min(wanted, grid.getDataLength() - 1));
    grid.gotoCell(row, now.cell);
    /* A row that is one wide cell has no cell of this column. */
    return grid.getActiveCell()?.row === row || usual(row);
  };
}
