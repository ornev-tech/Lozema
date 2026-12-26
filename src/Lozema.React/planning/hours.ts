import { addDays, daysBetween, fromMoment, minutesOf, timeOf, toMoment, weekStart as startOfWeek, type Weekday } from '@lozema/core';

export interface SchedulerRow {
  id: string;
  /** A person, a room or a machine. */
  text: string;
  detail?: string | undefined;
}
export interface SchedulerEvent {
  id: string;
  title: string;
  /** Moments, such as `2026-12-22T10:30:00Z`. */
  start: string;
  end: string;
  row: string;
  /** Other days on which it comes again at the same time. `nextDates` of the rules works them out. */
  days?: readonly string[] | undefined;
  tone?: 'neutral' | 'info' | 'success' | 'warning' | 'danger' | undefined;
  detail?: string | undefined;
  href?: string | undefined;
  /** It cannot be moved. */
  fixed?: boolean | undefined;
}
export type SchedulerView = 'day' | 'week';
export interface SchedulerPeriod {
  from: string;
  to: string;
}
export interface SchedulerChange {
  event: SchedulerEvent;
  /** The day that was moved. For an event that comes again, ask whether this day or all of them are meant. */
  day: string;
  start: string;
  end: string;
  row: string;
}

export const FULL_DAY = 1440;
/** One time that an event takes place, by the clocks of the page. Minutes count from the midnight before `day`, so an end after midnight is more than 1440. */
export interface Taking {
  key: string;
  event: SchedulerEvent;
  day: string;
  from: number;
  to: number;
  row: string;
}

/** Every time an event takes place that touches the days of the period. */
export const takingsOf = (events: readonly SchedulerEvent[], { from, to }: SchedulerPeriod, zone: string): Taking[] =>
  events.flatMap(event => {
    const start = fromMoment(event.start, zone);
    const end = fromMoment(event.end, zone);
    const first = minutesOf(start.time);
    const length = Math.max(0, daysBetween(start.date, end.date) * FULL_DAY + minutesOf(end.time) - first);
    return [...new Set([start.date, ...(event.days ?? [])])].filter(day => day <= to && addDays(day, Math.max(0, Math.ceil((first + length) / FULL_DAY) - 1)) >= from).map(day => ({ key: `${event.id} ${day}`, event, day, from: first, to: first + length, row: event.row }));
  }).toSorted((a, b) => a.day.localeCompare(b.day) || a.from - b.from || b.to - a.to);

export const periodOf = (view: SchedulerView, date: string, weekStart: Weekday): SchedulerPeriod => (view === 'day' ? { from: date, to: date } : { from: startOfWeek(date, weekStart), to: addDays(startOfWeek(date, weekStart), 6) });

/** The same at another place, in steps, never shorter than one step. `part` is what was pulled. */
export const shifted = (taking: Taking, minutes: number, part: 'all' | 'start' | 'end', step: number): Taking => {
  if (part === 'start') return { ...taking, from: Math.min(taking.from + minutes, Math.max(taking.from, taking.to - step)) };
  if (part === 'end') return { ...taking, to: Math.max(taking.to + minutes, Math.min(taking.to, taking.from + step)) };
  return { ...taking, from: taking.from + minutes, to: taking.to + minutes };
};

/** Moments for the server. A time that the clocks skip in spring is an hour later. */
export const momentsOf = ({ day, from, to }: Taking, zone: string): { start: string; end: string } => {
  const at = (minutes: number): string => {
    const date = addDays(day, Math.floor(minutes / FULL_DAY));
    const rest = ((minutes % FULL_DAY) + FULL_DAY) % FULL_DAY;
    return toMoment(date, timeOf(rest), zone) ?? at(minutes + 60);
  };
  return { start: at(from), end: at(to) };
};

/** The hours that a day shows: those of work, and as many more as its events need. */
export const hoursOf = (takings: readonly Taking[], day: string, work: { from: string; to: string }): { from: number; to: number } => {
  let [from, to] = [minutesOf(work.from), minutesOf(work.to) || FULL_DAY];
  for (const one of takings) {
    const before = daysBetween(one.day, day) * FULL_DAY;
    [from, to] = [Math.min(from, Math.max(0, one.from - before)), Math.max(to, Math.min(FULL_DAY, one.to - before))];
  }
  return { from: Math.floor(from / 60) * 60, to: Math.ceil(to / 60) * 60 };
};

/** Those at the same time stand below each other. `least` is the shortest that can be drawn. */
export const lanesOf = (takings: readonly Taking[], day: string, least: number): { lanes: number; laneOf: Map<string, number> } => {
  const ends: number[] = [];
  const laneOf = new Map<string, number>();
  for (const one of takings.map(taking => ({ key: taking.key, from: taking.from - daysBetween(taking.day, day) * FULL_DAY, to: taking.to - daysBetween(taking.day, day) * FULL_DAY })).toSorted((a, b) => a.from - b.from || b.to - a.to)) {
    const free = ends.findIndex(end => end <= one.from);
    const lane = free < 0 ? ends.length : free;
    ends[lane] = Math.max(one.to, one.from + least);
    laneOf.set(one.key, lane);
  }
  return { lanes: Math.max(1, ends.length), laneOf };
};
