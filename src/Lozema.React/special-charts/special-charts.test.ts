import { expect, test } from 'vitest';
import { placeFlows } from './flows';
import { categoryAt, pointAt, roundPath } from './polar';
import { divide } from './squares';

const nodes = ['a', 'b', 'c', 'd', 'e'].map(id => ({ id, name: id }));

test('a node stands one column after the last one that flows into it, and is as high as what flows through it', () => {
  const placed = placeFlows(nodes, [{ from: 'a', to: 'b', value: 30 }, { from: 'a', to: 'c', value: 10 }, { from: 'b', to: 'c', value: 20 }, { from: 'c', to: 'd', value: 25 }], 200, 10);
  expect(Object.fromEntries(placed.nodes.map(({ id, column, value }) => [id, [column, value]]))).toEqual({ a: [0, 40], b: [1, 30], c: [2, 30], d: [3, 25] });
  expect(placed.columns).toBe(4);
  const height = new Map(placed.nodes.map(one => [one.id, one.height]));
  expect(height.get('a')! / height.get('d')!).toBeCloseTo(40 / 25);
});

test('bands begin and end inside their nodes and do not lie on each other', () => {
  const placed = placeFlows(nodes, [{ from: 'a', to: 'c', value: 5 }, { from: 'a', to: 'd', value: 15 }, { from: 'b', to: 'c', value: 25 }, { from: 'b', to: 'e', value: 5 }], 300, 12);
  for (const node of placed.nodes) {
    expect(node.top).toBeGreaterThanOrEqual(-0.001);
    expect(node.top + node.height).toBeLessThanOrEqual(300.001);
    for (const [end, y] of [['from', 'fromY'], ['to', 'toY']] as const) {
      const bands = placed.links.filter(link => link[end] === node.id).toSorted((a, b) => a[y] - b[y]);
      let last = node.top;
      for (const band of bands) {
        expect(band[y] - band.thickness / 2).toBeCloseTo(last, 5);
        last = band[y] + band.thickness / 2;
      }
      expect(last).toBeLessThanOrEqual(node.top + node.height + 0.001);
    }
  }
});

test('nodes without a flow are left out, and what cannot be drawn is refused with its name', () => {
  expect(placeFlows(nodes, [{ from: 'a', to: 'b', value: 1 }], 100, 8).nodes.map(node => node.id)).toEqual(['a', 'b']);
  expect(placeFlows(nodes, [], 100, 8)).toEqual({ nodes: [], links: [], columns: 0 });
  expect(() => placeFlows(nodes, [{ from: 'a', to: 'b', value: 1 }, { from: 'b', to: 'a', value: 1 }], 100, 8)).toThrow(/one direction/);
  expect(() => placeFlows(nodes, [{ from: 'a', to: 'x', value: 1 }], 100, 8)).toThrow(/no node/);
  expect(() => placeFlows(nodes, [{ from: 'a', to: 'b', value: 0 }], 100, 8)).toThrow(/more than zero/);
});

test('a box is divided without a gap, by share, and close to squares', () => {
  const values = [6, 6, 4, 3, 2, 2, 1];
  const boxes = divide(values, { x: 0, y: 0, width: 600, height: 400 });
  boxes.forEach((box, at) => {
    expect(box.width * box.height).toBeCloseTo((values[at]! / 24) * 240_000, 3);
    expect(Math.max(box.width / box.height, box.height / box.width)).toBeLessThan(3.2);
    expect(box.x + box.width).toBeLessThanOrEqual(600.001);
    expect(box.y + box.height).toBeLessThanOrEqual(400.001);
  });
  expect(divide([], { x: 0, y: 0, width: 10, height: 10 })).toEqual([]);
  expect(divide([1, 1], { x: 0, y: 0, width: 0, height: 0 })).toHaveLength(2);
});

test('the circle starts at the top and goes with the clock', () => {
  expect(pointAt(0, 10)).toEqual([0, -10]);
  expect(pointAt(0.25, 10)).toEqual([10, 0]);
  expect([[0, -5], [5, 0], [0, 5], [-5, 0]].map(([x, y]) => categoryAt(x!, y!, 4))).toEqual([0, 1, 2, 3]);
  expect(categoryAt(-0.1, -5, 12)).toBe(0);
});

test('a missing value opens the line and is never drawn as zero', () => {
  expect(roundPath([10, 10, 10, 10])).toBe('M0 -10L10 0L0 10L-10 0Z');
  expect(roundPath([10, null, 10, 10])).toBe('M0 10L-10 0M-10 0L0 -10');
  expect(roundPath([10, null, null, null])).toBe('M0 -10h0');
});
