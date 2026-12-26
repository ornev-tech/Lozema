import { describe, expect, test } from 'vitest';
import cases from '../../../tests/dates/cases.json';
import { describeRange, describeRule, MOST, readDateRule, resolveRange, type DateRule, type DateUnit } from './rules';

/* The same cases run on the server in DateRuleTests.cs. */
describe('rules give the dates of the shared cases', () => {
  test.each(cases.cases.map(one => [JSON.stringify(one.rule), one.today, one] as const))('%s on %s', (_, today, one) => {
    const rule = readDateRule(one.rule);
    expect(rule).toEqual(one.rule);
    expect(resolveRange(rule!, today, one.weekStart as 0)).toEqual({ from: one.from, to: one.to });
  });
  test.each(cases.refused.map(one => [JSON.stringify(one), one] as const))('%s is refused', (_, one) => expect(readDateRule(one)).toBeNull());
  test('what does not belong to a rule is left out', () => expect(readDateRule({ kind: 'this', unit: 'week', count: 4, html: '<b>' })).toEqual({ kind: 'this', unit: 'week' }));
});

describe('a rule in words', () => {
  const [ar, en] = [{ language: 'ar' }, { language: 'en' }] as const;
  test('every Arabic plural', () => {
    expect([1, 2, 7, 30, 100].map(count => describeRule({ kind: 'last', count, unit: 'day' }, ar))).toEqual(['اليوم', 'آخر يومين', 'آخر 7 أيام', 'آخر 30 يومًا', 'آخر 100 يوم']);
    expect([1, 2, 3, 11].map(count => describeRule({ kind: 'next', count, unit: 'month' }, ar))).toEqual(['الشهر القادم', 'الشهران القادمان', '3 أشهر قادمة', '11 شهرًا قادمًا']);
    expect(describeRule({ kind: 'around', before: 1, after: 10 }, ar)).toBe('من يوم واحد قبل اليوم إلى 10 أيام بعده');
  });
  test('English, and open ends', () => {
    expect(describeRule({ kind: 'last', count: 30, unit: 'day' }, en)).toBe('Last 30 days');
    expect(describeRule({ kind: 'toDate', unit: 'year' }, en)).toBe('Year to date');
    expect(describeRule({ kind: 'since', date: '2026-12-01' }, en)).toBe('Since 1 December 2026');
    expect(describeRange({ from: '2026-12-01', to: '2026-12-26' }, en)).toBe('1 December 2026 to 26 December 2026');
    expect(describeRange({ from: '2026-12-26', to: '2026-12-26' }, ar)).toBe('26 ديسمبر 2026');
    expect(describeRange({ from: null, to: null }, en)).toBe('Any date');
  });
  test('each rule has words without a gap', () => {
    const units: DateUnit[] = ['day', 'week', 'month', 'quarter', 'year'];
    const rules = units.flatMap(unit => [...(['this', 'previous', 'following', ...(unit === 'day' ? [] : ['toDate'])] as const).map(kind => ({ kind, unit }) as DateRule), ...(['last', 'next'] as const).flatMap(kind => [1, 2, 3, 11, 100, MOST].map(count => ({ kind, count, unit })))]);
    for (const reader of [ar, en]) for (const rule of rules) expect(describeRule(rule, reader)).toMatch(/^[^#]{3,}$/);
  });
});
