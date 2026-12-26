import { formatNumber, type Reader } from '../../../text/format';
import { normalize } from '../../../text/normalize';

/* Dates are `2026-12-22` and times `10:30`, without a zone. The sums are done in UTC, where every day has 24 hours. */
const DAY = 86_400_000;
const pad = (n: number, length = 2) => String(n).padStart(length, '0');
const toUtc = (date: string) => Date.parse(`${date}T00:00Z`);
const toIso = (time: number) => new Date(time).toISOString().slice(0, 10);

/** `null` for a day that does not exist, such as 30 February. */
export const dateOf = (year: number, month: number, day: number): string | null => {
  const date = `${pad(year, 4)}-${pad(month)}-${pad(day)}`;
  const time = toUtc(date);
  return !Number.isNaN(time) && toIso(time) === date ? date : null;
};
export const addDays = (date: string, days: number): string => toIso(toUtc(date) + days * DAY);
/** The last day of the month when the day does not exist there: 31 January and one month is 28 February. */
export const addMonths = (date: string, months: number): string => {
  const [year, month, day] = date.split('-').map(Number) as [number, number, number];
  const count = year * 12 + month - 1 + months;
  const [toYear, toMonth] = [Math.floor(count / 12), (count % 12) + 1];
  const last = new Date(Date.UTC(toYear, toMonth, 0)).getUTCDate();
  return `${pad(toYear, 4)}-${pad(toMonth)}-${pad(Math.min(day, last))}`;
};
/** From the first to the second, 1 for the next day. */
export const daysBetween = (from: string, to: string): number => (toUtc(to) - toUtc(from)) / DAY;
/** 0 is Sunday, 6 is Saturday. */
export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const weekStart = (date: string, first: Weekday): string => addDays(date, -((new Date(toUtc(date)).getUTCDay() - first + 7) % 7));

/** The weeks of the month that `date` is in. Days of other months are `null`. */
export const monthWeeks = (date: string, first: Weekday): (string | null)[][] => {
  const month = date.slice(0, 7);
  const weeks: (string | null)[][] = [];
  for (let day = weekStart(`${month}-01`, first); day.slice(0, 7) <= month; day = addDays(day, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(day, i)).map(d => (d.startsWith(month) ? d : null)));
  return weeks;
};

/** Reads a typed date: day, month and full year in either digits, or the stored form. */
export const parseDate = (typed: string): string | null => {
  const plain = normalize(typed);
  const stored = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(plain);
  if (stored) return dateOf(Number(stored[1]), Number(stored[2]), Number(stored[3]));
  const local = /^(\d{1,2})\s*[/\-. ]\s*(\d{1,2})\s*[/\-. ]\s*(\d{4})$/.exec(plain);
  return local ? dateOf(Number(local[3]), Number(local[2]), Number(local[1])) : null;
};

/** Reads a typed time: `9`, `9:30`, `21.30`, `9:30 م`, `9:30 PM`. */
export const parseTime = (typed: string): string | null => {
  const found = /^(\d{1,2})(?:\s*[:.]\s*(\d{2}))?\s*(ص|صباحا|am|a\.m\.|م|مساء|pm|p\.m\.)?$/.exec(normalize(typed));
  if (!found) return null;
  const [hour, minute, half] = [Number(found[1]), Number(found[2] ?? 0), found[3]];
  if (minute > 59 || hour > 23 || (half && (hour < 1 || hour > 12))) return null;
  const isLate = half !== undefined && /^[مp]/.test(half);
  return `${pad(half ? (hour % 12) + (isLate ? 12 : 0) : hour)}:${pad(minute)}`;
};
/** `10:30`, or `10:30 ص` and `10:30 AM` on 12 hours. */
export const formatClock = (time: string, reader: Reader, hour12 = false): string => {
  const [hour, minute] = time.split(':').map(Number) as [number, number];
  const digits = (n: number, length: number) => formatNumber(n, reader, { minimumIntegerDigits: length });
  if (!hour12) return `${digits(hour, 2)}:${digits(minute, 2)}`;
  const half = hour < 12 ? { ar: 'ص', en: 'AM' } : { ar: 'م', en: 'PM' };
  return `${digits(hour % 12 || 12, 1)}:${digits(minute, 2)} ${half[reader.language]}`;
};
export const minutesOf = (time: string): number => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
export const timeOf = (minutes: number): string => `${pad(Math.floor(minutes / 60))}:${pad(minutes % 60)}`;

/* Making a clock is slow, a table reads one for each row, and a page has one or two zones. */
const clocks = new Map<string, Intl.DateTimeFormat>();
const clockOf = (zone: string): Intl.DateTimeFormat => {
  const clock = clocks.get(zone) ?? new Intl.DateTimeFormat('en', { timeZone: zone, calendar: 'gregory', hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' });
  clocks.set(zone, clock);
  return clock;
};

/** How far the clocks of a zone are from UTC at one moment, in minutes. */
const offsetAt = (moment: number, zone: string): number => {
  const parts = clockOf(zone).formatToParts(moment);
  const of = (type: string) => Number(parts.find(part => part.type === type)?.value);
  return Math.round((Date.UTC(of('year'), of('month') - 1, of('day'), of('hour'), of('minute'), of('second')) - moment) / 60_000);
};
const withOffset = (date: string, time: string, offset: number) => `${date}T${time}:00${offset < 0 ? '-' : '+'}${timeOf(Math.abs(offset))}`;

/**
 * The moment when the clocks of a zone show this date and time: `2026-12-22T10:30:00+03:00`.
 * `null` when they never do, because they were moved forward. When they show it twice, it is the first time.
 */
export const toMoment = (date: string, time: string, zone: string): string | null => {
  const local = Date.parse(`${date}T${time}Z`);
  /* The offsets of the day before and the day after hold both sides of a change of the clocks. */
  for (const offset of new Set([offsetAt(local - DAY, zone), offsetAt(local + DAY, zone)])) if (offsetAt(local - offset * 60_000, zone) === offset) return withOffset(date, time, offset);
  return null;
};
/** What the clocks of a zone show at a moment. */
export const fromMoment = (moment: string, zone: string): { date: string; time: string } => {
  const at = Date.parse(moment);
  const local = new Date(at + offsetAt(at, zone) * 60_000).toISOString();
  return { date: local.slice(0, 10), time: local.slice(11, 16) };
};
