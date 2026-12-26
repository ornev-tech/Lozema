/** @jsxImportSource react */
import { formatHijri } from '@lozema/core';
import { useId, useRef, useState, type AriaAttributes } from 'react';
import { IconButton } from '../actions/Button';
import { useOwnError, useOwnHint } from '../fields/Field';
import { TextInput } from '../fields/TextInput';
import { useDateSettings, useReader, useTexts } from '../shared/reader';
import type { CalendarProps } from './Calendar';
import { CalendarPanel } from './CalendarPanel';
import { explainDate, useDateText, type DateProblem, type DayLimits } from './useDates';

export interface DateBoxProps extends DayLimits, AriaAttributes {
  id?: string | undefined;
  typed: ReturnType<typeof useDateText>;
  value: string | null;
  disabled?: boolean | undefined;
  range?: CalendarProps['range'];
  twoMonths?: CalendarProps['twoMonths'];
  clearable?: boolean | undefined;
}

/** The field with its calendar, without an error of its own. A range and a moment are built from it. */
export function DateBox({ typed, value, disabled, range, twoMonths, clearable, min, max, closed, ...input }: DateBoxProps) {
  const texts = useTexts();
  const id = useId();
  const button = useRef<HTMLSpanElement>(null);
  /* The calendar lines up with the whole field. */
  const box = useRef<HTMLElement>(null);
  const [isOpen, setOpen] = useState(false);
  const close = (giveBack: boolean) => {
    setOpen(false);
    if (giveBack) button.current?.querySelector<HTMLElement>('[aria-haspopup]')?.focus();
  };
  return (
    <>
      <TextInput
        {...input}
        dir="ltr"
        className="lz-num"
        inputMode="numeric"
        autoComplete="off"
        placeholder={texts.datePattern}
        disabled={disabled}
        value={typed.text}
        onChange={typed.type}
        onBlur={typed.leave}
        end={
          <span ref={button} className="lz-combo-end">
            {clearable && typed.text && !disabled ? (
              <IconButton icon="x" label={texts.clear} onClick={event => {
                typed.set(null);
                event.currentTarget.closest('.lz-box')?.querySelector('input')?.focus();
              }} />
            ) : null}
            <IconButton icon="calendar" label={texts.openCalendar} aria-haspopup="dialog" aria-expanded={isOpen} aria-controls={isOpen ? id : undefined} disabled={disabled}
              onClick={() => {
                box.current = button.current?.closest<HTMLElement>('.lz-box') ?? button.current;
                setOpen(!isOpen);
              }}
            />
          </span>
        }
      />
      {isOpen ? (
        <CalendarPanel
          id={id}
          anchor={box}
          value={value}
          range={range}
          twoMonths={twoMonths}
          min={min}
          max={max}
          closed={closed}
          onClose={close}
          onChange={date => {
            typed.set(date);
            close(true);
          }}
        />
      ) : null}
    </>
  );
}

export interface DatePickerProps extends DayLimits, AriaAttributes {
  id?: string | undefined;
  /** As `2026-12-22`, in every language. */
  value: string | null;
  /** `value` is `null` when the field is empty or does not hold a date. Do not save while there is a `problem`. */
  onChange: (value: string | null, problem: DateProblem | null) => void;
  disabled?: boolean | undefined;
  /** A button that empties the field, for a date that is not required. */
  clearable?: boolean | undefined;
}

/** A date, typed or chosen. */
export function DatePicker({ value, onChange, disabled, clearable, min, max, closed, ...aria }: DatePickerProps) {
  const reader = useReader();
  const texts = useTexts();
  const { hijri } = useDateSettings();
  const limits = { min, max, closed };
  const typed = useDateText(value, limits, onChange);
  /* A date field reads dates only, so there is no other problem. */
  useOwnError(explainDate(typed.problem as 'notDate' | 'outside' | 'closed' | null, limits, texts, reader, [value]));
  useOwnHint(hijri && value ? texts.hijri.replace('#', formatHijri(value, reader)) : null);
  return <DateBox {...aria} typed={typed} value={value} disabled={disabled} clearable={clearable} {...limits} />;
}
