import { addDays, addMonths, compareTexts, daysBetween, fromMoment, minutesOf, monthWeeks, weekStart as startOfWeek, type Weekday } from '@lozema/core';

export interface CalendarEvent {
  id: string;
  title: string;
  /** A day, `2026-12-22`, for the whole day, or a moment, `2026-12-22T10:30:00Z`. */
  start: string;
  /** The last day, or the moment at which it ends. Without it: that day, or half an hour. */
  end?: string | undefined;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | undefined;
  /** One more line, shown when the event is opened. */
  detail?: string | undefined;
  /** The page of the record. */
  href?: string | undefined;
}
export type CalendarView = 'month' | 'week' | 'day' | 'agenda';
export interface Period {
  from: string;
  to: string;
}

/** The days that a view shows. Load the events of this period. */
export const periodOf = (view: CalendarView, date: string, weekStart: Weekday = 0): Period => {
  if (view === 'day') return { from: date, to: date };
  if (view === 'week') return { from: startOfWeek(date, weekStart), to: addDays(startOfWeek(date, weekStart), 6) };
  return { from: `${date.slice(0, 7)}-01`, to: monthWeeks(date, weekStart).flat().filter(day => day !== null).at(-1)! };
};
export const step = (view: CalendarView, date: string, by: 1 | -1): string => (view === 'day' ? addDays(date, by) : view === 'week' ? addDays(date, by * 7) : addMonths(date, by));

/** One event on one day, by the clocks of the zone. `from` and `to` are minutes; both are missing for a whole day. */
export interface DayPart {
  /** The whole of the event, by the same clocks. `time` is missing for whole days. */
  first: { date: string; time?: string | undefined };
  last: { date: string; time?: string | undefined };
  event: CalendarEvent;
  day: string;
  from?: number | undefined;
  to?: number | undefined;
}
const HALF_HOUR = 30;
const FULL_DAY = 1440;

/** The parts of the events on the days of a period, in the order of the day: whole days first, then by time. */
export const partsOf = (events: readonly CalendarEvent[], { from, to }: Period, zone: string): Map<string, DayPart[]> => {
  const parts = new Map<string, DayPart[]>();
  for (let day = from; day <= to; day = addDays(day, 1)) parts.set(day, []);
  const put = (part: DayPart) => parts.get(part.day)?.push(part);
  for (const event of events) {
    if (event.start.length === 10) {
      const last = event.end ?? event.start;
      for (let day = event.start < from ? from : event.start; day <= last && day <= to; day = addDays(day, 1)) put({ event, day, first: { date: event.start }, last: { date: last < event.start ? event.start : last } });
      continue;
    }
    const start = fromMoment(event.start, zone);
    const end = event.end === undefined ? null : fromMoment(event.end, zone);
    const first = minutesOf(start.time);
    /* Minutes from the start of the first day. An end before the start counts as no end. */
    const until = Math.max(first, end ? daysBetween(start.date, end.date) * FULL_DAY + minutesOf(end.time) : first + HALF_HOUR);
    const last = end && until > first ? end : start;
    for (let day = start.date, before = 0; day <= to; day = addDays(day, 1), before += FULL_DAY) {
      /* What ends at midnight does not go on into the next day. */
      if (before > 0 && until <= before) break;
      const [a, b] = [Math.max(0, first - before), Math.min(FULL_DAY, until - before)];
      put(a === 0 && b === FULL_DAY ? { event, day, first: start, last } : { event, day, first: start, last, from: a, to: b });
    }
  }
  const byTitle = compareTexts('ar');
  for (const list of parts.values()) list.sort((a, b) => (a.from ?? -1) - (b.from ?? -1) || (b.to ?? 0) - (a.to ?? 0) || byTitle(a.event.title, b.event.title));
  return parts;
};

export interface Placed extends DayPart {
  from: number;
  to: number;
  lane: number;
  lanes: number;
}
/** Events at the same time stand beside each other. Each group of them shares the width of the day. */
export const placed = (parts: readonly DayPart[]): Placed[] => {
  const out: Placed[] = [];
  let group: Placed[] = [];
  let ends: number[] = [];
  const close = () => {
    for (const one of group) one.lanes = ends.length;
    out.push(...group);
    group = [];
    ends = [];
  };
  for (const part of parts) {
    if (part.from === undefined || part.to === undefined) continue;
    /* Short ones are drawn as half an hour, so that they can be read, and must not lie on the next one. */
    const from = Math.min(part.from, FULL_DAY - HALF_HOUR);
    const to = Math.max(part.to, from + HALF_HOUR);
    if (ends.length && from >= Math.max(...ends)) close();
    const free = ends.findIndex(end => end <= from);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = to;
    group.push({ ...part, from, to, lane, lanes: 1 });
  }
  close();
  return out;
};
