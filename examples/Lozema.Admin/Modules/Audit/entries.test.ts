import { expect, test } from 'vitest';
import { daysNeedArchive, fieldName, NO_FILTERS, readFilters, toRequest, valueName, writeFilters, type Names } from './entries.ts';

test('days are those of the reader, both ends included, also when the clocks change', () => {
  const days = { ...NO_FILTERS, from: '2026-12-22', to: '2026-12-22' };
  expect(toRequest(days, 'Asia/Riyadh').Criteria).toEqual([[['Time'], '>=', '2026-12-21T21:00:00.000Z'], 'and', [['Time'], '<', '2026-12-22T21:00:00.000Z']]);
  expect(toRequest({ ...NO_FILTERS, to: '2026-12-31' }, 'America/New_York').Criteria).toEqual([['Time'], '<', '2027-01-01T05:00:00.000Z']);
  /* In Cairo this day starts at 01:00. */
  expect(toRequest({ ...NO_FILTERS, from: '2026-04-24' }, 'Africa/Cairo').Criteria).toEqual([['Time'], '>=', '2026-04-23T22:00:00.000Z']);
});

test('filters work together and come back from the address', () => {
  const all = { ...NO_FILTERS, q: 'كرسي 50%', person: '7', action: 'Update', type: 'Sales.Product', from: '2026-12-01', to: '2026-12-22', archive: 'yes' };
  expect(readFilters(writeFilters(all))).toEqual(all);
  expect(toRequest({ ...all, asked: { text: 'كرسي 50%', filters: [{ field: 'IPAddress', is: 'has', values: ['10.'] }] } }, 'UTC')).toMatchObject({ ContainsText: 'كرسي 50%', EqualityFilter: { UserId: '7', Action: 'Update', RecordType: 'Sales.Product' }, Criteria: [expect.anything(), 'and', [['IPAddress'], 'like', '%10.%']] });
  expect(writeFilters(NO_FILTERS)).toBe('');
  expect(readFilters('?person=x&from=22/12/2026&action=')).toEqual(NO_FILTERS);
});

test('a name comes from the entry, then from the list of values, and an unknown one stays as stored', () => {
  const names: Names = { Actions: {}, Fields: { Rights: 'Permission', Own: 'Added field' }, Rights: { 'Orders:View': 'See orders' }, Types: { 'Sales.Order': { Name: 'Order', Fields: { Status: 'Status' }, Values: { Status: { new: 'New' } } } } };
  const change = { Field: 'Status', Type: 'text', Old: 'new', New: 'gone' } as const;
  expect([valueName(names, 'Sales.Order', change, 'new'), valueName(names, 'Sales.Order', change, 'gone')]).toEqual(['New', null]);
  expect(valueName(names, 'Sales.Product', { Field: 'CategoryId', Type: 'number', Old: 3, New: 4, OldText: 'ورق', NewText: 'Tools' }, 4)).toBe('Tools');
  expect(valueName(names, 'Administration.Role', { Field: 'Rights', Type: 'text', New: 'Orders:View' }, 'Orders:View')).toBe('See orders');
  expect([fieldName(names, 'Sales.Order', 'Status'), fieldName(names, 'Administration.Role', 'Rights'), fieldName(names, 'Old.Type', 'Gone'), fieldName(names, 'Tasks.Task', 'Own:12'), fieldName(names, 'Old.Type', 'Gone:12')]).toEqual(['Status', 'Permission', 'Gone', 'Added field', 'Gone:12']);
});

test('days older than 12 months are looked for in the archive too', () => {
  const now = new Date('2026-12-22T22:30:00Z');
  const needs = (from: string | null, to: string | null, zone = 'Asia/Riyadh') => daysNeedArchive({ from, to }, zone, now);
  /* In Riyadh it is the 23rd already. */
  expect([needs('2025-12-23', null), needs('2025-12-24', null), needs('2025-12-23', null, 'UTC')]).toEqual([true, false, false]);
  expect([needs(null, null), needs(null, '2025-06-01'), needs(null, '2026-12-01'), needs('2021-01-01', '2026-12-01')]).toEqual([false, true, false, true]);
  expect([toRequest(NO_FILTERS, 'UTC').WithArchive, toRequest({ ...NO_FILTERS, archive: 'yes' }, 'UTC').WithArchive, toRequest({ ...NO_FILTERS, from: '2020-01-01' }, 'UTC').WithArchive]).toEqual([false, true, true]);
});
