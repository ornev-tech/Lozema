import { describeGrid } from './accessibility.ts';
import type { Grid, GridClass } from './grid.ts';
import { keepLastRow } from './last-row.ts';
import { keepScrolling } from './own-scroll.ts';
import { printAllRows } from './print.ts';
import { followRowHeight } from './row-height.ts';
import { drawRowsOnce } from './rows-once.ts';

const done = new WeakSet<Grid>();

/** Adapts one grid. A second call for the same grid does nothing. */
export function adaptGrid(grid: Grid): void {
  if (done.has(grid)) return;
  done.add(grid);
  /* Otherwise the grid draws the rows 50 ms after a fast scroll, and the reader sees an empty table until then. */
  grid.setOptions({ forceSyncScrolling: true });
  const undo = [followRowHeight(grid), describeGrid(grid), printAllRows(grid), drawRowsOnce(grid), keepLastRow(grid), keepScrolling(grid)];
  /* A filter can enter the head after the first drawing. Without another measuring the rows reach over the lower edge then, until the window changes. */
  const heads = new ResizeObserver(() => grid.resizeCanvas());
  const box = grid.getContainerNode();
  for (const head of box.querySelectorAll('.slick-header')) heads.observe(head);
  /* The tools around the list have other heights in another theme, and the framework measures only a moment later: until then a strip without rows stood at
     the lower edge. The box itself is not watched, because measuring can change it again. */
  const theme = new MutationObserver(() => grid.resizeCanvas());
  theme.observe(box.ownerDocument.documentElement, { attributes: true, attributeFilter: ['data-lz-theme'] });
  grid.onBeforeDestroy.subscribe(() => {
    heads.disconnect();
    theme.disconnect();
    for (const step of undo) step();
  });
}

/** Adapts every grid that is created from now on, without a change in the pages that create them. */
export function adaptAllGrids(grids: GridClass): void {
  grids.onAfterInit.subscribe((_, { grid }) => adaptGrid(grid));
}

export type { Grid, GridClass } from './grid.ts';
