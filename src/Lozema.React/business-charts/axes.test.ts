import { describe, expect, test } from 'vitest';
import { aligned, ticksOf } from './axes';

describe('two axes in one chart', () => {
  test('have the same number of steps, and their zeros at the same height', () => {
    const [first, second] = aligned(ticksOf([120, 380]), ticksOf([3, 7]));
    expect(first).toEqual([0, 100, 200, 300, 400]);
    expect(second).toEqual([0, 2, 4, 6, 8]);
    const [amounts, shares] = aligned(ticksOf([-40, 80]), ticksOf([0.1, 0.3]));
    expect(amounts.length).toBe(shares.length);
    expect(amounts.indexOf(0)).toBe(shares.indexOf(0));
    expect(shares[0]).toBeLessThan(0);
  });
  test('every value lies on its axis', () => {
    for (const [one, two] of [[[1, 9], [1000, 1001]], [[-5, -1], [2, 3]], [[0.001, 0.0042], [-900, 12]], [[0], [5]]] as const) {
      const both = aligned(ticksOf(one), ticksOf(two));
      for (const [at, values] of [one, two].entries()) {
        expect(both[at]![0]).toBeLessThanOrEqual(Math.min(...values));
        expect(both[at]!.at(-1)).toBeGreaterThanOrEqual(Math.max(...values));
      }
      expect(both[0].length).toBe(both[1].length);
    }
  });
  test('an axis starts near its values only when it was asked to', () => {
    expect(ticksOf([96, 99])[0]).toBe(0);
    expect(ticksOf([96, 99], true)).toEqual([96, 97, 98, 99]);
    expect(ticksOf([50, 50], true).length).toBeGreaterThan(1);
    const [first, second] = aligned(ticksOf([0, 400]), ticksOf([96, 99], true));
    expect(first.length).toBe(second.length);
    expect(second[0]).toBe(96);
  });
});
