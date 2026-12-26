/** @jsxImportSource react */
import { formatMoney, formatNumber, normalize, parseNumber, withoutDirectionMarks, type Reader } from '@lozema/core';
import { useState, type KeyboardEvent } from 'react';
import { Button } from '../actions/Button';
import { useReader, useTexts } from '../shared/reader';
import type { Texts } from '../shared/texts';
import { withNumbers } from '../shared/withNumbers';
import { useOwnError, useOwnHint } from './Field';
import { TextInput, type TextInputProps } from './TextInput';

/** Why a typed number cannot be used. */
export type NumberProblem = 'notNumber' | 'tooSmall' | 'tooLarge' | 'tooManyDecimals' | 'tooManyDigits';

export interface NumberInputProps extends Omit<TextInputProps, 'clearable' | 'value' | 'defaultValue' | 'onChange' | 'type' | 'dir' | 'inputMode' | 'end' | 'min' | 'max' | 'step'> {
  value: number | null;
  /** `value` is `null` when the field is empty or does not hold a number. Do not save while there is a `problem`. */
  onChange: (value: number | null, problem: NumberProblem | null) => void;
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  /** The most decimals that are allowed. A longer number is an error and is never rounded without a word. */
  decimals?: number | undefined;
  /** Always shown, such as 1,250.00. */
  minDecimals?: number | undefined;
  unit?: string | undefined;
  /** Buttons for one step up and down. The Up and Down keys do the same. */
  steps?: boolean | undefined;
}

/* A comma that is not between thousands may be meant as a decimal sign. 12,5 must not become 125. */
const GROUPED = /^-?(\d{1,3}(,\d{3})+|\d*)(\.\d*)?$/;
const decimalsOf = (value: number) => /\.(\d+)$/.exec(value.toLocaleString('en', { useGrouping: false, maximumFractionDigits: 20 }))?.[1]?.length ?? 0;

export const readNumber = (typed: string, { min, max, decimals }: Pick<NumberInputProps, 'min' | 'max' | 'decimals'>): { value: number | null; problem: NumberProblem | null } => {
  const plain = normalize(typed).replace(/[٬\s]/g, sign => (sign === '٬' ? ',' : '')).replace('\u2212', '-');
  if (plain === '') return { value: null, problem: null };
  const value = GROUPED.test(plain) ? parseNumber(plain) : null;
  if (value === null) return { value: null, problem: 'notNumber' };
  /* From 16 digits on, a browser cannot keep every number exactly. */
  if (plain.replace(/^-?[0,.]*|[^\d]/g, '').length > 15) return { value: null, problem: 'tooManyDigits' };
  if (decimals !== undefined && (/\.(\d+)$/.exec(plain)?.[1]?.replace(/0+$/, '').length ?? 0) > decimals) return { value, problem: 'tooManyDecimals' };
  if (min !== undefined && value < min) return { value, problem: 'tooSmall' };
  if (max !== undefined && value > max) return { value, problem: 'tooLarge' };
  return { value, problem: null };
};

const explainProblem = (problem: NumberProblem, { min = 0, max = 0, decimals = 0 }: Pick<NumberInputProps, 'min' | 'max' | 'decimals'>, texts: Texts, reader: Reader) =>
  withNumbers(reader, texts[problem], { notNumber: 12, tooSmall: min, tooLarge: max, tooManyDecimals: decimals, tooManyDigits: 15 }[problem]);

/** A number, typed with 0-9 or ٠-٩. The error appears after leaving the field. */
export function NumberInput({ value, onChange, min, max, step = 1, decimals, minDecimals = 0, unit, steps = false, onBlur, onKeyDown, ...rest }: NumberInputProps) {
  const reader = useReader();
  const texts = useTexts();
  /* What was typed stays as it is until the field is left, and also afterwards when it is not a number. A new value from outside replaces it. */
  const [draft, setDraft] = useState<{ text: string; value: number | null } | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const limits = { min, max, decimals };
  const typed = draft && Object.is(draft.value, value) ? draft.text : null;
  const shown = typed ?? (value === null ? '' : withoutDirectionMarks(formatNumber(value, reader, { minimumFractionDigits: minDecimals, maximumFractionDigits: 20 })));
  const { problem } = readNumber(shown, limits);
  const hasError = hasLeft && problem !== null;
  useOwnError(hasError ? explainProblem(problem, limits, texts, reader) : null);
  useOwnHint(max === undefined ? (min ? withNumbers(reader, texts.atLeast, min) : null) : min === undefined ? withNumbers(reader, texts.atMost, max) : withNumbers(reader, texts.between, min, max));

  const move = (by: number) => {
    const from = readNumber(shown, {}).value ?? 0;
    const digits = Math.min(20, Math.max(decimalsOf(from), decimalsOf(step)));
    const next = Math.min(max ?? Infinity, Math.max(min ?? -Infinity, Number((from + by * step).toFixed(digits))));
    setDraft(null);
    onChange(next, readNumber(String(next), limits).problem);
  };
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    onKeyDown?.(event);
    if (event.defaultPrevented || rest.readOnly || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    move(event.key === 'ArrowUp' ? 1 : -1);
  };
  const isOff = rest.disabled || rest.readOnly;
  const stepButton = (by: 1 | -1) => (
    <Button aria-label={by === 1 ? texts.increase : texts.decrease} tabIndex={-1} disabled={isOff || (value !== null && (by === 1 ? value >= (max ?? Infinity) : value <= (min ?? -Infinity)))} onClick={() => move(by)}>
      {by === 1 ? '+' : '\u2212'}
    </Button>
  );
  return (
    <TextInput
      {...rest}
      aria-invalid={hasError || rest['aria-invalid']}
      dir="ltr"
      autoComplete="off"
      inputMode={decimals === 0 && (min ?? -1) >= 0 ? 'numeric' : 'decimal'}
      className="lz-num"
      value={shown}
      end={
        steps ? (
          <>
            {unit ? <span className="lz-unit"><bdi>{unit}</bdi></span> : null}
            {stepButton(-1)}
            {stepButton(1)}
          </>
        ) : (
          unit
        )
      }
      onKeyDown={keys}
      onChange={text => {
        const read = readNumber(text, limits);
        setDraft({ text, value: read.value });
        if (hasLeft && read.problem === null) setLeft(false);
        onChange(read.value, read.problem);
      }}
      onBlur={event => {
        setLeft(true);
        if (problem === null) setDraft(null);
        onBlur?.(event);
      }}
    />
  );
}

export interface MoneyInputProps extends Omit<NumberInputProps, 'decimals' | 'minDecimals' | 'unit' | 'steps'> {
  /** The ISO code, such as SAR. It decides the decimals: 3 for KWD, 0 for JPY. */
  currency: string;
}

export function MoneyInput({ currency, ...rest }: MoneyInputProps) {
  const reader = useReader();
  const decimals = new Intl.NumberFormat('en', { style: 'currency', currency }).resolvedOptions().maximumFractionDigits ?? 2;
  /* The same name as in formatMoney, without the amount before it. */
  const name = withoutDirectionMarks(formatMoney(0, currency, reader)).replace(/^\S+\s/, '');
  return <NumberInput {...rest} decimals={decimals} minDecimals={decimals} unit={name} />;
}
