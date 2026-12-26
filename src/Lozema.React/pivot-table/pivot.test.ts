import { expect, test } from 'vitest';
import { makePivot, pivotCsv, type PivotField } from './pivot';

const fields: PivotField[] = [
  { id: 'status', title: 'Status', kind: 'group', options: [{ value: 'new', text: 'New' }, { value: 'done', text: 'Done' }] },
  { id: 'city', title: 'City', kind: 'group' },
  { id: 'total', title: 'Total', kind: 'number' },
];
const records = [
  { status: 'done', city: 'Cairo', total: 0.1 },
  { status: 'done', city: 'Cairo', total: 0.2 },
  { status: 'new', city: '=Giza', total: 5 },
  { status: 'done', city: null, total: null },
];
const compare = (a: string, b: string) => a.localeCompare(b);

test('sums stand in the order of the options, and an empty cell is not zero', () => {
  const pivot = makePivot(records, fields, { rows: ['status'], column: 'city', measure: 'total' }, compare);
  expect(pivot.columns.map(column => column.text)).toEqual(['=Giza', 'Cairo', null]);
  expect(pivot.lines.map(({ text, cells, total }) => [text, cells, total])).toEqual([['New', [5, null, null], 5], ['Done', [null, 0.3, 0], 0.3]]);
  expect([pivot.totals, pivot.total]).toEqual([[5, 0.3, 0], 5.3]);
});

test('records are counted, and a second field stands under the first', () => {
  const pivot = makePivot(records, fields, { rows: ['status', 'city'], column: null, measure: null }, compare);
  expect(pivot.total).toBe(4);
  expect(pivot.lines[1]!.lines.map(({ text, total }) => [text, total])).toEqual([['Cairo', 2], [null, 1]]);
});

test('rows that stand for several records are counted as many times', () => {
  const pivot = makePivot([{ status: 'new', orders: 3 }, { status: 'done', orders: 4 }, { status: 'new', orders: 2 }], fields, { rows: ['status'], column: null, measure: null }, compare, 'orders');
  expect([...pivot.lines.map(({ text, total }) => [text, total]), pivot.total]).toEqual([['New', 5], ['Done', 4], 9]);
});

test('the file for a spreadsheet runs no formula', () => {
  const pivot = makePivot(records, fields, { rows: ['city'], column: null, measure: 'total' }, compare);
  expect(pivotCsv(pivot, ['City'], { empty: 'Empty', total: 'Total' })).toBe('\uFEFF"City","Total"\r\n"\'=Giza",5\r\n"Cairo",0.3\r\n"Empty",0\r\n"Total",5.3\r\n');
});
