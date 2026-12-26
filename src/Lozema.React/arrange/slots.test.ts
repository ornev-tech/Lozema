import { expect, test } from 'vitest';
import { arranged, freePlace, nearest } from './slots';

const items = (text: string) => text.split(' ').map(one => ({ id: one.replace('!', ''), fixed: one.endsWith('!') }));

test('an item goes to the place that was asked for', () => {
  expect(arranged(items('a b c d'), 'a', 2)).toEqual(['b', 'c', 'a', 'd']);
  expect(arranged(items('a b c d'), 'd', 0)).toEqual(['d', 'a', 'b', 'c']);
  expect(arranged(items('a b c d'), 'b', 1)).toEqual(['a', 'b', 'c', 'd']);
});

test('what is fixed stays where it is', () => {
  expect(arranged(items('a! b c d'), 'd', 1)).toEqual(['a', 'd', 'b', 'c']);
  expect(arranged(items('a b! c d'), 'a', 2)).toEqual(['c', 'b', 'a', 'd']);
  expect(arranged(items('a b! c d'), 'd', 0)).toEqual(['d', 'b', 'a', 'c']);
});

test('a step passes over what is fixed, and ends at the edge', () => {
  expect(freePlace([false, true, false], 0, 1)).toBe(2);
  expect(freePlace([true, false, false], 1, 0)).toBeNull();
  expect(freePlace([false, false], 1, 2)).toBeNull();
  expect(freePlace([false, false, true], 0, 2)).toBeNull();
});

test('the nearest place in a grid', () => {
  const slots = [{ x: 50, y: 50 }, { x: 150, y: 50 }, { x: 50, y: 150 }];
  expect(nearest(slots, { x: 140, y: 70 })).toBe(1);
  expect(nearest(slots, { x: 60, y: 400 })).toBe(2);
});
