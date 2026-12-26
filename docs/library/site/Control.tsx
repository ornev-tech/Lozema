/** @jsxImportSource react */
import type { IconName } from '@lozema/core';
import { Button, Field, NumberInput, Select, Switch, TextArea, TextInput } from '@lozema/react';
import { useState } from 'react';
import { pickers } from './example-of';
import type { PartData, Plain, Property } from './page-data';
import { controlFor, pickerFor, valueInCode } from './shown';
import type { Trial } from './trial';

type Words = (ar: string, en: string) => string;
type Choose = (value: Plain | undefined) => void;

/** Around the number in the example: a share from 0 to 1, or up to twice as much. */
const rangeOf = (value: number) => {
  if (value > 0 && value < 1) return { min: 0, max: 1, step: 0.05 };
  return { min: 0, max: Math.max(10, value * 2), step: value >= 1000 ? value / 20 : 1 };
};

/** One property of the component, with the control that suits its type. */
export function Control({ property, data, given, onChange, t }: { property: Property; data: PartData; given: Trial['given']; onChange: Choose; t: Words }) {
  const { name, values = [] } = property;
  const kind = controlFor(data, property);
  const inCode = valueInCode(data, name);
  const value = given[name] ?? inCode;
  const label = <code className="lz-ltr">{name}</code>;
  /* Back to what the example says: the property is no longer written. */
  const choose: Choose = next => onChange(next === inCode ? undefined : next);
  /* A control of the page itself has words that say what it does. */
  const hint = data.controls ? property.words : undefined;
  if (kind === 'boolean') return <Switch label={label} checked={value === undefined ? property.initial === 'true' : value === true} onChange={next => choose(next || inCode !== undefined || property.initial === 'true' ? next : undefined)} />;
  const { IconPicker, DatePicker, ColorInput, Slider } = pickers;
  const picker = pickerFor(data, property);
  if (picker && !pickers[picker]) throw new Error(`The page did not load ${picker} for ${name}`);
  if (IconPicker && picker === 'IconPicker') return <Field label={label}><IconPicker value={(value as IconName | undefined) ?? null} onChange={choose} /></Field>;
  if (DatePicker && picker === 'DatePicker') return <Field label={label}><DatePicker value={typeof value === 'string' ? value : null} onChange={(next, problem) => { if (!problem) choose(next ?? undefined); }} /></Field>;
  if (ColorInput && picker === 'ColorInput') return <Field label={label}><ColorInput value={typeof value === 'string' ? value : null} onChange={(next, isValid) => { if (isValid) choose(next ?? undefined); }} /></Field>;
  if (kind === 'choice') {
    return (
      <Field label={label} hint={hint}>
        <Select items={values.map(one => ({ value: String(one), text: String(one) }))} value={value === undefined ? null : String(value)} placeholder={property.initial?.replaceAll("'", '') ?? t('بدون', 'None')} onChange={next => choose(values.find(one => String(one) === next))} />
      </Field>
    );
  }
  if (Slider && picker === 'Slider' && typeof inCode === 'number') return <Field label={label} hint={hint}><Slider {...rangeOf(inCode)} value={typeof value === 'number' ? value : inCode} onChange={choose} /></Field>;
  if (kind === 'number') return <Field label={label} hint={hint}><NumberInput value={typeof value === 'number' ? value : null} onChange={(next, problem) => { if (!problem) choose(next ?? undefined); }} /></Field>;
  return <Field label={label} hint={hint}><TextInput value={value === undefined ? '' : String(value)} onChange={next => choose(next === '' && inCode === undefined ? undefined : next)} /></Field>;
}

/** A list or a record as JSON. It is taken over only when it can be read, and it stays data: no code can stand in it. */
export function DataControl({ name, value, onChange, t }: { name: string; value: Plain; onChange: Choose; t: Words }) {
  const written = JSON.stringify(value, null, 2);
  const [typed, setTyped] = useState<string | null>(null);
  const [error, setError] = useState<string>();
  const text = typed ?? written;
  const take = () => {
    try {
      const next = JSON.parse(text) as Plain;
      if (typeof next !== 'object' || next === null || Array.isArray(next) !== Array.isArray(value)) throw new Error('another kind of data');
      setTyped(null);
      setError(undefined);
      onChange(next);
    } catch (problem) {
      setError(`${t('لا يمكن قراءة هذه البيانات:', 'This cannot be read:')} ${(problem as Error).message}`);
    }
  };
  return (
    <div className="site-data">
      <Field label={<code className="lz-ltr">{name}</code>} error={error}><TextArea dir="ltr" rows={4} maxRows={14} value={text} onChange={setTyped} /></Field>
      <Button size="sm" onClick={take} disabled={text === written}>{t('تطبيق البيانات', 'Use this data')}</Button>
    </div>
  );
}
