import type { Grid } from './grid.ts';

/**
 * The view tells the grid three times about new rows (their number, their content, the data), and the grid draws all of them each time.
 * This holds the drawing back until the view has finished, so that a list appears in a third of the time.
 */
export function drawRowsOnce(grid: Grid): () => void {
  const view = grid.getData();
  if (Array.isArray(view) || !view.setItems) return () => {};
  const { render } = grid;
  const { setItems } = view;
  let isHeld = false;
  let isAsked = false;
  grid.render = () => {
    if (isHeld) isAsked = true;
    else render.call(grid);
  };
  view.setItems = (...args) => {
    if (isHeld) { setItems.apply(view, args); return; }
    isHeld = true;
    isAsked = false;
    try { setItems.apply(view, args); } finally {
      isHeld = false;
      if (isAsked) grid.render();
    }
  };
  return () => {
    grid.render = render;
    view.setItems = setItems;
  };
}
