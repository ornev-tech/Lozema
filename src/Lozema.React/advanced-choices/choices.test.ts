import { describe, expect, test } from 'vitest';
import { found, leavesOf, pathOf, rowsOf } from './tree';

describe('trees', () => {
  const tree = [{ value: 'a', text: 'أثاث', items: [{ value: 'b', text: 'كراسي', items: [{ value: 'c', text: 'شبكي' }, { value: 'd', text: 'جلد' }] }, { value: 'e', text: 'قديم', disabled: true }] }, { value: 'f', text: 'هدايا' }];
  test('path, lowest items and rows', () => {
    expect(pathOf(tree, 'd').map(item => item.value)).toEqual(['a', 'b', 'd']);
    expect(leavesOf(tree[0]!)).toEqual(['c', 'd']);
    expect(rowsOf(tree, new Set(['a'])).map(row => [row.item.value, row.level, row.position, row.size])).toEqual([['a', 1, 1, 2], ['b', 2, 1, 2], ['e', 2, 2, 2], ['f', 1, 2, 2]]);
  });
  test('a search keeps the way to what it finds, and what is below it', () => {
    expect(found(tree, 'جلد').open).toEqual(['b', 'a']);
    expect(rowsOf(found(tree, 'جلد').items, new Set(['a', 'b'])).map(row => row.item.value)).toEqual(['a', 'b', 'd']);
    expect(rowsOf(found(tree, 'كراسى').items, new Set(['a', 'b'])).map(row => row.item.value)).toEqual(['a', 'b', 'c', 'd']);
    expect(found(tree, 'xyz').items).toEqual([]);
  });
});
