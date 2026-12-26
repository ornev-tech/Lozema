/** @jsxImportSource react */
import { formatDate, type Weekday } from '@lozema/core';
import { useId, useState } from 'react';
import { CheckboxGroup, DatePicker, Field, NumberInput, RadioGroup, Select, useDateSettings, useReader } from '../index';
import { checkRecurrence, describeRecurrence, monthlyWords, nextDates, weekdayName, weekdayOf, type Recurrence, type RecurrenceProblem, type RecurrenceUnit } from './recurrence';
import { useWords } from './words';

export interface RecurrenceEditorProps {
  value: Recurrence;
  /** Do not save while there is a `problem`. `toRRule` writes the rule for calendars and servers. */
  onChange: (value: Recurrence, problem: RecurrenceProblem | null) => void;
  /** How many of the next dates show. 0 leaves the list out. */
  preview?: number | undefined;
  /** Shows a missing part at once, after the person pressed Save. */
  showProblems?: boolean | undefined;
  disabled?: boolean | undefined;
}

type End = 'never' | 'until' | 'times';
const units: readonly RecurrenceUnit[] = ['day', 'week', 'month', 'year'];

/** When something comes again, with the rule in words and its next dates. Put it in a `Field` with `group` or in a `FormSection`, which gives it its name. */
export function RecurrenceEditor({ value, onChange, preview = 5, showProblems = false, disabled }: RecurrenceEditorProps) {
  const words = useWords();
  const reader = useReader();
  const { weekStart = 0 } = useDateSettings();
  const id = useId();
  const [touched, setTouched] = useState<ReadonlySet<string>>(new Set());
  const { start, every, unit, weekdays, monthly = 'date', until, times } = value;
  const end: End = until === undefined ? (times === undefined ? 'never' : 'times') : 'until';
  const problem = checkRecurrence(value);
  const change = (part: Partial<Recurrence>, name = '') => {
    if (name) setTouched(new Set([...touched, name]));
    const next = { ...value, ...part };
    onChange(next, checkRecurrence(next));
  };
  const errorOf = (name: string, message: string, ...kinds: RecurrenceProblem[]) => (problem && kinds.includes(problem) && (showProblems || touched.has(name)) ? message : undefined);
  const week = Array.from({ length: 7 }, (_, at) => (at + weekStart) % 7);
  const dates = preview ? nextDates(value, preview, { weekStart }) : [];
  const sentence = describeRecurrence(value, reader);
  return (
    <div className="lz-recurrence">
      <div className="lz-pair">
        <Field label={words.every} error={errorOf('every', words.everyWrong, 'every')}><NumberInput steps min={1} max={999} decimals={0} disabled={disabled} value={every} onChange={next => change({ every: next }, 'every')} /></Field>
        <Field label={words.unit}><Select disabled={disabled} items={units.map(one => ({ value: one, text: words[one] }))} value={unit} onChange={next => next && change({ unit: next })} /></Field>
      </div>
      {unit === 'week' ? (
        <Field group label={words.on} error={errorOf('weekdays', words.dayMissing, 'weekdays')}>
          <CheckboxGroup row disabled={disabled} items={week.map(day => ({ value: String(day), text: weekdayName(day, reader) }))} value={(weekdays ?? (start ? [weekdayOf(start)] : [])).map(String)} onChange={next => change({ weekdays: next.map(day => Number(day) as Weekday).toSorted((a, b) => a - b) }, 'weekdays')} />
        </Field>
      ) : null}
      <Field label={words.start} error={errorOf('start', words.startMissing, 'start')}><DatePicker disabled={disabled} value={start} onChange={next => change({ start: next }, 'start')} /></Field>
      {unit === 'month' && start ? (
        <Field group label={words.monthly} hint={monthly === 'date' && Number(start.slice(8)) > 28 ? words.monthDays : undefined}>
          <RadioGroup disabled={disabled} items={(['date', 'weekday'] as const).map(kind => ({ value: kind, text: monthlyWords(start, kind, reader) }))} value={monthly} onChange={next => change({ monthly: next })} />
        </Field>
      ) : null}
      <div className="lz-pair">
        <Field label={words.ends}>
          <Select<End> disabled={disabled} items={(['never', 'until', 'times'] as const).map(one => ({ value: one, text: words[one] }))} value={end} onChange={next => {
            if (!next || next === end) return;
            setTouched(new Set([...touched].filter(name => name !== 'until' && name !== 'times')));
            change({ until: next === 'until' ? null : undefined, times: next === 'times' ? 10 : undefined });
          }} />
        </Field>
        {end === 'until' ? <Field label={words.untilDay} error={errorOf('until', problem === 'untilEarly' ? words.untilEarly : words.untilMissing, 'until', 'untilEarly')}><DatePicker disabled={disabled} value={until ?? null} onChange={next => change({ until: next }, 'until')} /></Field> : null}
        {end === 'times' ? <Field label={words.timesCount} error={errorOf('times', words.timesWrong, 'times')}><NumberInput min={1} max={9999} decimals={0} disabled={disabled} value={times ?? null} onChange={next => change({ times: next }, 'times')} /></Field> : null}
      </div>
      <section className="lz-recurrence-next" aria-labelledby={`${id}-next`}>
        <output className="lz-recurrence-words">{sentence}</output>
        {preview ? (
          <>
            <strong id={`${id}-next`}>{words.next}</strong>
            {dates.length ? <ol>{dates.map(day => <li key={day}>{weekdayName(weekdayOf(day), reader)} <bdi className="lz-num">{formatDate(day, reader)}</bdi></li>)}</ol> : <span className="lz-muted">{words.noNext}</span>}
          </>
        ) : null}
      </section>
    </div>
  );
}
