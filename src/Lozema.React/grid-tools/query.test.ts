import { expect, test } from 'vitest';
import { readQuery, suggest, writeQuery, type GridField } from './query';

const fields: GridField[] = [
  { id: 'number', title: 'رقم الطلب', other: 'Order number', kind: 'text' },
  { id: 'status', title: 'الحالة', other: 'Status', kind: 'choice', options: [{ value: 'new', text: 'جديد', other: 'New' }, { value: 'work', text: 'قيد التنفيذ', other: 'In progress' }, { value: 'done', text: 'مكتمل', other: 'Done' }] },
  { id: 'total', title: 'الإجمالي', other: 'Total', kind: 'number' },
  { id: 'date', title: 'التاريخ', other: 'Date', kind: 'date' },
];
const read = (query: string) => readQuery(query, fields);

test('words without a condition are a plain search', () => {
  expect(read('  أحمد   علي ')).toEqual({ text: 'أحمد علي', filters: [], problems: [] });
  expect(read('10:30 "Total>5"')).toEqual({ text: '10:30 Total>5', filters: [], problems: [] });
});

test('conditions are read in both languages, with names and values of several words', () => {
  expect(read('أحمد رقم الطلب:110 الحاله: قيد التنفيذ، جديد الإجمالي>=١٬٢٠٠ شحن')).toEqual({
    text: 'أحمد شحن',
    filters: [{ field: 'number', is: 'has', values: ['110'] }, { field: 'status', is: 'oneOf', values: ['work', 'new'] }, { field: 'total', is: 'from', values: ['1200'] }],
    problems: [],
  });
  expect(read('order number="A 7" status:in progress total:100..200.5 date<2026-12-22').filters).toEqual([
    { field: 'number', is: 'is', values: ['A 7'] },
    { field: 'status', is: 'oneOf', values: ['work'] },
    { field: 'total', is: 'between', values: ['100', '200.5'] },
    { field: 'date', is: 'below', values: ['2026-12-22'] },
  ]);
});

test('what cannot be understood is named, and the rest still counts', () => {
  const { problems, filters, text } = read('colour:red total>many status:lost status: number>5 total>3 ahmed');
  expect(problems.map(({ kind, part, field }) => [kind, part, field?.id])).toEqual([['field', 'colour', undefined], ['value', 'many', 'total'], ['value', 'lost', 'status'], ['value', 'number>5', 'status'], ]);
  expect(filters).toEqual([{ field: 'total', is: 'above', values: ['3'] }]);
  expect(text).toBe('ahmed');
  expect(read('total>').problems[0]!.kind).toBe('missing');
  expect(read('الحالة:').problems[0]!.kind).toBe('missing');
});

test('a query that was written is read as the same', () => {
  const query = { text: 'a:b c', filters: [{ field: 'number', is: 'is' as const, values: ['A 7'] }, { field: 'status', is: 'oneOf' as const, values: ['work', 'done'] }, { field: 'total', is: 'between' as const, values: ['-5', '10'] }, { field: 'date', is: 'to' as const, values: ['2026-12-22'] }] };
  expect(read(writeQuery(query, fields))).toEqual({ ...query, problems: [] });
});

test('suggestions follow the caret', () => {
  const next = (before: string) => suggest(before, fields).map(one => one.text);
  expect(next('')).toEqual(fields.map(field => field.title));
  expect(next('أحمد stat')).toEqual(['الحالة']);
  expect(next('الحالة:')).toHaveLength(3);
  expect(next('الحالة:قيد ا')).toEqual(['قيد التنفيذ']);
  expect(next('الحالة:جديد، مك')).toEqual(['مكتمل']);
  expect(next('الحالة:جديد الت')).toEqual(['التاريخ']);
  expect(next('total>10')).toEqual([]);
  expect(next('"الح')).toEqual([]);
  expect(suggest('الحالة:جديد، مك', fields)[0]).toMatchObject({ from: 13, insert: 'مكتمل ' });
});
