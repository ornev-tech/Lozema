import { flag as shared } from '@lozema/core/icons';
import { expect, test } from 'vitest';
import { flag } from './icons';
import { defineStatuses } from './statuses';

const statuses = defineStatuses([
  { id: 'new', name: { ar: 'جديد', en: 'New' }, tone: 'info', icon: 'plus' },
  { id: '2', name: { ar: 'قيد العمل', en: 'In work' }, icon: 'edit' },
  { id: '1', name: 'تم', tone: 'success', icon: 'check' },
]);

test('the order is that of the list, also for ids that look like numbers', () => {
  expect(statuses.options('en')).toEqual([{ value: 'new', text: 'New' }, { value: '2', text: 'In work' }, { value: '1', text: 'تم' }]);
  expect(['1', 'gone', 'new', '2'].toSorted(statuses.compare)).toEqual(['new', '2', '1', 'gone']);
});

test('names follow the language, and an unknown value stands as it is', () => {
  expect(statuses.nameOf('new', 'ar')).toBe('جديد');
  expect(statuses.nameOf('gone', 'ar')).toBe('gone');
  expect(statuses.nameOf('constructor', 'en')).toBe('constructor');
  expect(statuses.find('gone')).toBeUndefined();
});

test('two states with one id are a mistake of the module', () => {
  expect(() => defineStatuses([{ id: 'a', name: 'A', icon: 'check' }, { id: 'a', name: 'B', icon: 'check' }])).toThrow('same id');
});

test('the flag is the one of the icon library', () => {
  expect(flag).toEqual(shared);
});
