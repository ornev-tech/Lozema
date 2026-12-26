import { expect, test } from 'vitest';
import { columnsOf, rowsOf } from './accessibility.ts';

test('the place of a cell is the same in both directions', () => {
  expect(columnsOf('slick-cell l2 r4 align-right')).toEqual({ first: 2, count: 3 });
  expect(columnsOf('slick-cell r2 l4 align-right')).toEqual({ first: 2, count: 3 });
  expect(columnsOf('slick-cell l12 r12 active')).toEqual({ first: 12, count: 1 });
  expect(columnsOf('slick-cell sg-fill')).toBeNull();
});

test('row numbers count the pages before this one', () => {
  const view = (info: object, groups: unknown[] = []) => ({ getPagingInfo: () => info, getGrouping: () => groups });
  expect(rowsOf([1, 2, 3], 3)).toEqual({ total: 3, before: 0 });
  expect(rowsOf(view({ rowsPerPage: 100, page: 3, totalCount: 240 }), 40)).toEqual({ total: 240, before: 200 });
  expect(rowsOf(view({ rowsPerPage: 500, actualRowsPerPage: 100, page: 2, totalCount: 240 }), 100)).toEqual({ total: 240, before: 100 });
  expect(rowsOf(view({ rowsPerPage: 100, page: 2, totalCount: null }), 100)).toEqual({ total: -1, before: 100 });
  expect(rowsOf(view({ rowsPerPage: 0 }), 7)).toEqual({ total: 7, before: 0 });
  expect(rowsOf(view({ rowsPerPage: 100, page: 1, totalCount: 24 }, ['customer']), 30)).toEqual({ total: 30, before: 0 });
});
