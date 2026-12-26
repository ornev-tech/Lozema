import { expect, test } from 'vitest';
import type { Grid } from './grid.ts';
import { drawRowsOnce } from './rows-once.ts';

/** A view that tells its grid three times about new rows, as that of the framework does. */
function pair() {
  const drawn: unknown[][] = [];
  let rows: unknown[] = [];
  const grid = { render: () => { drawn.push(rows); } };
  const view = { setItems: (items: unknown[]) => { rows = items; for (let i = 0; i < 3; i++) grid.render(); } };
  return { grid: { ...grid, getData: () => view } as unknown as Grid, view, drawn, bind: (real: Grid) => { grid.render = () => { real.render(); }; } };
}

test('new rows are drawn once, when all of them are there', () => {
  const { grid, view, drawn, bind } = pair();
  bind(grid);
  const undo = drawRowsOnce(grid);
  view.setItems([1, 2]);
  expect(drawn).toEqual([[1, 2]]);
  grid.render();
  expect(drawn).toHaveLength(2);
  undo();
  view.setItems([3]);
  expect(drawn).toHaveLength(5);
});

test('a view that fails leaves a grid that still draws', () => {
  const { grid, view, drawn } = pair();
  view.setItems = () => { throw new Error('two rows have one number'); };
  drawRowsOnce(grid);
  expect(() => view.setItems([1])).toThrow('one number');
  grid.render();
  expect(drawn).toHaveLength(1);
});

test('a grid with a plain list stays as it is', () => {
  const render = () => {};
  const grid = { render, getData: () => [1] } as unknown as Grid;
  drawRowsOnce(grid);
  expect(grid.render).toBe(render);
});
