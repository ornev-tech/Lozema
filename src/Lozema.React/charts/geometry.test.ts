import { describe, expect, test } from 'vitest';
import { areaPath, columnPath, linePath, scaleFor } from './geometry';

describe('the value axis', () => {
  test('has round numbers that hold every value', () => {
    expect(scaleFor([1200, 9800])).toEqual([0, 2500, 5000, 7500, 10_000]);
    expect(scaleFor([123_456_789])).toEqual([0, 50_000_000, 100_000_000, 150_000_000]);
    expect(scaleFor([0.1, 0.3])).toEqual([0, 0.1, 0.2, 0.3]);
  });
  test('always holds zero, also with amounts below it', () => {
    expect(scaleFor([-300, 500])).toEqual([-400, -200, 0, 200, 400, 600]);
    expect(scaleFor([-10, -5])).toContain(0);
  });
  test('stands when there is nothing or only zero to show', () => {
    for (const values of [[], [0], [0, 0]]) expect(scaleFor(values)).toEqual([0, 0.25, 0.5, 0.75, 1]);
  });
});

test('a missing value is a gap, and a lone value is still drawn', () => {
  expect(linePath([[0, 1], [10, 2], null, [30, 4]])).toBe('M0 1L10 2M30 4h0');
});

test('the area below a line leaves the same gap', () => {
  expect(areaPath(linePath([[0, 1], [10, 2], null, [30, 4], [40, 5]]), 50)).toBe('M0 1L10 2V50H0ZM30 4L40 5V50H30Z');
});

test('a column below zero has its round corners below', () => {
  expect(columnPath(0, 10, 50, 20)).toBe('M0 50V24Q0 20 4 20H6Q10 20 10 24V50Z');
  expect(columnPath(0, 10, 50, 80)).toBe('M0 50V76Q0 80 4 80H6Q10 80 10 76V50Z');
});
