import { expect, test } from 'vitest';
import { toCriteria, type Condition, type FieldKind } from './conditions.ts';

const fields: Record<string, FieldKind> = { Name: 'text', Total: 'number', Day: 'date', Made: 'moment', Status: 'choice' };
const one = (field: string, is: Condition['is'], ...values: string[]) => toCriteria([{ field, is, values }], fields, 'Asia/Riyadh');

test('each kind of condition becomes a filter of the list service', () => {
  expect(one('Total', 'above', '100.5')).toEqual([['Total'], '>', 100.5]);
  expect(one('Total', 'to', '-3')).toEqual([['Total'], '<=', -3]);
  expect(one('Total', 'between', '1', '2')).toEqual([[['Total'], '>=', 1], 'and', [['Total'], '<=', 2]]);
  expect(one('Day', 'is', '2026-12-22')).toEqual([['Day'], '=', '2026-12-22']);
  expect(one('Status', 'oneOf', 'new', 'done')).toEqual([['Status'], 'in', [['new', 'done']]]);
  expect(one('Name', 'has', 'سامي')).toEqual([['Name'], 'like', '%سامي%']);
  expect(one('Name', 'has', '50%_!')).toEqual([['Name'], 'like', '%50!%!_!!%', '!']);
});

test('a day of the reader is all of its moments', () => {
  const [start, end] = ['2026-12-21T21:00:00.000Z', '2026-12-22T21:00:00.000Z'];
  expect(one('Made', 'is', '2026-12-22')).toEqual([[['Made'], '>=', start], 'and', [['Made'], '<', end]]);
  expect(one('Made', 'from', '2026-12-22')).toEqual([['Made'], '>=', start]);
  expect(one('Made', 'above', '2026-12-22')).toEqual([['Made'], '>=', end]);
  expect(one('Made', 'below', '2026-12-22')).toEqual([['Made'], '<', start]);
  expect(one('Made', 'to', '2026-12-22')).toEqual([['Made'], '<', end]);
  expect(one('Made', 'between', '2026-12-21', '2026-12-22')).toEqual([[['Made'], '>=', '2026-12-20T21:00:00.000Z'], 'and', [['Made'], '<', end]]);
});

test('a key goes to the server as a number or as yes and no', () => {
  const key = (...values: string[]) => toCriteria([{ field: 'Key', is: 'oneOf', values }], { Key: 'key' }, 'UTC');
  expect(key('3', '12')).toEqual([['Key'], 'in', [[3, 12]]]);
  expect(key('false')).toEqual([['Key'], 'in', [[false]]]);
});

test('several conditions are all true, none is no filter, and an unknown field is refused', () => {
  expect(toCriteria([{ field: 'Total', is: 'above', values: ['1'] }, { field: 'Status', is: 'oneOf', values: ['new'] }], fields, 'UTC')).toEqual([[['Total'], '>', 1], 'and', [['Status'], 'in', [['new']]]]);
  expect(toCriteria([], fields, 'UTC')).toBeUndefined();
  expect(() => one('constructor', 'is', '1')).toThrow('constructor');
});
