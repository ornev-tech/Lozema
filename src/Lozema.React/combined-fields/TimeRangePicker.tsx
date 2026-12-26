/** @jsxImportSource react */
import { formatClock, formatCount, minutesOf, type Reader } from '@lozema/core';
import { useState } from 'react';
import { Field, TextInput, TimePicker, useDateSettings, useOwnError, useOwnHint, useReader, type DateProblem } from '../index';
import { hourCount, minuteCount, useWords, type Words } from './words';

export interface TimeRange {
  /** As `22:30`, whatever is shown. */
  from: string | null;
  to: string | null;
}
export type TimeRangeProblem = DateProblem | 'order' | 'tooShort' | 'tooLong';

const DAY = 1440;
/** The minutes of a range, or null when a part is missing. With `overnight` an end that is not later belongs to the next day. */
export const rangeLength = ({ from, to }: TimeRange, overnight = false): number | null => {
  if (from === null || to === null) return null;
  const length = minutesOf(to) - minutesOf(from);
  return length <= 0 && overnight ? length + DAY : length;
};

const lengthInWords = (minutes: number, words: Words, reader: Reader) => {
  const [hours, rest] = [Math.floor(minutes / 60), minutes % 60];
  if (!rest) return formatCount(hours, hourCount, reader);
  const last = formatCount(rest, minuteCount, reader);
  return hours ? words.and.replace('#', formatCount(hours, hourCount, reader)).replace('#', last) : last;
};

export interface TimeRangePickerProps {
  value: TimeRange;
  /** Do not save while there is a `problem`. */
  onChange: (value: TimeRange, problem: TimeRangeProblem | null) => void;
  /** An end before the start belongs to the next day, such as quiet hours from 22:00 to 07:00. */
  overnight?: boolean | undefined;
  min?: string | undefined;
  max?: string | undefined;
  /** The least length in minutes. */
  shortest?: number | undefined;
  /** The greatest length in minutes. */
  longest?: number | undefined;
  /** Minutes between two suggestions. Other times can be typed. */
  step?: number | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
}

/** From one time to another, with the length in words. Put it in a `Field` with `group`, which gives it its name. */
export function TimeRangePicker({ value, onChange, overnight = false, min, max, shortest = 0, longest = DAY, step, disabled, readOnly = false }: TimeRangePickerProps) {
  const reader = useReader();
  const words = useWords();
  const { hour12 } = useDateSettings();
  const [typing, setTyping] = useState<{ from: DateProblem | null; to: DateProblem | null }>({ from: null, to: null });
  const [hasLeft, setLeft] = useState(false);
  const judge = (range: TimeRange, typed = typing): TimeRangeProblem | null => {
    const length = rangeLength(range, overnight);
    return typed.from ?? typed.to ?? (length === null ? (range.from || range.to ? 'incomplete' : null) : length <= 0 ? 'order' : length < shortest ? 'tooShort' : length > longest ? 'tooLong' : null);
  };
  const problem = judge(value);
  const length = rangeLength(value, overnight);
  const inWords = (minutes: number) => lengthInWords(minutes, words, reader);
  /* What is wrong with one time stands below that time. */
  const shown = typing.from || typing.to || readOnly ? null
    : problem === 'incomplete' ? (hasLeft ? words[value.from ? 'toMissing' : 'fromMissing'] : null)
    : problem === 'order' ? words.order
    : problem === 'tooShort' ? words.tooShort.replace('#', inWords(shortest))
    : problem === 'tooLong' ? words.tooLong.replace('#', inWords(longest)) : null;
  useOwnError(shown);
  useOwnHint(length === null || length <= 0 ? null : words[value.to! <= value.from! ? 'nextDay' : 'length'].replace('#', inWords(length)));
  const change = (part: 'from' | 'to') => (time: string | null, wrong: DateProblem | null) => {
    const [next, typed] = [{ ...value, [part]: time }, { ...typing, [part]: wrong }];
    setTyping(typed);
    onChange(next, judge(next, typed));
  };
  return (
    <div className="lz-pair" onBlur={event => {
      if (!event.currentTarget.contains(event.relatedTarget)) setLeft(true);
    }}>
      {(['from', 'to'] as const).map(part => (
        <Field key={part} label={words[part]}>
          {readOnly
            ? <TextInput readOnly dir={hour12 ? 'auto' : 'ltr'} className="lz-num" value={value[part] ? formatClock(value[part], reader, hour12) : ''} />
            : <TimePicker value={value[part]} onChange={change(part)} min={min} max={max} step={step} disabled={disabled} aria-invalid={shown !== null && (problem !== 'incomplete' || !value[part]) ? true : undefined} />}
        </Field>
      ))}
    </div>
  );
}
