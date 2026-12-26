import { expect, test } from 'vitest';
import { chooseTo, nextSort, sortRows, type TableColumn } from './sorting';

interface Row { name: string; amount: number | null; at?: Date }
const columns: TableColumn<Row>[] = [
  { id: 'name', title: '', cell: row => row.name, value: row => row.name },
  { id: 'amount', title: '', cell: row => row.amount, value: row => row.amount },
  { id: 'at', title: '', cell: () => '', value: row => row.at },
  { id: 'plain', title: '', cell: () => '' },
];
const rows: Row[] = [{ name: 'item 10', amount: 5, at: new Date(3) }, { name: 'item 9', amount: null }, { name: '', amount: 0, at: new Date(1) }, { name: 'Item 1', amount: 5, at: new Date(2) }];
const names = (column: string, isDown: boolean) => sortRows(rows, { column, isDown }, columns, 'en').map(row => row.name);

test('a press sorts up, the next one down, and the third one gives the usual order back', () => {
  const up = nextSort(null, 'a');
  const down = nextSort(up, 'a');
  expect([up, down, nextSort(down, 'a'), nextSort(down, 'b')]).toEqual([{ column: 'a', isDown: false }, { column: 'a', isDown: true }, null, { column: 'b', isDown: false }]);
});

test('numbers in names count as numbers, and what is empty comes last in both directions', () => {
  expect(names('name', false)).toEqual(['Item 1', 'item 9', 'item 10', '']);
  expect(names('name', true)).toEqual(['item 10', 'item 9', 'Item 1', '']);
  expect(names('amount', false)).toEqual(['', 'item 10', 'Item 1', 'item 9']);
  expect(names('amount', true)).toEqual(['item 10', 'Item 1', '', 'item 9']);
  expect(names('at', false)).toEqual(['', 'Item 1', 'item 10', 'item 9']);
});

test('Arabic names stand in the order of their letters', () => {
  const people = ['يوسف', 'أحمد', 'باسم', 'آمال', 'ابتسام'].map(name => ({ name, amount: null }));
  expect(sortRows(people, { column: 'name', isDown: false }, columns, 'ar').map(row => row.name).at(-1)).toBe('يوسف');
  expect(sortRows(people, { column: 'name', isDown: false }, columns, 'ar').map(row => row.name).indexOf('باسم')).toBe(3);
});

test('without an order, or with a column that has no value, the rows stay as they are', () => {
  expect(sortRows(rows, null, columns, 'ar')).toBe(rows);
  expect(sortRows(rows, { column: 'plain', isDown: false }, columns, 'ar')).toBe(rows);
});

test('Shift chooses or frees everything between two rows', () => {
  const ids = ['a', 'b', 'c', 'd'];
  expect([...chooseTo(ids, new Set(['x']), 'b', 'd', true)]).toEqual(['x', 'b', 'c', 'd']);
  expect([...chooseTo(ids, new Set(ids), 'd', 'b', false)]).toEqual(['a']);
  expect([...chooseTo(ids, new Set(), null, 'c', true)]).toEqual(['c']);
  /* The last row was on another page. */
  expect([...chooseTo(ids, new Set(), 'gone', 'c', true)]).toEqual(['c']);
});
