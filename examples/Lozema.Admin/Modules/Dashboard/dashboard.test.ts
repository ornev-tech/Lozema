import { expect, test } from 'vitest';
import { growth, ordersOf, partNames, readPeriod } from './dashboard.ts';

test('the address decides the period, then the last choice, then the usual one', () => {
  expect([readPeriod('?days=90', '7'), readPeriod('?days=8', '7'), readPeriod('', 'x'), readPeriod('', null)]).toEqual(['90', '7', '30', '30']);
});

test('growth is a share of the period before, and unknown when that was empty', () => {
  expect([growth(150, 100), growth(50, 100), growth(0, 100), growth(10, 0)]).toEqual([0.5, -0.5, -1, null]);
});

test('the link to the orders holds the whole period', () => {
  expect(ordersOf([{ FirstDay: '2026-12-01', LastDay: '2026-12-07', Orders: 1, Total: 5 }, { FirstDay: '2026-12-08', LastDay: '2026-12-09', Orders: 0, Total: 0 }])).toBe('orders?from=2026-12-01&to=2026-12-09');
});

test('a year is named by its months, a shorter period by its days', () => {
  const points = [{ FirstDay: '2026-11-01', LastDay: '2026-11-30', Orders: 1, Total: 5 }, { FirstDay: '2026-12-01', LastDay: '2026-12-23', Orders: 1, Total: 5 }];
  expect([partNames(points, '365', 'ar'), partNames(points, '365', 'en'), partNames(points, '90', 'ar')]).toEqual([['نوفمبر', 'ديسمبر'], ['Nov', 'Dec'], ['2026-11-01', '2026-12-01']]);
});
