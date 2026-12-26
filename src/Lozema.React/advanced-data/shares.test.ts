import { expect, test } from 'vitest';
import { ringPath, sharesOf } from './shares';

const part = (id: string, value: number) => ({ id, name: id, value });

test('shares add up and begin where the one before ends', () => {
  expect(sharesOf([part('a', 3), part('b', 1), part('c', 0)]).map(({ share, from }) => [share, from])).toEqual([[0.75, 0], [0.25, 0.75], [0, 1]]);
  expect(sharesOf([part('a', 0)]).map(one => one.share)).toEqual([0]);
});

test('too many parts and parts below zero are refused', () => {
  expect(() => sharesOf(Array.from({ length: 7 }, (_, at) => part(String(at), 1)))).toThrow('at most 6 parts');
  expect(() => sharesOf([part('returns', -4)])).toThrow('"returns" is -4');
  expect(() => sharesOf([part('unknown', Number.NaN)])).toThrow('"unknown"');
});

test('a ring runs with the clock from the top, and a whole one is still drawn', () => {
  expect(ringPath(0, 0.25, 50, 50, 25)).toBe('M50.00 0.00A50 50 0 0 1 100.00 50.00L75.00 50.00A25 25 0 0 0 50.00 25.00Z');
  expect(ringPath(0, 0.75, 50, 50, 25)).toContain('A50 50 0 1 1 0.00 50.00');
  expect(ringPath(0, 1, 50, 50, 25).match(/M/g)).toHaveLength(2);
});
