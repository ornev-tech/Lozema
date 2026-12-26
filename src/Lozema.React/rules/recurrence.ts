import { addDays, addMonths, daysBetween, formatCount, formatDate, weekStart, type Reader, type Weekday } from '@lozema/core';
import { everyForms, timesForms, wordsOf } from './words';

export type RecurrenceUnit = 'day' | 'week' | 'month' | 'year';
/** Days that come again, without times and zones. */
export interface Recurrence {
  /** The first day, as `2026-12-22`. It also gives the day of the month and of the year. */
  start: string | null;
  /** Each, every second, every third … */
  every: number | null;
  unit: RecurrenceUnit;
  /** For weeks: 0 is Sunday. */
  weekdays?: readonly Weekday[] | undefined;
  /** For months: the same date, or the same weekday, such as the third Tuesday. */
  monthly?: 'date' | 'weekday' | undefined;
  /** The last day on which it may come. */
  until?: string | null | undefined;
  /** How often it comes. Together with `until`, whatever is first ends it. */
  times?: number | null | undefined;
}
export type RecurrenceProblem = 'every' | 'start' | 'weekdays' | 'until' | 'untilEarly' | 'times';

export const weekdayOf = (day: string) => new Date(`${day}T00:00Z`).getUTCDay() as Weekday;
/** Which weekday of its month a day is: 1 to 4, and a fifth is the last one. */
const placeOf = (day: string) => {
  const place = Math.ceil(Number(day.slice(8)) / 7);
  return place > 4 ? -1 : place;
};
const isCount = (value: number | null | undefined, most: number) => value !== null && value !== undefined && Number.isInteger(value) && value >= 1 && value <= most;

/** What is missing or wrong, or null when it can be saved. */
export const checkRecurrence = ({ start, every, unit, weekdays, until, times }: Recurrence): RecurrenceProblem | null => {
  if (!isCount(every, 999)) return 'every';
  if (!start) return 'start';
  if (unit === 'week' && weekdays?.length === 0) return 'weekdays';
  if (until === null) return 'until';
  if (until && until < start) return 'untilEarly';
  return times === undefined || isCount(times, 9999) ? null : 'times';
};

const nthWeekday = (month: string, weekday: Weekday, place: number) => {
  const first = `${month.slice(0, 7)}-01`;
  const at = addDays(first, ((weekday - weekdayOf(first) + 7) % 7) + (Math.abs(place) - 1) * 7);
  if (place > 0) return at;
  let last = addDays(first, (weekday - weekdayOf(first) + 7) % 7);
  while (addDays(last, 7).slice(0, 7) === month.slice(0, 7)) last = addDays(last, 7);
  return last;
};

/** The days of a rule in order, from its start. The caller stops asking. */
function* allDates(rule: Recurrence, firstDay: Weekday): Generator<string> {
  const { start, every, unit, weekdays, monthly } = rule as Recurrence & { start: string; every: number };
  if (unit === 'week') {
    const days = (weekdays ?? [weekdayOf(start)]).map(day => (day - firstDay + 7) % 7).toSorted((a, b) => a - b);
    for (let week = weekStart(start, firstDay); ; week = addDays(week, every * 7)) for (const day of days) if (addDays(week, day) >= start) yield addDays(week, day);
  }
  for (let round = 0; ; round++) {
    if (unit === 'day') yield addDays(start, round * every);
    /* From the start each time: 31 January, 28 February, 31 March. */
    else if (unit === 'month' && monthly === 'weekday') yield nthWeekday(addMonths(`${start.slice(0, 7)}-01`, round * every), weekdayOf(start), placeOf(start));
    else yield addMonths(start, round * every * (unit === 'year' ? 12 : 1));
  }
}

/** The next days of a rule from `from` on, at most `count`. Nothing for a rule that has a problem. */
export const nextDates = (rule: Recurrence, count: number, { from = rule.start ?? '', weekStart: firstDay = 0 }: { from?: string | undefined; weekStart?: Weekday | undefined } = {}): string[] => {
  if (checkRecurrence(rule)) return [];
  const found: string[] = [];
  let number = 0;
  for (const day of allDates(rule, firstDay)) {
    number += 1;
    if (found.length === count || (rule.until && day > rule.until) || (rule.times && number > rule.times) || day.length > 10 || day > '9990') break;
    if (day >= from) found.push(day);
    else if (rule.unit === 'day' && !rule.times) {
      /* A rule from long ago is not counted through day by day. */
      const behind = Math.floor(daysBetween(day, from) / rule.every!);
      if (behind > 0) return nextDates({ ...rule, start: addDays(day, behind * rule.every!) }, count, { from, weekStart: firstDay });
    }
  }
  return found;
};

const DAYS = ['SU', 'MO', 'TU', 'WE', 'TH', 'FR', 'SA'];
const compact = (day: string) => day.replaceAll('-', '');
/** The rule as calendars write it (RFC 5545), without `DTSTART`. The same days come out, also in short months. */
export const toRRule = (rule: Recurrence, firstDay: Weekday = 0): string => {
  if (checkRecurrence(rule)) throw new Error('The rule has a problem.');
  const { every, unit, weekdays, monthly, until, times } = rule;
  const start = rule.start!;
  const day = Number(start.slice(8));
  /* A calendar leaves out months without this day. The last one of these that a month has is meant. */
  const lastOf = `BYMONTHDAY=${Array.from({ length: day - 27 }, (_, at) => 28 + at).join(',')};BYSETPOS=-1`;
  const parts = [
    `FREQ=${{ day: 'DAILY', week: 'WEEKLY', month: 'MONTHLY', year: 'YEARLY' }[unit]}`,
    every === 1 ? '' : `INTERVAL=${every}`,
    unit === 'week' ? `BYDAY=${(weekdays ?? [weekdayOf(start)]).map(one => DAYS[one]).join(',')};WKST=${DAYS[firstDay]}` : '',
    unit === 'month' ? (monthly === 'weekday' ? `BYDAY=${placeOf(start)}${DAYS[weekdayOf(start)]}` : day > 28 ? lastOf : `BYMONTHDAY=${day}`) : '',
    unit === 'year' && start.endsWith('02-29') ? `BYMONTH=2;${lastOf}` : '',
    until ? `UNTIL=${compact(until)}` : times ? `COUNT=${times}` : '',
  ];
  return parts.filter(Boolean).join(';');
};

export const weekdayName = (day: number, { language }: Reader): string => new Intl.DateTimeFormat(language === 'ar' ? 'ar' : 'en', { weekday: 'long', timeZone: 'UTC' }).format(new Date(Date.UTC(2027, 0, 3 + day)));
export const monthlyWords = (start: string, kind: 'date' | 'weekday', reader: Reader): string => {
  const words = wordsOf(reader.language);
  const place = placeOf(start);
  return kind === 'date' ? words.onDate.replace('#', String(Number(start.slice(8)))) : words.nth.replace('#', place < 0 ? words.nLast : words[`n${place}` as 'n1']).replace('$', weekdayName(weekdayOf(start), reader));
};

/** The rule in one sentence, such as "Every 2 weeks on Sunday and Tuesday, until 31/12/2026". Empty while it has a problem. */
export const describeRecurrence = (rule: Recurrence, reader: Reader): string => {
  if (checkRecurrence(rule)) return '';
  const words = wordsOf(reader.language);
  const { unit, monthly = 'date', until, times } = rule;
  const start = rule.start!;
  const list = new Intl.ListFormat(reader.language, { type: 'conjunction' });
  const every = formatCount(rule.every!, everyForms[unit], reader);
  const days = rule.weekdays ?? [weekdayOf(start)];
  const yearDay = new Intl.DateTimeFormat(reader.language === 'ar' ? 'ar-u-nu-latn' : 'en-GB', { day: 'numeric', month: 'long', timeZone: 'UTC' });
  const when = unit === 'week' ? words.inDays.replace('#', every).replace('$', list.format(days.map(day => weekdayName(day, reader))))
    : unit === 'month' ? words.dateIn.replace('#', every).replace('$', monthlyWords(start, monthly, reader))
    : unit === 'year' ? words.dateIn.replace('#', every).replace('$', yearDay.format(new Date(`${start}T00:00Z`)))
    : every;
  const ending = until ? words.upTo.replace('#', when).replace('$', formatDate(until, reader)) : when;
  return times ? words.count.replace('#', ending).replace('$', formatCount(times, timesForms, reader)) : ending;
};
