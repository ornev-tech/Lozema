/** @jsxImportSource react */
import type { ReactNode } from 'react';
import { DatePicker, Field, MultiSelect, NumberInput, TextInput } from '../index';
import type { FilterCondition, FilterField, FilterValue } from '../conditions/conditions';

export interface ConditionValueProps {
  field: FilterField & { type: 'text' | 'number' | 'date' | 'choice' };
  condition: FilterCondition;
  /** The names of the value and, for `between`, of its end. */
  names: { value: string; upTo: string };
  /** The name of the whole condition, where the names of its parts are only read out. Without it they show. */
  hiddenName?: string | undefined;
  className?: string | undefined;
  /** What stands between the two values. */
  middle?: ReactNode;
  error: string | null;
  onChange: (value: FilterValue) => void;
}

/** The value of a condition, in a control that fits the kind of its field. Each value is a field of its own, so that its name, its own message and the missing value are read out with it. */
export function ConditionValue({ field, condition: { operator, value }, names, hiddenName, className, middle, error, onChange }: ConditionValueProps) {
  const part = (name: string, control: ReactNode, isLast = true) => <Field key={name} className={className} label={hiddenName ? <span className="lz-sr">{`${hiddenName}, ${name}`}</span> : name} error={isLast ? error : null}>{control}</Field>;
  const one = (name: string, current: unknown, put: (next: string | number | null) => void, isLast = true) =>
    part(name, field.type === 'number' ? <NumberInput decimals={6} value={typeof current === 'number' ? current : null} onChange={put} />
      : field.type === 'date' ? <DatePicker value={typeof current === 'string' && current ? current : null} onChange={put} />
        : <TextInput dir="auto" value={typeof current === 'string' ? current : ''} onChange={put} />, isLast);
  if (operator === 'between') {
    const [from = null, to = null] = Array.isArray(value) ? (value as (string | number | null)[]) : [];
    return <>{one(names.value, from, next => onChange([next, to]), false)}{middle}{one(names.upTo, to, next => onChange([from, next]))}</>;
  }
  if (field.type === 'choice') {
    const items = field.items ?? [];
    const chosen = Array.isArray(value) ? (value as (string | number)[]) : [];
    return part(names.value, <MultiSelect items={items.map(item => ({ value: String(item.value), text: item.text }))} value={chosen.map(String)} onChange={next => onChange(items.filter(item => next.includes(String(item.value))).map(item => item.value))} />);
  }
  return one(names.value, value, onChange);
}
