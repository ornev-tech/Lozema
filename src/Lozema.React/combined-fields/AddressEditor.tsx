/** @jsxImportSource react */
import { formatCount } from '@lozema/core';
import { useState } from 'react';
import { Combobox, Field, Select, TextInput, useReader } from '../index';
import { classes } from '../shared/styles';
import { addressCountries, addressLines, checkAddress, formatOf, isCode, type Address, type AddressFormat, type AddressPart, type AddressPartName, type AddressProblem } from './addresses';
import { withPlainDigits } from './digits';
import { digitCount, useWords } from './words';

export interface AddressEditorProps {
  value: Address;
  /** `problems` names each part that is missing or wrong. Do not save while it holds any. */
  onChange: (value: Address, problems: Partial<Record<AddressPartName, AddressProblem>>) => void;
  /** The countries to choose from, as two letters. One alone is not asked for. */
  countries?: readonly string[] | undefined;
  /** Parts for more countries, or other ones for a known country. */
  formats?: Readonly<Record<string, AddressFormat>> | undefined;
  /** Shows every problem at once, after the person pressed Save. */
  showProblems?: boolean | undefined;
  disabled?: boolean | undefined;
  /** Written as on a label, without fields. */
  readOnly?: boolean | undefined;
}

/** The parts of an address as its country writes them. Put it in a `Field` with `group` or in a `FormSection`, which gives it its name. */
export function AddressEditor({ value, onChange, countries = Object.keys(addressCountries), formats, showProblems = false, disabled, readOnly = false }: AddressEditorProps) {
  const reader = useReader();
  const words = useWords();
  const [left, setLeft] = useState<ReadonlySet<AddressPartName>>(new Set());
  if (readOnly) {
    const lines = addressLines(value, reader.language, formats);
    return lines.length ? <address className="lz-address-lines">{lines.map(line => <bdi key={line}>{line}</bdi>)}</address> : <span className="lz-muted">{words.noAddress}</span>;
  }
  const problems = checkAddress(value, formats);
  const names = new Intl.DisplayNames(reader.language, { type: 'region' });
  const change = (next: Address) => onChange(next, checkAddress(next, formats));
  const explain = (part: AddressPart) => {
    const problem = problems[part.name];
    if (!problem || !(showProblems || left.has(part.name))) return undefined;
    if (problem === 'missing') return words.missing;
    if (part.name === 'short') return words.shortForm;
    const counts = part.digits ?? [];
    return words.digits.replace('#', counts.map((count, index) => (index === counts.length - 1 ? formatCount(count, digitCount, reader) : String(count))).join(words.or));
  };
  const leave = (name: AddressPartName) => setLeft(new Set([...left, name]));
  return (
    <div className="lz-address">
      {countries.length > 1 ? (
        <Field label={words.country} className="lz-address-wide">
          <Combobox disabled={disabled} value={value.country} items={countries.map(id => ({ value: id, text: names.of(id) ?? id, also: id }))} onChange={country => {
            if (!country || country === value.country) return;
            setLeft(new Set());
            /* A region belongs to one country. Everything else is kept, also what the new country does not ask for: people try things out. */
            change({ ...value, country, region: undefined });
          }} />
        </Field>
      ) : null}
      {formatOf(value.country, formats).parts.map(part => (
        <Field key={`${value.country}-${part.name}`} label={part.label[reader.language]} required={part.required} error={explain(part)} className={classes(part.wide && 'lz-address-wide')}>
          {part.choices ? (
            <Select disabled={disabled} placeholder={words.choose} autoComplete={part.fill} value={value[part.name] ?? null} items={part.choices.map(choice => ({ value: choice.id, text: choice[reader.language] }))} onBlur={() => leave(part.name)} onChange={next => change({ ...value, [part.name]: next ?? undefined })} />
          ) : (
            <TextInput disabled={disabled} autoComplete={part.fill ?? 'off'} dir={isCode(part) ? 'ltr' : undefined} inputMode={part.digits ? 'numeric' : undefined} className={isCode(part) ? 'lz-num' : undefined} value={value[part.name] ?? ''} onChange={next => change({ ...value, [part.name]: next || undefined })} onBlur={() => {
              leave(part.name);
              const plain = value[part.name];
              if (!plain) return;
              /* Saved with 0-9 and capital letters, however it was typed. */
              const clean = part.digits ? withPlainDigits(plain).replace(/\s/g, '') : part.name === 'short' ? withPlainDigits(plain).replace(/\s/g, '').toUpperCase() : plain.trim();
              if (clean !== plain) change({ ...value, [part.name]: clean || undefined });
            }} />
          )}
        </Field>
      ))}
    </div>
  );
}
