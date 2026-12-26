import { expect, test } from 'vitest';
import { checkRecurrence, describeRecurrence, nextDates, toRRule, type Recurrence } from './recurrence';
import { conditionsFor, emptyRule, isRuleComplete, type RuleAction } from './rule';

const rule = (part: Partial<Recurrence>): Recurrence => ({ start: '2026-12-22', every: 1, unit: 'day', ...part });

test('days, weeks, months and years', () => {
  expect(nextDates(rule({ every: 3 }), 3)).toEqual(['2026-12-22', '2026-12-25', '2026-12-28']);
  expect(nextDates(rule({ unit: 'week', weekdays: [0, 2] }), 4)).toEqual(['2026-12-22', '2026-12-27', '2026-12-29', '2027-01-03']);
  expect(nextDates(rule({ unit: 'week' }), 2)).toEqual(['2026-12-22', '2026-12-29']);
  expect(nextDates(rule({ unit: 'month', monthly: 'weekday' }), 3)).toEqual(['2026-12-22', '2027-01-26', '2027-02-23']);
  expect(nextDates(rule({ unit: 'year' }), 2)).toEqual(['2026-12-22', '2027-12-22']);
});

test('the start of the week decides which weeks are left out', () => {
  /* Saturday and Sunday stand in one week or in two. */
  const every2 = rule({ start: '2026-12-26', unit: 'week', every: 2, weekdays: [0, 6] });
  expect(nextDates(every2, 3, { weekStart: 6 })).toEqual(['2026-12-26', '2026-12-27', '2027-01-09']);
  expect(nextDates(every2, 3, { weekStart: 0 })).toEqual(['2026-12-26', '2027-01-03', '2027-01-09']);
});

test('short months use their last day, and later ones the first date again', () => {
  expect(nextDates(rule({ start: '2027-01-31', unit: 'month' }), 4)).toEqual(['2027-01-31', '2027-02-28', '2027-03-31', '2027-04-30']);
  expect(nextDates(rule({ start: '2028-02-29', unit: 'year' }), 3)).toEqual(['2028-02-29', '2029-02-28', '2030-02-28']);
  /* A fifth weekday is the last one. */
  expect(nextDates(rule({ start: '2026-12-29', unit: 'month', monthly: 'weekday' }), 3)).toEqual(['2026-12-29', '2027-01-26', '2027-02-23']);
});

test('it ends on a day or after a number of times, and starts where it is asked', () => {
  expect(nextDates(rule({ until: '2026-12-24' }), 10)).toHaveLength(3);
  expect(nextDates(rule({ times: 2 }), 10)).toHaveLength(2);
  expect(nextDates(rule({ times: 4 }), 10, { from: '2026-12-24' })).toEqual(['2026-12-24', '2026-12-25']);
  expect(nextDates(rule({ start: '1990-01-01', every: 7 }), 2, { from: '2026-12-22' })).toEqual(['2026-12-28', '2027-01-04']);
});

test('what is missing is named, and gives no dates', () => {
  for (const [part, problem] of [[{ every: null }, 'every'], [{ every: 1.5 }, 'every'], [{ start: null }, 'start'], [{ unit: 'week', weekdays: [] }, 'weekdays'], [{ until: null }, 'until'], [{ until: '2026-01-01' }, 'untilEarly'], [{ times: null }, 'times']] as const) {
    expect(checkRecurrence(rule(part))).toBe(problem);
    expect(nextDates(rule(part), 3)).toEqual([]);
  }
});

test('the rule in words', () => {
  expect(describeRecurrence(rule({ unit: 'week', every: 2, weekdays: [0, 2], until: '2027-12-31' }), { language: 'en' })).toBe('Every 2 weeks on Sunday and Tuesday, until 31/12/2027');
  expect(describeRecurrence(rule({ unit: 'week', every: 2, weekdays: [0, 2] }), { language: 'ar' })).toBe('كل أسبوعين، الأحد والثلاثاء');
  expect(describeRecurrence(rule({ unit: 'month', monthly: 'weekday', times: 3 }), { language: 'en' })).toBe('Every month on the fourth Tuesday of the month, 3 times');
  expect(describeRecurrence(rule({ unit: 'month', monthly: 'weekday' }), { language: 'ar' })).toBe('كل شهر، في الثلاثاء الرابع من الشهر');
  expect(describeRecurrence(rule({ unit: 'month' }), { language: 'ar' })).toBe('كل شهر، في يوم 22 من الشهر');
});

/* Compared once, outside the tests, with rrule 2.8.1: the days of 2,000 rules made by chance were the same. */
test('the rule as calendars write it', () => {
  expect(toRRule(rule({ every: 3, times: 5 }))).toBe('FREQ=DAILY;INTERVAL=3;COUNT=5');
  expect(toRRule(rule({ unit: 'week', weekdays: [0, 2], until: '2027-12-31' }), 6)).toBe('FREQ=WEEKLY;BYDAY=SU,TU;WKST=SA;UNTIL=20271231');
  expect(toRRule(rule({ unit: 'month', monthly: 'weekday' }))).toBe('FREQ=MONTHLY;BYDAY=4TU');
  expect(toRRule(rule({ unit: 'month', start: '2027-01-31' }))).toBe('FREQ=MONTHLY;BYMONTHDAY=28,29,30,31;BYSETPOS=-1');
  expect(() => toRRule(rule({ every: null }))).toThrow();
});

const actions: RuleAction[] = [{ id: 'mail', text: 'Send an email', inputs: [{ name: 'to', label: 'To', type: 'text' }, { name: 'note', label: 'Note', type: 'longText', required: false }] }, { id: 'stop', text: 'Stop' }];
test('a rule is whole with an event, whole conditions and whole actions', () => {
  const whole = { ...emptyRule, event: 'paid', steps: [{ action: 'mail', values: { to: 'a@example.com' } }] };
  expect(isRuleComplete(whole, actions)).toBe(true);
  expect(isRuleComplete({ ...whole, event: null }, actions)).toBe(false);
  expect(isRuleComplete({ ...whole, steps: [] }, actions)).toBe(false);
  expect(isRuleComplete({ ...whole, steps: [{ action: 'mail', values: { to: ' ' } }] }, actions)).toBe(false);
  expect(isRuleComplete({ ...whole, steps: [{ action: 'gone', values: {} }] }, actions)).toBe(false);
  expect(isRuleComplete({ ...whole, conditions: { match: 'all', rules: [{ field: 'Total', operator: 'more', value: null }] } }, actions)).toBe(false);
});

test('another event keeps the conditions that it knows', () => {
  const total = { field: 'Total', operator: 'more', value: 5 } as const;
  const city = { field: 'City', operator: 'is', value: 'x' } as const;
  expect(conditionsFor({ match: 'all', rules: [total, city, { match: 'any', rules: [city] }] }, [{ name: 'Total', text: 'Total', type: 'number' }]).rules).toEqual([total]);
});
