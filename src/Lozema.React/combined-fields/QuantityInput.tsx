/** @jsxImportSource react */
import { useId } from 'react';
import { NumberInput, Select, type NumberProblem } from '../index';
import { useWords } from './words';

export interface Unit {
  id: string;
  /** The short name beside the number, in the language of the page. */
  text: string;
  /** How many of the smallest or usual unit this one holds: 1 for g, 1000 for kg. */
  factor: number;
}

export interface QuantityInputProps {
  value: number | null;
  /** The id of the unit that the value is in. */
  unit: string;
  units: readonly Unit[];
  /** Value and unit always arrive together. Do not save while there is a `problem`. */
  onChange: (value: number | null, unit: string, problem: NumberProblem | null) => void;
  /** `false` keeps the number when the unit changes, for people who correct a wrong unit. */
  convert?: boolean | undefined;
  /** In the unit whose factor is 1, whatever unit is chosen. */
  min?: number | undefined;
  max?: number | undefined;
  /** The most decimals, also after a change of the unit. */
  decimals?: number | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
}

/* 0.1 + 0.2 must not show 0.30000000000000004, and a third of something ends somewhere. */
export const inUnit = (value: number, from: number, to: number, decimals: number): number => Number(Number(((value * from) / to).toPrecision(12)).toFixed(decimals));

/** A number with a unit that can be changed. The amount stays the same: 1.5 kg becomes 1,500 g. */
export function QuantityInput({ value, unit, units, onChange, convert = true, min, max, decimals = 6, disabled, readOnly = false }: QuantityInputProps) {
  const words = useWords();
  const id = useId();
  const chosen = units.find(one => one.id === unit) ?? units[0] ?? { id: unit, text: '', factor: 1 };
  const limit = (border: number | undefined, to: Unit) => (border === undefined ? undefined : inUnit(border, 1, to.factor, decimals));
  const number = <NumberInput value={value} min={limit(min, chosen)} max={limit(max, chosen)} decimals={decimals} disabled={disabled} readOnly={readOnly} unit={readOnly ? chosen.text : undefined} onChange={(next, problem) => onChange(next, chosen.id, problem)} />;
  if (readOnly || !units.length) return number;
  return (
    <div className="lz-quantity">
      {number}
      <Select id={`${id}-unit`} aria-label={words.unit} aria-invalid={false} items={units.map(one => ({ value: one.id, text: one.text }))} value={chosen.id} disabled={disabled} onChange={next => {
        const to = units.find(one => one.id === next);
        if (!to) return;
        const turned = value === null || !convert ? value : inUnit(value, chosen.factor, to.factor, decimals);
        const [least, most] = [limit(min, to), limit(max, to)];
        onChange(turned, to.id, turned === null ? null : least !== undefined && turned < least ? 'tooSmall' : most !== undefined && turned > most ? 'tooLarge' : null);
      }} />
    </div>
  );
}
