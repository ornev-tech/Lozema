/** @jsxImportSource react */
import { formatClock, fromMoment, minutesOf, parseTime, timeOf, toMoment } from '@lozema/core';
import { useId, useRef, useState, type AriaAttributes, type KeyboardEvent } from 'react';
import { IconButton } from '../actions/Button';
import { OptionList } from '../choices/Combobox';
import { useFieldLink, useOwnError, useOwnHint } from '../fields/Field';
import { useDateSettings, useReader, useTexts } from '../shared/reader';
import { DateBox } from './DatePicker';
import { deviceZone, explainDate, isOutside, useDateText, useNow, useTyped, useZone, type DateProblem, type DayLimits, type Limits } from './useDates';

const DAY = 1440;

interface TimeBoxProps extends AriaAttributes {
  id?: string | undefined;
  typed: ReturnType<typeof useTyped>;
  value: string | null;
  /** Minutes between two suggestions, and for the Up and Down keys. Other times can be typed. */
  step?: number | undefined;
  disabled?: boolean | undefined;
}

function TimeBox({ typed, value, step = 30, disabled, ...own }: TimeBoxProps) {
  const reader = useReader();
  const texts = useTexts();
  const { hour12 = false } = useDateSettings();
  const { aria, field } = useFieldLink(own);
  const listId = useId();
  const box = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const times = Array.from({ length: Math.ceil(DAY / step) }, (_, i) => timeOf(i * step));
  const isOpen = active !== null;
  /* The suggestion at or before the time, else the start of the working day. */
  const open = () => setActive(Math.floor(minutesOf(value ?? '08:00') / step));
  const close = () => setActive(null);
  const choose = (time: string) => {
    typed.set(time);
    close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      const by = key === 'ArrowDown' ? 1 : -1;
      if (isOpen) setActive((active + by + times.length) % times.length);
      else if (event.altKey) open();
      /* Down is later, as in the list. To the next full step, over midnight too. */
      else typed.set(timeOf((((value === null ? 8 * 60 : by > 0 ? (Math.floor(minutesOf(value) / step) + 1) * step : (Math.ceil(minutesOf(value) / step) - 1) * step) % DAY) + DAY) % DAY));
    } else if (key === 'Enter' && isOpen) {
      event.preventDefault();
      choose(times[active]!);
    } else if (key === 'Escape' && isOpen) {
      event.preventDefault();
      event.stopPropagation();
      close();
    }
  };
  return (
    <>
      <span
        ref={box}
        className="lz-box"
        onBlur={event => {
          if (event.currentTarget.contains(event.relatedTarget)) return;
          close();
          typed.leave();
        }}
      >
        <input {...own} {...aria} ref={input} role="combobox" type="text" aria-autocomplete="none" aria-expanded={isOpen} aria-controls={isOpen ? listId : undefined} aria-activedescendant={isOpen ? `${listId}-${active}` : undefined} autoComplete="off" dir={hour12 ? 'auto' : 'ltr'} className="lz-input lz-num" placeholder={formatClock('10:30', reader, hour12)} disabled={disabled} value={typed.text} onKeyDown={onKeyDown}
          onChange={event => {
            close();
            typed.type(event.target.value);
          }}
        />
        <span className="lz-combo-end">
          <IconButton icon="clock" label={texts.showTimes} tabIndex={-1} aria-expanded={isOpen} disabled={disabled} onClick={() => {
            input.current?.focus();
            if (isOpen) close();
            else open();
          }} />
        </span>
      </span>
      {isOpen ? <OptionList id={listId} label={field?.labelId} hits={times.map(time => ({ value: time, text: formatClock(time, reader, hour12) }))} query="" active={active} chosen={value ? [value] : []} multiple={false} message={null} anchor={box} onActive={setActive} onChoose={item => choose(item.value)} onClose={close} /> : null}
    </>
  );
}

const readTime = (limits: Limits) => (typed: string) => {
  const value = parseTime(typed);
  return { value, problem: !value ? ('notTime' as const) : isOutside(value, limits) ? ('outside' as const) : null };
};
const useTimeText = (value: string | null, limits: Limits, onChange: (value: string | null, problem: DateProblem | null) => void) => {
  const reader = useReader();
  const { hour12 } = useDateSettings();
  return useTyped(value, time => formatClock(time, reader, hour12), readTime(limits), onChange);
};

export interface TimePickerProps extends AriaAttributes, Omit<TimeBoxProps, 'typed'> {
  /** As `22:30`, whatever is shown. */
  value: string | null;
  onChange: (value: string | null, problem: DateProblem | null) => void;
  min?: string | undefined;
  max?: string | undefined;
}

/** A time, typed or chosen from a list. */
export function TimePicker({ value, onChange, min, max, ...rest }: TimePickerProps) {
  const reader = useReader();
  const texts = useTexts();
  const { hour12 } = useDateSettings();
  const typed = useTimeText(value, { min, max }, (time, problem) => onChange(time, problem ?? (time && isOutside(time, { min, max }) ? 'outside' : null)));
  const clock = (time: string) => formatClock(time, reader, hour12);
  const problem = typed.problem ?? (value && isOutside(value, { min, max }) && !typed.isWrong ? 'outside' : null);
  useOwnError(problem === 'notTime' ? texts.notTime.replace('#', clock('10:30')) : problem ? texts.timeBetween.replace('#', clock(min ?? '00:00')).replace('#', clock(max ?? '23:59')) : null);
  return <TimeBox {...rest} typed={typed} value={value} />;
}

export interface DateTimePickerProps extends DayLimits {
  /** A moment with its offset: `2026-12-22T10:30:00+03:00`. */
  value: string | null;
  onChange: (value: string | null, problem: DateProblem | null) => void;
  /** The zone the person means. Without it, that of the provider or the device. */
  timeZone?: string | undefined;
  step?: number | undefined;
  disabled?: boolean | undefined;
}

/** A date and a time in one zone. Put it in a `Field` with `group`, which gives it its name. */
export function DateTimePicker({ value, onChange, timeZone, step, disabled, min, max, closed }: DateTimePickerProps) {
  const reader = useReader();
  const texts = useTexts();
  const id = useId();
  const { hour12 } = useDateSettings();
  const zone = useZone(timeZone);
  const present = useNow();
  const given = value ? fromMoment(value, zone) : null;
  /* One part alone is not a moment, so it waits here for the other. */
  const [parts, setParts] = useState<{ date: string | null; time: string | null; value: string | null }>({ date: given?.date ?? null, time: given?.time ?? null, value });
  const now = parts.value === value ? parts : { date: given?.date ?? null, time: given?.time ?? null, value };
  const [hasLeft, setLeft] = useState(false);
  const moment = now.date && now.time ? toMoment(now.date, now.time, zone) : null;
  const whole: DateProblem | null = now.date && now.time ? (moment ? null : 'skipped') : now.date || now.time ? 'incomplete' : null;
  const change = (next: { date: string | null; time: string | null }, problem: DateProblem | null) => {
    const found = next.date && next.time && !problem ? toMoment(next.date, next.time, zone) : null;
    setParts({ ...next, value: found });
    onChange(found, problem ?? (found || (!next.date && !next.time) ? null : next.date && next.time ? 'skipped' : 'incomplete'));
  };
  const limits = { min, max, closed };
  const date = useDateText(now.date, limits, (next, problem) => change({ date: next, time: now.time }, problem));
  const time = useTimeText(now.time, {}, (next, problem) => change({ date: now.date, time: next }, problem));
  const typing = date.problem ?? time.problem;
  const problem = typing ?? (date.isWrong || time.isWrong ? null : whole === 'skipped' || hasLeft ? whole : null);
  const clock = (value_: string) => formatClock(value_, reader, hour12);
  useOwnError(problem === 'notTime' ? texts.notTime.replace('#', clock('10:30')) : problem === 'incomplete' ? texts[now.date ? 'timeMissing' : 'dateMissing'] : problem === 'tooLong' ? null : explainDate(problem, limits, texts, reader, [now.date]));
  const isOwnZone = zone === deviceZone();
  const zoneName = new Intl.DateTimeFormat(reader.language === 'ar' ? 'ar' : 'en', { timeZone: zone, timeZoneName: 'longGeneric' }).formatToParts(new Date(value ?? present)).find(part => part.type === 'timeZoneName')?.value;
  useOwnHint(isOwnZone ? null : texts.zone.replace('#', zoneName ?? zone));
  return (
    <div
      className="lz-pair"
      onBlur={event => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setLeft(true);
      }}
    >
      <DateBox id={`${id}-date`} aria-label={texts.date} aria-invalid={(problem !== null && problem !== 'notTime' && !(problem === 'incomplete' && now.date)) || undefined} typed={date} value={now.date} {...limits} disabled={disabled} />
      <TimeBox id={`${id}-time`} aria-label={texts.time} aria-invalid={problem === 'notTime' || problem === 'skipped' || (problem === 'incomplete' && now.time === null) || undefined} typed={time} value={now.time} step={step} disabled={disabled} />
    </div>
  );
}
