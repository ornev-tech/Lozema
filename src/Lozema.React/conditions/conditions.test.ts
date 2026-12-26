import { describe, expect, test } from 'vitest';
import { describeCondition, firstValue, isFilterComplete, operatorsOf, readConditions, toCriteria, type FilterCondition, type FilterField, type FilterGroup } from './conditions';

const fields: FilterField[] = [{ name: 'Name', text: 'Name', type: 'text' }, { name: 'Total', text: 'Total', type: 'number' }, { name: 'Date', text: 'Date', type: 'date' }, { name: 'Status', text: 'Status', type: 'choice', items: [{ value: 1, text: 'New' }, { value: 2, text: 'Paid' }] }, { name: 'IsPaid', text: 'Paid', type: 'yesNo' }];
const all = (...rules: FilterGroup['rules']): FilterGroup => ({ match: 'all', rules });
const one = (field: string, operator: FilterCondition['operator'], value: FilterCondition['value'] = null) => toCriteria(all({ field, operator, value }), fields);

describe('conditions become criteria of the framework', () => {
  test('texts, with the signs of a pattern searched as themselves', () => {
    expect(one('Name', 'contains', ' Noor ')).toEqual([['Name'], 'like', '%Noor%']);
    expect(one('Name', 'starts', '50%_[!')).toEqual([['Name'], 'like', '50!%!_![!!%', '!']);
    expect(one('Name', 'ends', '50%')).toEqual([['Name'], 'like', '%50!%', '!']);
    expect(one('Name', 'without', 'x')).toEqual([[['Name'], 'not like', '%x%'], 'or', ['is null', ['Name']]]);
    expect(one('Name', 'empty')).toEqual([['is null', ['Name']], 'or', [['Name'], '=', '']]);
  });
  test('a day is everything from its start to the next one, also at the end of a year', () => {
    expect(one('Date', 'on', '2026-12-31')).toEqual([[['Date'], '>=', '2026-12-31'], 'and', [['Date'], '<', '2027-01-01']]);
    expect(one('Date', 'after', '2028-02-28')).toEqual([['Date'], '>=', '2028-02-29']);
    expect(one('Date', 'between', ['2026-12-01', '2026-12-22'])).toEqual([[['Date'], '>=', '2026-12-01'], 'and', [['Date'], '<', '2026-12-23']]);
  });
  test('numbers, choices, yes and no', () => {
    expect(one('Total', 'between', [0, 5])).toEqual([[['Total'], '>=', 0], 'and', [['Total'], '<=', 5]]);
    expect(one('Status', 'oneOf', [1, 2])).toEqual([['Status'], 'in', [[1, 2]]]);
    expect(one('IsPaid', 'is', false)).toEqual([['IsPaid'], '=', false]);
  });
  test('groups keep their own rule', () => {
    const paid: FilterCondition = { field: 'IsPaid', operator: 'is', value: true };
    const large: FilterCondition = { field: 'Total', operator: 'more', value: 9 };
    expect(toCriteria(all(paid, { match: 'any', rules: [paid, large] }), fields)).toEqual([[['IsPaid'], '=', true], 'and', [[['IsPaid'], '=', true], 'or', [['Total'], '>', 9]]]);
    expect(toCriteria(all(), fields)).toBeNull();
  });
  test('an incomplete filter is refused, because without that condition it would show other records', () => {
    for (const [operator, value] of [['contains', ' '], ['is', null], ['between', [5, null]], ['between', [5, 1]], ['oneOf', []]] as const) {
      const filter = all({ field: 'Total', operator, value });
      expect(isFilterComplete(filter)).toBe(false);
      expect(() => toCriteria(filter, fields)).toThrow();
    }
    expect(isFilterComplete(all({ match: 'any', rules: [] }))).toBe(false);
    expect(() => one('Password', 'filled')).toThrow('Password');
  });
});

describe('a condition in words', () => {
  const say = (language: 'ar' | 'en', field: string, operator: FilterCondition['operator'], value: FilterCondition['value'] = null) => describeCondition({ field, operator, value }, fields, { language }).replace(/[\u2068\u2069]/g, '');
  test('both languages', () => {
    expect(say('en', 'Name', 'contains', ' Noor ')).toBe('Name contains “Noor”');
    expect(say('ar', 'Name', 'ends', 'نور')).toBe('Name ينتهي بـ «نور»');
    expect(say('en', 'Total', 'between', [1000, 2500.5])).toBe('Total is between 1,000 and 2,500.5');
    expect(say('ar', 'Date', 'between', ['2026-12-01', '2026-12-22'])).toBe('Date بين 01/12/2026 و22/12/2026');
    expect(say('en', 'Status', 'noneOf', [1, 2])).toBe('Status is none of New, Paid');
    expect(say('ar', 'IsPaid', 'is', false)).toBe('Paid: لا');
    expect(say('en', 'Date', 'empty')).toBe('Date is empty');
  });
  test('a text with the sign for a gap is not filled in again', () => {
    expect(say('en', 'Name', 'is', '#5 # $&')).toBe('Name is “#5 # $&”');
  });
  test('every comparison of every kind has a sentence without a gap', () => {
    for (const language of ['ar', 'en'] as const) for (const { name, type } of fields) for (const operator of operatorsOf[type]) {
      const first = firstValue(type, operator);
      const value = operator === 'between' ? (type === 'date' ? ['2026-01-01', '2026-01-02'] : [1, 2]) : Array.isArray(first) ? [1] : type === 'text' ? 'x' : type === 'date' ? '2026-01-01' : type === 'yesNo' ? true : 1;
      expect(say(language, name, operator, value)).not.toMatch(/#|undefined|NaN|null| {2}/);
    }
  });
  test('a field that is not in the list is refused', () => {
    expect(() => say('en', 'Password', 'filled')).toThrow('Password');
  });
});

describe('conditions that were saved', () => {
  const known: FilterField[] = [
    { name: 'Name', text: 'Name', type: 'text' }, { name: 'Total', text: 'Total', type: 'number' }, { name: 'Date', text: 'Date', type: 'date' },
    { name: 'Status', text: 'Status', type: 'choice', items: [{ value: 'new', text: 'New' }] }, { name: 'Paid', text: 'Paid', type: 'yesNo' },
  ];
  test('come back as they were', () => {
    const saved: FilterCondition[] = [
      { field: 'Name', operator: 'without', value: 'Noor' }, { field: 'Total', operator: 'between', value: [1, 5] }, { field: 'Date', operator: 'after', value: '2026-12-22' },
      { field: 'Status', operator: 'noneOf', value: ['new'] }, { field: 'Paid', operator: 'is', value: false }, { field: 'Name', operator: 'empty', value: null },
    ];
    expect(readConditions(JSON.stringify(saved), known)).toEqual(saved);
    expect(readConditions(saved, known)).toEqual(saved);
  });
  test('lose what is broken or no longer offered', () => {
    for (const saved of ['{', 'null', '3', [null], [{ field: 'Gone', operator: 'is', value: 'a' }], [{ field: 'Name', operator: 'more', value: 'a' }], [{ field: 'Name', operator: 'is', value: 3 }], [{ field: 'Total', operator: 'is', value: '3' }], [{ field: 'Total', operator: 'between', value: [1] }], [{ field: 'Total', operator: 'between', value: [5, 1] }], [{ field: 'Date', operator: 'on', value: '2026-99-99' }], [{ field: 'Status', operator: 'oneOf', value: ['old'] }], [{ field: 'Status', operator: 'oneOf', value: 'new' }], [{ field: 'Name', operator: 'is' }]])
      expect(readConditions(saved, known), JSON.stringify(saved)).toEqual([]);
  });
});
