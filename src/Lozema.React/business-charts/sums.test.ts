import { describe, expect, test } from 'vitest';
import { lessOf, levelsOf, type WaterfallStep } from './sums';

const change = (value: number, id = String(value)): WaterfallStep => ({ id, name: id, value });
const total: WaterfallStep = { id: 'total', name: 'Total', total: true };

describe('the steps of a waterfall', () => {
  test('end at the exact sum of their values, with decimals too', () => {
    expect(levelsOf([change(0.1), change(0.2), total]).at(-1)).toEqual({ from: 0, to: 0.3 });
    expect(levelsOf([change(1.005), change(-0.335), change(-0.67), total]).at(-1)).toEqual({ from: 0, to: 0 });
    expect(levelsOf([change(1e-7), change(2e-7), total]).at(-1)?.to).toBe(3e-7);
    expect(levelsOf([change(9_007_199_254.74), change(0.01), total]).at(-1)?.to).toBe(9_007_199_254.75);
    const cents = Array.from({ length: 1000 }, (_, at) => change(((at * 7919) % 100_000) / 100 - 400, String(at)));
    const whole = Array.from({ length: 1000 }, (_, at) => ((at * 7919) % 100_000) - 40_000).reduce((sum, one) => sum + one, 0);
    expect(levelsOf([...cents, total]).at(-1)?.to).toBe(whole / 100);
  });

  test('start where the one before ended, below zero too, and a total changes nothing', () => {
    expect(levelsOf([change(100), change(-140), total, change(15)])).toEqual([{ from: 0, to: 100 }, { from: 100, to: -40 }, { from: 0, to: -40 }, { from: -40, to: -25 }]);
    expect(levelsOf([])).toEqual([]);
  });

  test('a difference is exact', () => {
    expect(lessOf(0.3, 0.1)).toBe(0.2);
    expect(lessOf(-5, 2.5)).toBe(-7.5);
  });
});
