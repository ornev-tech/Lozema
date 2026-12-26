import { formatCount, formatLongDate, type Reader } from '@lozema/core';
import type { DateRange } from '../index';
import type { DateRule } from './read';
import { counted, sentences } from './words';

export { MOST, readDateRule, resolveRange, type DateRule, type DateUnit } from './read';

/* A period that is kept as a rule and gives new dates each day. The server reads the same rules with DateRule of the C# package; tests/dates/cases.json holds both together. */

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
