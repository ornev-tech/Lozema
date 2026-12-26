import { expect, test } from 'vitest';
import { radiusOf, shapeAt } from './shapes';

test('the area of a bubble carries its value, not its width', () => {
  expect(radiusOf(400, 400, 24, 3)).toBe(24);
  expect(radiusOf(100, 400, 24, 3)).toBe(12);
  expect(radiusOf(1, 400, 24, 3)).toBe(3);
  expect(radiusOf(-5, 0, 24, 3)).toBe(3);
});

test('each group has a shape of its own', () => {
  expect(new Set([0, 1, 2, 3, 4].map(group => shapeAt(group, 10, 20, 5))).size).toBe(5);
  expect(shapeAt(0, 10.123, 20, 5)).toBe('M10.1 20.0m-5 0a5 5 0 1 0 10 0a5 5 0 1 0 -10 0z');
});
