import { describe, expect, test } from 'vitest';
import { inOrder, isShown, moved } from './look';

const filters = [{ id: 'status', required: true }, { id: 'customer' }, { id: 'city' }, { id: 'total' }];
const ids = (shown: string[]) => inOrder(filters, shown).map(one => one.id);

describe('the filters above a list', () => {
  test('stand as the person put them, with the rest behind them', () => {
    expect(ids(['city', 'status'])).toEqual(['city', 'status', 'customer', 'total']);
  });
  test('a look that was saved before still opens', () => {
    expect(ids(['gone', 'total', 'total'])).toEqual(['status', 'total', 'customer', 'city']);
    expect(ids([])).toEqual(['status', 'customer', 'city', 'total']);
  });
  test('a required one always shows', () => {
    expect(filters.filter(one => isShown(one, ['city'])).map(one => one.id)).toEqual(['status', 'city']);
  });
  test('one step at a time', () => {
    expect(moved(['a', 'b', 'c'], 2, -1)).toEqual(['a', 'c', 'b']);
    expect(moved(['a', 'b', 'c'], 0, 1)).toEqual(['b', 'a', 'c']);
  });
});
