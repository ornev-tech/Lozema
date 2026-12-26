/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useId, useState, type AriaAttributes } from 'react';
import { Field, moveByArrow, NumberInput, useFieldLink, useReader } from '../index';
import { useWords } from './words';

/** A place on the line with a name, such as the lowest price that is allowed. */
export interface SliderMark {
  value: number;
  /** Without it, the number itself. */
  text?: string | undefined;
}
interface Common {
  min?: number | undefined;
  max?: number | undefined;
  step?: number | undefined;
  /** Behind the number: "%" or "كجم". */
  unit?: string | undefined;
  disabled?: boolean | undefined;
}
interface Marked extends Common {
  /** Signs under the line. Two or three that mean something; they do not stop the handle. */
  marks?: readonly SliderMark[] | undefined;
}
export interface SliderProps extends Marked {
  value: number;
  onChange: (value: number) => void;
}
export interface RangeSliderProps extends Marked {
  value: readonly [number, number];
  onChange: (value: [number, number]) => void;
}

/* A number that cannot be used stays in its field with an error, and the slider stays where it was. */
function LinkedNumber({ value, onChange, ...rest }: Common & AriaAttributes & { id?: string; value: number; onChange: (value: number) => void }) {
  const [typed, setTyped] = useState<number | null | undefined>();
  const decimals = /\.(\d+)$/.exec(String(rest.step ?? 1))?.[1]?.length ?? 0;
  return (
    <NumberInput {...rest} decimals={decimals} value={typed === undefined ? value : typed} onChange={(next, problem) => {
      setTyped(problem || next === null ? next : undefined);
      if (!problem && next !== null) onChange(next);
    }} />
  );
}

const part = (value: number, min: number, max: number) => (max > min ? ((value - min) / (max - min)) * 100 : 0);
const spoken = (value: number, unit: string | undefined, reader: ReturnType<typeof useReader>, marks: readonly SliderMark[] = []) => {
  const name = marks.find(mark => mark.value === value)?.text;
  return `${formatNumber(value, reader)}${unit ? ` ${unit}` : ''}${name ? `, ${name}` : ''}`;
};

/* The handle speaks the name of a mark when it stands on it, so the signs are only drawn. */
function Marks({ marks, min, max }: { marks: readonly SliderMark[] | undefined; min: number; max: number }) {
  const reader = useReader();
  return marks?.length ? (
    <div className="lz-slider-marks" aria-hidden="true">
      {marks.filter(({ value }) => value >= min && value <= max).map(({ value, text }) => ({ value, text, at: part(value, min, max) / 100 })).map(({ value, text, at }) => (
        <span key={value} style={{ '--lz-value': at }}><bdi>{text ?? formatNumber(value, reader)}</bdi></span>
      ))}
    </div>
  ) : null;
}

/** A number that is easier to find by moving than to know. The field beside it takes the exact one. */
export function Slider({ value, onChange, min = 0, max = 100, step = 1, unit, marks, disabled }: SliderProps) {
  const reader = useReader();
  const id = useId();
  const { aria, field } = useFieldLink();
  return (
    <div className="lz-slider">
      <div className="lz-slider-track" style={{ '--lz-min': '0%', '--lz-width': `${part(value, min, max)}%` }}>
        <input {...aria} aria-required={undefined} type="range" onKeyDown={moveByArrow} min={min} max={max} step={step} value={value} disabled={disabled} aria-valuetext={spoken(value, unit, reader, marks)} onChange={event => onChange(Number(event.target.value))} />
        <Marks marks={marks} min={min} max={max} />
      </div>
      <LinkedNumber id={id} aria-labelledby={field?.labelId} min={min} max={max} step={step} unit={unit} disabled={disabled} value={value} onChange={onChange} />
    </div>
  );
}

/** From one number to another, with two handles that cannot pass each other. Put it in a `Field` with `group`. */
export function RangeSlider({ value: [from, to], onChange, min = 0, max = 100, step = 1, unit, marks, disabled }: RangeSliderProps) {
  const reader = useReader();
  const words = useWords();
  const shared = { min, max, step, disabled };
  const start = part(from, min, max);
  return (
    <div className="lz-slider-range">
      <div className="lz-slider-track lz-slider-pair" style={{ '--lz-min': `${start}%`, '--lz-width': `${part(to, min, max) - start}%` }}>
        <input {...shared} type="range" onKeyDown={moveByArrow} aria-label={words.from} aria-valuetext={spoken(from, unit, reader, marks)} value={from} onChange={event => onChange([Math.min(Number(event.target.value), to), to])} />
        <input {...shared} type="range" onKeyDown={moveByArrow} aria-label={words.to} aria-valuetext={spoken(to, unit, reader, marks)} value={to} onChange={event => onChange([from, Math.max(Number(event.target.value), from)])} />
        <Marks marks={marks} min={min} max={max} />
      </div>
      <div className="lz-pair">
        <Field label={words.from}><LinkedNumber {...shared} unit={unit} max={to} value={from} onChange={next => onChange([next, to])} /></Field>
        <Field label={words.to}><LinkedNumber {...shared} unit={unit} min={from} value={to} onChange={next => onChange([from, next])} /></Field>
      </div>
    </div>
  );
}
