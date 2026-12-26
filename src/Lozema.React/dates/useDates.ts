import { addDays, daysBetween, formatDate, fromMoment, parseDate, type Reader } from '@lozema/core';
import { useEffect, useState } from 'react';
import { useDateSettings, useReader } from '../shared/reader';
import type { Texts } from '../shared/texts';

/** Why what was typed cannot be used. */
export type DateProblem = 'notDate' | 'notTime' | 'outside' | 'closed' | 'incomplete' | 'endFirst' | 'tooLong' | 'skipped';
/** Those that need words of their own, with a number or a choice in them. */
type PlainProblem = Exclude<DateProblem, 'notTime' | 'incomplete' | 'tooLong'>;

/* A function, so that the server and the browser each ask for their own zone. */
export const deviceZone = (): string => new Intl.DateTimeFormat().resolvedOptions().timeZone;

/** The present moment, renewed every minute, so that a page left open over midnight is right. */
export const useNow = (): string => {
  const { now: fixed } = useDateSettings();
  const [now, setNow] = useState(() => new Date().toISOString());
  useEffect(() => {
    if (fixed) return undefined;
    const timer = setInterval(() => setNow(new Date().toISOString()), 60_000);
    return () => clearInterval(timer);
  }, [fixed]);
  return fixed ?? now;
};
export const useZone = (own?: string): string => {
  const { timeZone } = useDateSettings();
  return own ?? timeZone ?? deviceZone();
};
export const useToday = (): string => {
  const now = useNow();
  const zone = useZone();
  return fromMoment(now, zone).date;
};

/** The number of a week as in ISO 8601, from any of its days that begin on `first`: the week belongs to the year of its Thursday. */
export const weekNumber = (first: string): number => {
  const thursday = addDays(first, (4 - new Date(`${first}T00:00Z`).getUTCDay() + 7) % 7);
  return Math.floor(daysBetween(`${thursday.slice(0, 4)}-01-01`, thursday) / 7) + 1;
};

export interface Limits {
  /** The first and the last day that can be chosen, as `2026-12-22`. */
  min?: string | undefined;
  max?: string | undefined;
}
export interface DayLimits extends Limits {
  /** Days in between that cannot be chosen, such as holidays. A text says why; it is shown and read out. */
  closed?: ((day: string) => string | boolean) | undefined;
}
export const isOutside = (value: string, { min, max }: Limits): boolean => (min !== undefined && value < min) || (max !== undefined && value > max);

export const dayProblem = (day: string | null, limits: DayLimits) => (!day ? null : isOutside(day, limits) ? 'outside' : limits.closed?.(day) ? 'closed' : null);

/** A typed value: what is shown, what it means, and what is wrong with it. The text stays as typed until the field is left. */
export const useTyped = (value: string | null, show: (value: string) => string, read: (typed: string) => { value: string | null; problem: DateProblem | null }, onChange: (value: string | null, problem: DateProblem | null) => void) => {
  const [draft, setDraft] = useState<{ text: string; value: string | null } | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const typed = draft && draft.value === value ? draft.text : null;
  const text = typed ?? (value === null ? '' : show(value));
  const { problem } = !typed?.trim() ? { problem: null } : read(typed);
  return {
    text,
    problem: hasLeft ? problem : null,
    isWrong: problem !== null,
    type: (next: string) => {
      const found = next.trim() ? read(next) : { value: null, problem: null };
      setDraft({ text: next, value: found.value });
      if (hasLeft && !found.problem) setLeft(false);
      onChange(found.value, found.problem);
    },
    set: (next: string | null) => {
      setDraft(null);
      onChange(next, null);
    },
    reset: () => setDraft(null),
    leave: () => {
      setLeft(true);
      if (!problem) setDraft(null);
    },
  };
};

export const readDate =
  (limits: DayLimits) =>
  (typed: string): { value: string | null; problem: DateProblem | null } => {
    const value = parseDate(typed);
    if (typed.trim() && !value) return { value: null, problem: 'notDate' };
    return { value, problem: dayProblem(value, limits) };
  };

const EXAMPLE = '2026-12-22';
export const explainDate = (problem: PlainProblem | null, { min, max, closed }: DayLimits, texts: Texts, reader: Reader, days: readonly (string | null)[] = []): string | null => {
  if (!problem) return null;
  if (problem === 'notDate') return texts.notDate.replace('#', formatDate(EXAMPLE, reader));
  if (problem === 'closed') return days.map(day => day && closed?.(day)).find(why => typeof why === 'string') || texts.closed;
  if (problem !== 'outside') return texts[problem];
  const [from, to] = [min && formatDate(min, reader), max && formatDate(max, reader)];
  return from && to ? texts.dateBetween.replace('#', from).replace('#', to) : from ? texts.dateFrom.replace('#', from) : texts.dateUntil.replace('#', to ?? '');
};

export const useDateText = (value: string | null, limits: DayLimits, onChange: (value: string | null, problem: DateProblem | null) => void) => {
  const reader = useReader();
  return useTyped(value, date => formatDate(date, reader), readDate(limits), onChange);
};
