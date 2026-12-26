import { describe, expect, test } from 'vitest';
import { figureOf, figuresOf, ratio } from './summaries.ts';
import { exactSum } from './totals.ts';

describe('numbers about a column', () => {
  test('are added up to the last digit, as an accountant would', () => {
    expect(exactSum([0.1, 0.2])).toBe(0.3);
    expect(exactSum(Array.from({ length: 100_000 }, () => 0.01))).toBe(1000);
    expect(exactSum([1234567.89, -1234567.88])).toBe(0.01);
    expect(exactSum([])).toBe(0);
    /* Beyond what whole numbers can hold, the plain sum is as near as it gets. */
    expect(exactSum([9e15, 0.5, 1e-7])).toBeCloseTo(9e15, -1);
  });
  test('leave out the rows without a value, and say nothing where there is none', () => {
    const values = [10, null, 20, undefined, '', 0];
    expect(['sum', 'average', 'count', 'min', 'max'].map(kind => figureOf(kind as 'sum', values))).toEqual([30, 10, 3, 0, 20]);
    expect(['sum', 'average', 'count', 'min', 'max'].map(kind => figureOf(kind as 'sum', [null]))).toEqual([0, null, 0, null, null]);
  });
  test('know the first and the last date too', () => {
    const dates = ['2026-12-24', '2025-01-31', '2026-02-01'];
    expect([figureOf('min', dates), figureOf('max', dates)]).toEqual(['2025-01-31', '2026-12-24']);
  });
  test('serve own formulas from several columns', () => {
    const get = figuresOf([{ total: 100, lines: 4 }, { total: 50.5, lines: 1 }]);
    expect(ratio(get('sum', 'total'), get('sum', 'lines'))).toBe(30.1);
    expect([ratio(5, 0), ratio(null, 2), ratio(5, null)]).toEqual([null, null, null]);
  });
  test('stay quick with a million rows', () => {
    const rows = Array.from({ length: 1_000_000 }, (_, at) => ({ total: at / 100 }));
    expect(figureOf('sum', rows.map(row => row.total))).toBe(4_999_995_000);
  });
});
