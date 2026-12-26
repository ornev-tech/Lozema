import { expect, test } from 'vitest';
import { partsOf, periodOf, placed, step } from './events';

const week = { from: '2026-12-19', to: '2026-12-25' };
const daysOf = (start: string, end?: string, zone = 'Africa/Cairo') =>
  [...partsOf([{ id: '1', title: 'a', start, end }], week, zone)].flatMap(([day, list]) => list.map(part => (part.from === undefined ? day : `${day} ${part.from}-${part.to}`)));

test('the period of each view', () => {
  expect(periodOf('month', '2026-12-22', 6)).toEqual({ from: '2026-12-01', to: '2026-12-31' });
  expect(periodOf('week', '2026-12-22', 6)).toEqual(week);
  expect(periodOf('day', '2026-12-22', 6)).toEqual({ from: '2026-12-22', to: '2026-12-22' });
  expect([step('month', '2026-01-31', 1), step('agenda', '2026-01-31', -1), step('week', '2026-12-29', 1), step('day', '2026-12-31', 1)]).toEqual(['2026-02-28', '2025-12-31', '2027-01-05', '2027-01-01']);
});

test('whole days run to their last day and stop at the ends of the period', () => {
  expect(daysOf('2026-12-22')).toEqual(['2026-12-22']);
  expect(daysOf('2026-12-10', '2026-12-20')).toEqual(['2026-12-19', '2026-12-20']);
  expect(daysOf('2026-12-24', '2027-01-20')).toEqual(['2026-12-24', '2026-12-25']);
});

test('moments follow the clocks of the zone, also over midnight', () => {
  expect(daysOf('2026-12-21T22:30:00Z', '2026-12-21T23:00:00Z')).toEqual(['2026-12-22 30-60']);
  expect(daysOf('2026-12-21T22:30:00Z', '2026-12-21T23:00:00Z', 'UTC')).toEqual(['2026-12-21 1350-1380']);
  expect(daysOf('2026-12-22T20:00:00Z', '2026-12-24T04:00:00Z')).toEqual(['2026-12-22 1320-1440', '2026-12-23', '2026-12-24 0-360']);
  expect(daysOf('2026-12-22T20:00:00Z', '2026-12-22T22:00:00Z')).toEqual(['2026-12-22 1320-1440']);
  expect(daysOf('2026-12-22T08:00:00Z')).toEqual(['2026-12-22 600-630']);
  expect(daysOf('2026-12-22T08:00:00Z', '2026-12-22T07:00:00Z')).toEqual(['2026-12-22 600-600']);
  expect(daysOf('2026-12-17T08:00:00Z', '2026-12-19T08:00:00Z')).toEqual(['2026-12-19 0-600']);
});

test('events at the same time stand beside each other, and the next group starts again', () => {
  const at = (id: string, from: number, to: number) => ({ event: { id, title: id, start: '2026-12-22' }, day: '2026-12-22', first: { date: '2026-12-22' }, last: { date: '2026-12-22' }, from, to });
  const lanes = placed([at('a', 0, 100), at('b', 20, 60), at('c', 60, 90), at('d', 100, 100), at('e', 1435, 1440)]).map(({ event, from, to, lane, lanes: of }) => [event.id, from, to, lane, of]);
  expect(lanes).toEqual([['a', 0, 100, 0, 2], ['b', 20, 60, 1, 2], ['c', 60, 90, 1, 2], ['d', 100, 130, 0, 1], ['e', 1410, 1440, 0, 1]]);
});
