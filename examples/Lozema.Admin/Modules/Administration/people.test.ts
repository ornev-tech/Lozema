import { expect, test } from 'vitest';
import { accountChanges, isChanged, NEW_PERSON, NO_FILTERS, personFields, readFilters, sameRights, toRequest, writeFilters } from './people.ts';
import { readTyped, toStored } from '../Shared/words.ts';

const sara = { ...NEW_PERSON, Username: 'sara', DisplayName: 'سارة', Roles: [1, 2], Rights: { 'Orders:View': true } };

test('only what differs is sent, and an empty password is no new one', () => {
  expect(accountChanges(sara, { ...sara, DisplayName: ' سارة ' }, false)).toBeNull();
  expect(accountChanges(sara, { ...sara, Email: 'sara@example.com', IsActive: false }, false)).toEqual({ Email: 'sara@example.com', IsActive: 0 });
  expect(accountChanges(NEW_PERSON, { ...sara, Password: 'x' }, true)).toEqual({ Username: 'sara', DisplayName: 'سارة', Email: '', Password: 'x' });
});

test('the order of roles is no change, a refused right is one', () => {
  expect(isChanged(sara, { ...sara, Roles: [2, 1] })).toBe(false);
  expect(isChanged(sara, { ...sara, Roles: [2] })).toBe(true);
  expect(sameRights({ a: true }, { a: false })).toBe(false);
  expect(isChanged(sara, { ...sara, Rights: { 'Orders:View': false } })).toBe(true);
});

test('filters come back from the address, and unknown values are none', () => {
  const all = { ...NO_FILTERS, q: 'sara', role: '3', status: 'off' };
  expect(readFilters(writeFilters(all))).toEqual(all);
  expect(readFilters('?role=x&status=y')).toEqual(NO_FILTERS);
  expect(toRequest({ ...all, asked: { text: 'sara', filters: [] } }, 'UTC')).toEqual({ ContainsText: 'sara', EqualityFilter: { IsActive: 0 }, RoleId: 3 });
});

test('a typed condition reaches the server with its keys, and a view keeps it in no language', () => {
  const fields = personFields(field => ({ IsActive: 'الحالة', HasSecondFactor: 'الدخول بخطوتين' })[field] ?? field, key => ({ Active: 'نشط', Off: 'موقوف', On: 'مفعّل', NotOn: 'غير مفعّل' })[key]!);
  const { q, asked } = readTyped('سارة الحالة:نشط الدخول بخطوتين:غير مفعّل', fields);
  expect(toRequest({ ...NO_FILTERS, q, asked }, 'UTC')).toEqual({ ContainsText: 'سارة', EqualityFilter: {}, RoleId: null, Criteria: [[['IsActive'], 'in', [[1]]], 'and', [['HasSecondFactor'], 'in', [[false]]]] });
  const stored = toStored(`?${new URLSearchParams({ q, status: 'active' })}`, fields);
  expect(new URLSearchParams(stored).get('q')).toBe('IsActive:1 HasSecondFactor:false سارة');
  expect(new URLSearchParams(stored).get('status')).toBe('active');
  expect(readTyped('IsActive:1 HasSecondFactor:false سارة', fields).asked).toEqual(asked);
});
