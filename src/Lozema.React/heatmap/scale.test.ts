import { expect, test } from 'vitest';
import { levelOf, scaleOf } from './scale';

test('the tones share the way from the least to the largest number', () => {
  const scale = scaleOf([0, 100, null, 40]);
  expect(scale).toEqual({ low: 0, high: 100 });
  expect([0, 19, 20, 59, 60, 99, 100].map(value => levelOf(value, scale))).toEqual([1, 1, 2, 3, 4, 5, 5]);
});

test('numbers below zero, equal numbers and none at all', () => {
  expect([-10, 0, 10].map(value => levelOf(value, scaleOf([-10, 10])))).toEqual([1, 3, 5]);
  expect(levelOf(7, scaleOf([7, 7]))).toBe(1);
  expect(scaleOf([null])).toEqual({ low: 0, high: 0 });
});

test('own ends hold numbers that lie beyond them', () => {
  const scale = scaleOf([5, 500], 10, 60);
  expect([5, 10, 60, 500].map(value => levelOf(value, scale))).toEqual([1, 1, 5, 5]);
});
