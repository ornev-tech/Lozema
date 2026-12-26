import { expect, test } from 'vitest';
import { NEW_HOLD, scopeOf, toRequest, type Hold } from './holds.ts';

const say = (key: string, value = '') => `${key}:${value}`;
const scope = (hold: Partial<Hold>) => scopeOf({ Id: 1, Reason: 'x', PlacedDate: '', ...hold }, { 'Sales.Product': 'Product' }, say, { language: 'en' }, 'Asia/Riyadh');

test('the days of a hold are those of the reader, and the last one is included', () => {
  const sent = toRequest({ ...NEW_HOLD, reason: ' Case 7 ', type: 'Sales.Product', record: ' 12 ', person: '4', from: '2025-01-01', to: '2025-01-31' }, 'Asia/Riyadh');
  expect(sent).toEqual({ Reason: 'Case 7', RecordType: 'Sales.Product', RecordId: '12', UserId: 4, FromTime: '2024-12-31T21:00:00.000Z', ToTime: '2025-01-31T21:00:00.000Z' });
  expect(scope({ RecordType: 'Sales.Product', RecordId: '12', Username: 'sara', FromTime: sent.FromTime!, ToTime: sent.ToTime! })).toEqual(['Product 12', 'ByPerson:sara', 'Since:01/01/2025', 'Until:31/01/2025']);
});

test('a hold without limits covers the whole log, and an unknown type keeps its key', () => {
  expect(toRequest({ ...NEW_HOLD, reason: 'x' }, 'UTC')).toEqual({ Reason: 'x', RecordType: null, RecordId: null, UserId: null, FromTime: null, ToTime: null });
  expect(scope({})).toEqual(['WholeLog:']);
  expect(scope({ RecordType: 'Old.Type' })).toEqual(['Old.Type']);
});
