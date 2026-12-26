import { expect, test } from 'vitest';
import { hoursOf, lanesOf, momentsOf, periodOf, shifted, takingsOf, type SchedulerEvent } from './hours';
import { columnsOf, linesOf, pathOf, rangeOf, shiftedDays, type GanttTask } from './tasks';

const zone = 'Asia/Riyadh';
const event = (part: Partial<SchedulerEvent> = {}): SchedulerEvent => ({ id: 'a', title: 'A', start: '2026-12-22T07:00:00Z', end: '2026-12-22T08:30:00Z', row: 'one', ...part });
const day = { from: '2026-12-22', to: '2026-12-22' };

test('an event stands at the time of the clocks there, on each of its days', () => {
  expect(takingsOf([event()], day, zone)).toMatchObject([{ day: '2026-12-22', from: 600, to: 690, row: 'one' }]);
  expect(takingsOf([event({ days: ['2026-12-22', '2026-12-24', '2027-01-05'] })], { from: '2026-12-20', to: '2026-12-26' }, zone).map(one => one.key)).toEqual(['a 2026-12-22', 'a 2026-12-24']);
  expect(takingsOf([event()], { from: '2026-12-23', to: '2026-12-23' }, zone)).toEqual([]);
});

test('what goes on after midnight is there on both days, what ends at midnight is not', () => {
  const night = event({ start: '2026-12-22T19:00:00Z', end: '2026-12-22T23:00:00Z' });
  expect(takingsOf([night], { from: '2026-12-23', to: '2026-12-23' }, zone)).toMatchObject([{ day: '2026-12-22', from: 1320, to: 1560 }]);
  expect(takingsOf([event({ start: '2026-12-22T19:00:00Z', end: '2026-12-22T21:00:00Z' })], { from: '2026-12-23', to: '2026-12-23' }, zone)).toEqual([]);
  expect(hoursOf(takingsOf([night], { from: '2026-12-23', to: '2026-12-23' }, zone), '2026-12-23', { from: '08:00', to: '18:00' })).toEqual({ from: 0, to: 1080 });
});

test('moving keeps the length, stretching never turns it around', () => {
  const [one] = takingsOf([event()], day, zone);
  expect(shifted(one!, 30, 'all', 15)).toMatchObject({ from: 630, to: 720 });
  expect(shifted(one!, 600, 'start', 15)).toMatchObject({ from: 675, to: 690 });
  expect(shifted(one!, -600, 'end', 15)).toMatchObject({ from: 600, to: 615 });
  expect(momentsOf(shifted(one!, 30, 'all', 15), zone)).toEqual({ start: '2026-12-22T10:30:00+03:00', end: '2026-12-22T12:00:00+03:00' });
  expect(momentsOf(shifted(one!, 14 * 60, 'all', 15), zone)).toEqual({ start: '2026-12-23T00:00:00+03:00', end: '2026-12-23T01:30:00+03:00' });
});

test('a time that the clocks skip becomes the next one there is', () => {
  /* In Berlin the clocks go from 2 to 3 on 28 March 2027. */
  expect(momentsOf({ key: '', event: event(), day: '2027-03-28', from: 150, to: 240, row: 'one' }, 'Europe/Berlin').start).toBe('2027-03-28T03:30:00+02:00');
});

test('events at the same time take one lane each, and a lane is used again', () => {
  const at = (id: string, from: string, to: string) => event({ id, start: `2026-12-22T${from}:00Z`, end: `2026-12-22T${to}:00Z` });
  const { lanes, laneOf } = lanesOf(takingsOf([at('a', '07:00', '09:00'), at('b', '08:00', '08:05'), at('c', '09:00', '10:00'), at('d', '08:10', '08:30')], day, zone), day.from, 30);
  expect(lanes).toBe(3);
  expect(Object.fromEntries(laneOf)).toEqual({ 'a 2026-12-22': 0, 'b 2026-12-22': 1, 'd 2026-12-22': 2, 'c 2026-12-22': 0 });
  expect(periodOf('week', '2026-12-25', 0)).toEqual({ from: '2026-12-20', to: '2026-12-26' });
});

const tasks: GanttTask[] = [
  { id: 'all', text: 'All', start: '2020-01-01', end: '2020-01-01' },
  { id: 'a', text: 'A', parent: 'all', start: '2026-12-01', end: '2026-12-10', progress: 100 },
  { id: 'b', text: 'B', parent: 'all', start: '2026-12-10', end: '2026-12-29', after: ['a'] },
  { id: 'm', text: 'M', start: '2026-12-29', end: '2026-12-29', milestone: true, after: ['b', 'gone'] },
];
test('a task with others below it takes its dates and its progress from them', () => {
  const lines = linesOf(tasks, new Set());
  expect(lines.map(one => `${one.level} ${one.task.id}`)).toEqual(['1 all', '2 a', '2 b', '1 m']);
  expect(lines[0]).toMatchObject({ start: '2026-12-01', end: '2026-12-29', progress: 33, hasMore: true });
  expect(linesOf(tasks, new Set(['all'])).map(one => one.task.id)).toEqual(['all', 'm']);
});

test('a task that starts before the one it waits for has ended is named', () => {
  expect(linesOf(tasks, new Set()).map(one => one.tooEarly)).toEqual([[], [], ['A'], []]);
});

test('a task in a circle or under itself does not hang the page', () => {
  expect(linesOf([{ id: 'x', text: 'X', parent: 'x', start: '2026-12-01', end: '2026-12-02' }], new Set())).toHaveLength(1);
  expect(linesOf([{ id: 'x', text: 'X', parent: 'y', start: '2026-12-01', end: '2026-12-02' }, { id: 'y', text: 'Y', parent: 'x', start: '2026-12-01', end: '2026-12-02' }], new Set())).toEqual([]);
});

test('one end never passes the other, and the head covers every day once', () => {
  expect(shiftedDays({ start: '2026-12-05', end: '2026-12-07' }, 9, 'start')).toEqual({ start: '2026-12-07', end: '2026-12-07' });
  expect(shiftedDays({ start: '2026-12-05', end: '2026-12-07' }, -9, 'end')).toEqual({ start: '2026-12-05', end: '2026-12-05' });
  const range = rangeOf(linesOf(tasks, new Set()), 'weeks', 0);
  expect(range).toEqual({ from: '2026-11-22', to: '2027-01-04' });
  for (const step of ['day', 'week', 'month', 'year'] as const) expect(columnsOf(range, step, 0).reduce((all, one) => all + one.days, 0)).toBe(44);
  expect(pathOf({ x: 50, y: 20 }, { x: 100, y: 60 }, 40)).toBe('M50 20H58V60H100');
  expect(pathOf({ x: 100, y: 20 }, { x: 60, y: 60 }, 40)).toBe('M100 20H108V40H52V60H60');
});
