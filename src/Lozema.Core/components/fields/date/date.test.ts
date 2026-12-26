import { describe, expect, test } from 'vitest';
import { formatAgo, formatHijri } from '../../../text/format';
import { addDays, addMonths, dateOf, daysBetween, formatClock, fromMoment, monthWeeks, parseDate, parseTime, toMoment, weekStart } from './date';

/* IM-02.4 */
describe('dates', () => {
  test('typed dates in either digits give the stored form', () => {
    for (const typed of ['22/12/2026', '٢٢/١٢/٢٠٢٦', '22-12-2026', '22.12.2026', '22 12 2026', '2026-12-22', '\u200F۲۲/۱۲/۲۰۲۶']) expect([typed, parseDate(typed)]).toEqual([typed, '2026-12-22']);
    for (const typed of ['', '30/2/2026', '29/2/2026', '12/22/2026', '22/12/26', '22/12', 'x']) expect([typed, parseDate(typed)]).toEqual([typed, null]);
    expect(parseDate('29/2/2028')).toBe('2028-02-29');
  });
  test('sums cross months, years and leap days', () => {
    expect([addDays('2026-12-31', 1), addDays('2028-03-01', -1), addMonths('2026-01-31', 1), addMonths('2026-01-15', -1), addMonths('2028-02-29', 12)]).toEqual(['2027-01-01', '2028-02-29', '2026-02-28', '2025-12-15', '2029-02-28']);
    expect([daysBetween('2026-12-22', '2027-01-01'), dateOf(2026, 13, 1)]).toEqual([10, null]);
  });
  test('weeks start on the chosen day and hold every day of the month once', () => {
    expect([weekStart('2026-12-22', 0), weekStart('2026-12-22', 6), weekStart('2026-12-20', 0)]).toEqual(['2026-12-20', '2026-12-19', '2026-12-20']);
    for (const first of [0, 1, 6] as const) {
      const weeks = monthWeeks('2026-02-10', first);
      expect(weeks.every(week => week.length === 7)).toBe(true);
      expect(weeks.flat().filter(Boolean)).toEqual(Array.from({ length: 28 }, (_, i) => `2026-02-${String(i + 1).padStart(2, '0')}`));
    }
  });
});

describe('times', () => {
  test('midnight and noon are right in both formats', () => {
    const cases = [['00:00', '12:00 ص', '12:00 AM'], ['12:00', '12:00 م', '12:00 PM'], ['09:05', '9:05 ص', '9:05 AM'], ['23:59', '11:59 م', '11:59 PM']] as const;
    for (const [time, ar, en] of cases) {
      expect([formatClock(time, { language: 'ar' }, true), formatClock(time, { language: 'en' }, true), formatClock(time, { language: 'ar' })]).toEqual([ar, en, time]);
      for (const typed of [ar, en, time]) expect([typed, parseTime(typed)]).toEqual([typed, time]);
    }
    expect(formatClock('21:30', { language: 'ar', digits: 'arab' }, true)).toBe('٩:٣٠ م');
  });
  test('short and Arabic forms are read, impossible ones are not', () => {
    for (const [typed, time] of [['9', '09:00'], ['٩:٣٠ م', '21:30'], ['9.30 pm', '21:30'], ['9:30 مساءً', '21:30'], ['7 صباحًا', '07:00']] as const) expect([typed, parseTime(typed)]).toEqual([typed, time]);
    for (const typed of ['24:00', '9:60', '13:00 PM', '0:30 AM', '9:3', 'x', '']) expect([typed, parseTime(typed)]).toEqual([typed, null]);
  });
});

describe('moments', () => {
  test('a time on a day when the clocks change is stored with the right offset', () => {
    const zone = 'Europe/Berlin';
    /* 29 March 2026: 02:00 becomes 03:00. 25 October 2026: 03:00 becomes 02:00. */
    expect([toMoment('2026-03-29', '01:30', zone), toMoment('2026-03-29', '02:30', zone), toMoment('2026-03-29', '03:30', zone)]).toEqual(['2026-03-29T01:30:00+01:00', null, '2026-03-29T03:30:00+02:00']);
    expect([toMoment('2026-10-25', '02:30', zone), toMoment('2026-10-25', '03:30', zone)]).toEqual(['2026-10-25T02:30:00+02:00', '2026-10-25T03:30:00+01:00']);
    expect([toMoment('2026-12-22', '10:30', 'Asia/Riyadh'), toMoment('2026-01-05', '08:00', 'America/New_York')]).toEqual(['2026-12-22T10:30:00+03:00', '2026-01-05T08:00:00-05:00']);
  });
  test('a stored moment comes back as it was entered', () => {
    for (const zone of ['Asia/Riyadh', 'Africa/Cairo', 'Europe/Berlin', 'Asia/Kolkata', 'America/New_York'])
      for (const [date, time] of [['2026-04-24', '12:15'], ['2026-10-30', '00:00'], ['2026-12-31', '23:59']] as const) expect([zone, fromMoment(toMoment(date, time, zone)!, zone)]).toEqual([zone, { date, time }]);
    expect(fromMoment('2026-12-22T22:30:00Z', 'Asia/Riyadh')).toEqual({ date: '2026-12-23', time: '01:30' });
  });
});

describe('shown dates', () => {
  test('known days of the Umm al-Qura calendar', () => {
    const known = { '2023-07-19': '1 Muharram 1445', '2024-03-11': '1 Ramadan 1445', '2024-04-10': '1 Shawwal 1445', '2024-06-16': '10 Dhuʻl-Hijjah 1445', '2024-07-07': '1 Muharram 1446', '2025-03-01': '1 Ramadan 1446', '2025-03-30': '1 Shawwal 1446', '2025-06-06': '10 Dhuʻl-Hijjah 1446', '2025-06-26': '1 Muharram 1447', '2026-02-18': '1 Ramadan 1447', '2026-03-20': '1 Shawwal 1447', '2026-12-22': '13 Rajab 1448' };
    for (const [date, hijri] of Object.entries(known)) expect([date, formatHijri(date, { language: 'en' })]).toEqual([date, `${hijri} AH`]);
    expect(formatHijri('2026-12-22', { language: 'ar' })).toBe('13 رجب 1448 هـ');
  });
  test('Arabic plural forms of the time that has passed', () => {
    const ago = (minutes: number) => formatAgo(new Date(Date.UTC(2026, 11, 22) - minutes * 60_000), new Date(Date.UTC(2026, 11, 22)), { language: 'ar' });
    expect([1, 2, 3, 11].map(ago)).toEqual(['قبل دقيقة واحدة', 'قبل دقيقتين', 'قبل 3 دقائق', 'قبل 11 دقيقة']);
  });
});
