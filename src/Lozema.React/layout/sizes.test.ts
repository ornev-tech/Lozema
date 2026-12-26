import { expect, test } from 'vitest';
import { fit, move, pull, rangeOf, toggle, type Limits } from './sizes';

const free: Limits = { min: 0, max: Infinity, isClosed: false };
const round = (list: readonly number[]) => list.map(one => Math.round(one * 100) / 100);

test('shares stay as they are where the limits allow it, and always fill the room', () => {
  expect(round(fit([30, 70], [free, free], 1000))).toEqual([30, 70]);
  expect(round(fit([1, 1, 2], [free, free, free], 800))).toEqual([25, 25, 50]);
});

test('a panel keeps its least and its largest size, and the others share the rest', () => {
  expect(round(fit([10, 90], [{ ...free, min: 200 }, free], 1000))).toEqual([20, 80]);
  expect(round(fit([50, 50], [{ ...free, max: 300 }, free], 1000))).toEqual([30, 70]);
  expect(round(fit([10, 45, 45], [{ ...free, min: 300 }, free, free], 1000))).toEqual([30, 35, 35]);
  /* One too small and one too large at once. */
  const both = fit([5, 90, 5], [{ ...free, min: 100 }, { ...free, max: 600 }, free], 1000);
  expect(round([both.reduce((a, b) => a + b, 0)])).toEqual([100]);
  expect(both[0]).toBeGreaterThanOrEqual(10);
  expect(both[1]).toBeLessThanOrEqual(60.01);
});

test('where the least sizes do not fit, the panels still fill the room', () => {
  expect(round([fit([50, 50], [{ ...free, min: 400 }, { ...free, min: 400 }], 500).reduce((a, b) => a + b, 0)])).toEqual([100]);
});

test('a closed panel has no room', () => {
  expect(round(fit([30, 30, 40], [free, { ...free, min: 100, isClosed: true }, free], 1000))).toEqual([42.86, 0, 57.14]);
});

test('a bar moves its two neighbours and stops at the limits of both', () => {
  const limits = [{ ...free, min: 100 }, { ...free, min: 200 }, free];
  expect(round(move([40, 40, 20], limits, 0, 50, 1000))).toEqual([50, 30, 20]);
  expect(round(move([40, 40, 20], limits, 0, 0, 1000))).toEqual([10, 70, 20]);
  expect(round(move([40, 40, 20], limits, 0, 99, 1000))).toEqual([60, 20, 20]);
  expect(rangeOf([40, 40, 20], limits, 0, 1000)).toEqual({ low: 10, high: 60 });
});

test('closing gives the room to the neighbour, and opening takes it back', () => {
  const closed = toggle([30, 70], 0, 1, 30);
  expect(closed).toEqual([0, 100]);
  expect(toggle(closed, 0, 1, 30)).toEqual([30, 70]);
});

test('a panel closes when it is pulled under half of its least size, if it may, and opens again', () => {
  const limits = [{ ...free, min: 200 }, { ...free, min: 200 }];
  expect(round(pull([30, 70], limits, [true, false], 0, 12, 1000))).toEqual([20, 80]);
  expect(round(pull([30, 70], limits, [true, false], 0, 9, 1000))).toEqual([0, 100]);
  expect(round(pull([30, 70], limits, [false, false], 0, 0, 1000))).toEqual([20, 80]);
  expect(round(pull([30, 70], limits, [false, true], 0, 95, 1000))).toEqual([100, 0]);
  expect(round(pull([0, 100], limits, [true, false], 0, 4, 1000))).toEqual([0, 100]);
  expect(round(pull([0, 100], limits, [true, false], 0, 25, 1000))).toEqual([25, 75]);
});
