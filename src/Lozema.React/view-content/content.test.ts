import { describe, expect, test } from 'vitest';
import type { FilterField } from '../conditions/conditions';
import { readViewContent, writeViewContent, type ViewContent } from './content';

const fields: FilterField[] = [{ name: 'Total', text: 'Total', type: 'number' }, { name: 'Payment', text: 'Payment', type: 'choice', items: [{ value: 'cash', text: 'Cash' }] }];
const whole: ViewContent = {
  query: 'نورة total>100',
  filters: [{ field: 'Total', operator: 'more', value: 100 }, { field: 'Payment', operator: 'noneOf', value: ['cash'] }],
  dates: { period: { kind: 'last', count: 30, unit: 'day' } },
  values: { status: 'new' },
  shown: ['period', 'Total'],
  sort: ['Total desc', 'OrderId'],
  groups: ['Status'],
  columns: [{ id: 'OrderId', isShown: true, width: 150, isPinned: 'start' }, { id: 'Total', isShown: false }],
};
const all = { columns: ['OrderId', 'Total', 'Status'], fields, filters: ['period', 'status', 'Total'] };

describe('what a saved view holds', () => {
  test('everything comes back, and the same content is always the same text', () => {
    const saved = writeViewContent(whole);
    expect(readViewContent(saved, all)).toEqual({ content: whole, isPartial: false });
    expect(JSON.parse(saved)).toMatchObject({ version: 1 });
    expect(writeViewContent({ values: { b: '2', a: '1' } })).toBe(writeViewContent({ values: { a: '1', b: '2' }, query: '', filters: [], dates: {}, sort: [], groups: [] }));
    /* No filter above the list is something else than the usual ones. */
    expect(readViewContent(writeViewContent({ shown: [] })).content).toEqual({ shown: [] });
  });

  test('what this person may not see is left out, and that is said', () => {
    const saved = writeViewContent(whole);
    expect(readViewContent(saved, { columns: ['OrderId', 'Status'], fields: [fields[1]!], filters: ['period', 'status'] })).toEqual({
      content: { ...whole, filters: [whole.filters![1]], shown: ['period'], sort: ['OrderId'], columns: [whole.columns![0]] }, isPartial: true,
    });
    /* A column that is gone changes no record. */
    expect(readViewContent(writeViewContent({ columns: whole.columns }), { columns: ['Total'] }).isPartial).toBe(false);
    /* Conditions without the fields of the page are none. */
    expect(readViewContent(saved, { ...all, fields: undefined })).toMatchObject({ content: { filters: [] }, isPartial: true });
  });

  test('what was saved before the versions is read by the page', () => {
    const old = (saved: string): ViewContent => ({ query: new URLSearchParams(saved).get('q') ?? '', sort: ['Cost desc'] });
    expect(readViewContent('q=total%3E100', { columns: ['Total'], old })).toEqual({ content: { query: 'total>100', sort: [] }, isPartial: true });
    expect(readViewContent('q=total%3E100')).toEqual({ content: {}, isPartial: false });
  });

  test.each(['', 'null', '[]', '{}', '{', '7', '{"version":2,"query":"x"}'])('%s is an empty view', saved => {
    expect(readViewContent(saved, all)).toEqual({ content: {}, isPartial: false });
  });

  test('broken parts are left out one by one', () => {
    const saved = JSON.stringify({ version: 1, query: 7, filters: 'x', dates: { period: { kind: 'last', count: -1, unit: 'day' } }, values: { status: 4 }, sort: ['Total up', null], groups: {}, columns: [null, { id: 'Total', width: 1e9, isPinned: 'middle' }] });
    expect(readViewContent(saved, all)).toEqual({ content: { dates: {}, values: {}, sort: [], columns: [{ id: 'Total', isShown: true }] }, isPartial: true });
  });
});
