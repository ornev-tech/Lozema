/** @jsxImportSource react */
import { formatCount, formatLongDate, formatNumber, fromMoment } from '@lozema/core';
import { useId, useRef, useState } from 'react';
import { Button, Calendar, IconButton, PopoverButton, Select, Tags, useDateSettings, useFieldLink, useReader } from '../index';
import { useRoving } from '../shared/useRoving';
import { dayCount, useWords } from './words';

/* The button of a picker is named by its field and by what is chosen. */
const useNamed = () => {
  const newId = useId();
  const { aria, field } = useFieldLink();
  const id = aria.id ?? newId;
  return { 'id': id, 'aria-labelledby': field ? `${field.labelId} ${id}` : undefined, 'aria-describedby': aria['aria-describedby'] };
};

export interface MultiDatePickerProps {
  /** Separate days as `2026-12-22`, the earliest first. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  min?: string | undefined;
  max?: string | undefined;
  /** Days in between that cannot be chosen. A text says why; it is shown and read out. */
  closed?: ((day: string) => string | boolean) | undefined;
  disabled?: boolean | undefined;
}

/** Several separate days, such as holidays. The calendar stays open; a second press takes a day back. */
export function MultiDatePicker({ value, onChange, min, max, closed, disabled }: MultiDatePickerProps) {
  const words = useWords();
  const reader = useReader();
  const named = useNamed();
  const toggle = (day: string) => onChange(value.includes(day) ? value.filter(other => other !== day) : [...value, day].toSorted());
  return (
    <div className="lz-dates">
      <PopoverButton {...named} icon="calendar" label={value.length ? formatCount(value.length, dayCount, reader) : words.chooseDays} heading={words.chooseDays} disabled={disabled}>
        <Calendar value={null} days={value} min={min} max={max} closed={closed} onChange={toggle} />
      </PopoverButton>
      {value.length ? <Tags label={words.days} items={value.map(day => ({ value: day, text: formatLongDate(day, reader) }))} onRemove={disabled ? undefined : toggle} /> : null}
    </div>
  );
}

export interface MonthPickerProps {
  /** As `2026-12`. */
  value: string | null;
  onChange: (value: string) => void;
  min?: string | undefined;
  max?: string | undefined;
  disabled?: boolean | undefined;
}
const AROUND = 10;
const two = (value: number) => String(value).padStart(2, '0');

function Months({ value, onChange, min = '', max = '9999-12' }: MonthPickerProps) {
  const words = useWords();
  const reader = useReader();
  const { now, timeZone } = useDateSettings();
  const [opened] = useState(() => new Date().toISOString());
  const today = fromMoment(now ?? opened, timeZone ?? new Intl.DateTimeFormat().resolvedOptions().timeZone).date.slice(0, 7);
  const nearest = value ?? (today < min ? min : today > max ? max : today);
  const [year, setYear] = useState(Number(nearest.slice(0, 4)));
  const [first, last] = [min ? Number(min.slice(0, 4)) : Math.min(year, Number(today.slice(0, 4))) - AROUND, max < '9999' ? Number(max.slice(0, 4)) : Math.max(year, Number(today.slice(0, 4))) + AROUND];
  const yearId = useId();
  const list = useRef<HTMLDivElement>(null);
  const roving = useRoving(list);
  const plain = (number: number) => formatNumber(number, reader, { useGrouping: false });
  const name = new Intl.DateTimeFormat(reader.language === 'ar' ? 'ar' : 'en-GB', { month: 'long', timeZone: 'UTC', calendar: 'gregory' });
  return (
    <div className="lz-months">
      <div className="lz-cal-head">
        <IconButton icon="back" label={words.previousYear} disabled={year <= first} onClick={() => setYear(year - 1)} />
        <Select id={yearId} aria-label={words.year} value={String(year)} onChange={next => next && setYear(Number(next))} items={Array.from({ length: last - first + 1 }, (_, i) => ({ value: String(first + i), text: plain(first + i) }))} />
        <IconButton icon="next" label={words.nextYear} disabled={year >= last} onClick={() => setYear(year + 1)} />
      </div>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrow keys of the buttons inside */}
      <div ref={list} {...roving} className="lz-month-grid">
        {Array.from({ length: 12 }, (_, i) => `${year}-${two(i + 1)}`).map(month => (
          <Button key={month} variant="quiet" aria-pressed={month === value} aria-current={month === today ? 'date' : undefined} disabled={month < min || month > max} onClick={() => onChange(month)}>
            {name.format(new Date(`${month}-01T00:00Z`))}
          </Button>
        ))}
      </div>
    </div>
  );
}

/** A whole month, such as the period of a report. */
export function MonthPicker({ value, onChange, disabled, ...limits }: MonthPickerProps) {
  const words = useWords();
  const reader = useReader();
  const named = useNamed();
  const shown = value ? formatLongDate(`${value}-01`, reader).replace(/^\S+\s/, '') : words.chooseMonth;
  return (
    <span>
      <PopoverButton {...named} icon="calendar" label={shown} heading={words.chooseMonth} disabled={disabled}>
        {close => <Months {...limits} value={value} onChange={month => {
          onChange(month);
          close();
        }} />}
      </PopoverButton>
    </span>
  );
}
