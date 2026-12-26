import { addDays, addMonths, dateOf, formatCount, formatLongDate, weekStart, type Reader, type Weekday } from '@lozema/core';
import type { DateRange } from '../index';
import { counted, sentences } from './words';

/* A period that is kept as a rule and gives new dates each day. The server reads the same rules with DateRule of the C# package; tests/dates/cases.json holds both together. */
export type DateUnit = 'day' | 'week' | 'month' | 'quarter' | 'year';
export type DateRule =
  /** Days end or begin today and count it. Longer units are whole ones before or after the current one. */
  | { kind: 'last' | 'next'; count: number; unit: DateUnit }
  | { kind: 'this' | 'previous' | 'following'; unit: DateUnit }
  /** From the start of the current unit until today. */
  | { kind: 'toDate'; unit: Exclude<DateUnit, 'day'> }
  /** So many days before today until so many after it. */
  | { kind: 'around'; before: number; after: number }
  | { kind: 'since' | 'until'; date: string }
  | { kind: 'between'; from: string; to: string };

/** The most units that a rule can count. */
export const MOST = 999;
const UNITS: readonly unknown[] = ['day', 'week', 'month', 'quarter', 'year'];
const MONTHS = { month: 1, quarter: 3, year: 12 };

const startOf = (day: string, unit: DateUnit, first: Weekday): string => {
  if (unit === 'day') return day;
  if (unit === 'week') return weekStart(day, first);
  if (unit === 'year') return `${day.slice(0, 4)}-01-01`;
  const month = Number(day.slice(5, 7));
  return `${day.slice(0, 5)}${String(unit === 'month' ? month : month - ((month - 1) % 3)).padStart(2, '0')}-01`;
};
const move = (start: string, unit: DateUnit, count: number): string => (unit === 'day' ? addDays(start, count) : unit === 'week' ? addDays(start, 7 * count) : addMonths(start, count * MONTHS[unit]));

/** The dates of a rule on one day, both included. `null` is an open end. */
export const resolveRange = (rule: DateRule, today: string, first: Weekday = 0): DateRange => {
  /* Units counted from the current one: 0 is the current one itself. */
  const units = (unit: DateUnit, from: number, to: number): DateRange => {
    const start = startOf(today, unit, first);
    return { from: move(start, unit, from), to: addDays(move(start, unit, to + 1), -1) };
  };
  switch (rule.kind) {
    case 'last': return rule.unit === 'day' ? units('day', 1 - rule.count, 0) : units(rule.unit, -rule.count, -1);
    case 'next': return rule.unit === 'day' ? units('day', 0, rule.count - 1) : units(rule.unit, 1, rule.count);
    case 'this': return units(rule.unit, 0, 0);
    case 'previous': return units(rule.unit, -1, -1);
    case 'following': return units(rule.unit, 1, 1);
    case 'toDate': return { from: startOf(today, rule.unit, first), to: today };
    case 'around': return { from: addDays(today, -rule.before), to: addDays(today, rule.after) };
    case 'since': return { from: rule.date, to: null };
    case 'until': return { from: null, to: rule.date };
    case 'between': return { from: rule.from, to: rule.to };
  }
};

const isDay = (value: unknown): value is string => {
  const parts = typeof value === 'string' ? /^(\d{4})-(\d\d)-(\d\d)$/.exec(value) : null;
  return parts !== null && Number(parts[1]) > 0 && dateOf(Number(parts[1]), Number(parts[2]), Number(parts[3])) === value;
};
const isCount = (value: unknown, least: number): value is number => Number.isInteger(value) && (value as number) >= least && (value as number) <= MOST;

/** A rule from somewhere else, such as a saved view or the address of the page. `null` when it is none, so that an old or a broken one cannot stop the page. */
export const readDateRule = (value: unknown): DateRule | null => {
  if (typeof value !== 'object' || value === null) return null;
  const { kind, unit, count, before, after, date, from, to } = value as Record<string, unknown>;
  const hasUnit = UNITS.includes(unit);
  switch (kind) {
    case 'last': case 'next': return hasUnit && isCount(count, 1) ? { kind, count, unit: unit as DateUnit } : null;
    case 'this': case 'previous': case 'following': return hasUnit ? { kind, unit: unit as DateUnit } : null;
    case 'toDate': return hasUnit && unit !== 'day' ? { kind, unit: unit as Exclude<DateUnit, 'day'> } : null;
    case 'around': return isCount(before, 0) && isCount(after, 0) ? { kind, before, after } : null;
    case 'since': case 'until': return isDay(date) ? { kind, date } : null;
    case 'between': return isDay(from) && isDay(to) && from <= to ? { kind, from, to } : null;
    default: return null;
  }
};

/** The rule in words: `Last 30 days`, `This quarter`, `Since 1 December 2026`. */
export const describeRule = (rule: DateRule, reader: Reader): string => {
  const words = sentences[reader.language];
  const days = (count: number) => formatCount(count, counted.days, reader);
  switch (rule.kind) {
    case 'last': case 'next': return formatCount(rule.count, counted[rule.kind][rule.unit], reader);
    case 'around': return words.around.replace('#', days(rule.before)).replace('#', days(rule.after));
    case 'since': case 'until': return words[rule.kind].replace('#', formatLongDate(rule.date, reader));
    case 'between': return describeRange(rule, reader);
    default: return words[`${rule.kind}-${rule.unit}` as 'this-day'];
  }
};

/** Dates in words: `1 December 2026 to 26 December 2026`. */
export const describeRange = ({ from, to }: DateRange, reader: Reader): string => {
  const words = sentences[reader.language];
  const [start, end] = [from && formatLongDate(from, reader), to && formatLongDate(to, reader)];
  if (start && end) return start === end ? start : words.between.replace('#', start).replace('#', end);
  return start ? words.since.replace('#', start) : end ? words.until.replace('#', end) : words.any;
};
