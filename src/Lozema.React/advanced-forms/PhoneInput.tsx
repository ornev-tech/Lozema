/** @jsxImportSource react */
import { normalize } from '@lozema/core';
import { useMemo, useState } from 'react';
import { Combobox, Field, TextInput, useOwnError, useReader, type ComboItem } from '../index';
import { callingCodes, readPhone, splitPhone, type PhoneProblem } from './countries';
import { useWords } from './words';

export interface PhoneInputProps {
  /** In the international form, `+966112345678`. */
  value: string | null;
  /** Do not save while there is a `problem`. That a number is in use is not checked. */
  onChange: (value: string | null, problem: PhoneProblem | null) => void;
  /** The country of an empty field, as its two letters. */
  country?: string | undefined;
  /** Only these countries, in this order. Without it: all, by name. */
  countries?: readonly string[] | undefined;
  disabled?: boolean | undefined;
}

/** A phone number with its country. A number pasted with its code chooses the country. Put it in a `Field` with `group`. */
export function PhoneInput({ value, onChange, country: first = 'SA', countries, disabled }: PhoneInputProps) {
  const words = useWords();
  const { language } = useReader();
  const [chosen, setChosen] = useState(first);
  const [draft, setDraft] = useState<{ text: string; value: string | null } | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const split = value ? splitPhone(value, chosen) : null;
  const country = split?.country ?? chosen;
  const typed = draft && draft.value === value ? draft.text : null;
  const text = typed ?? split?.rest ?? '';
  const { problem } = readPhone(normalize(text), country);
  const error = hasLeft && problem ? words[problem] : null;
  useOwnError(error);

  const items = useMemo((): ComboItem[] => {
    const other = language === 'ar' ? 'en' : 'ar';
    const [names, others] = [new Intl.DisplayNames(language, { type: 'region' }), new Intl.DisplayNames(other, { type: 'region' })];
    const all = (countries ?? [...callingCodes.keys()]).map(id => ({ value: id, text: names.of(id) ?? id, detail: `\u2066+${callingCodes.get(id) ?? ''}\u2069`, other: others.of(id), also: `${id} ${callingCodes.get(id) ?? ''}` }));
    return countries ? all : all.toSorted((a, b) => a.text.localeCompare(b.text, language));
  }, [countries, language]);
  const read = (next: string, to: string) => {
    const found = readPhone(normalize(next), to);
    setChosen(found.country);
    setDraft({ text: next, value: found.value });
    if (!found.problem) setLeft(false);
    onChange(found.value, found.problem);
  };
  return (
    <div className="lz-pair lz-phone">
      <Field label={words.country}>
        <Combobox value={country} disabled={disabled} items={items} onChange={next => {
          if (!next) return;
          setChosen(next);
          /* The number stays, its code changes. */
          const found = readPhone(normalize(split?.rest ?? text), next);
          setDraft(null);
          onChange(found.value, found.problem);
        }} />
      </Field>
      <Field label={words.phone}>
        <TextInput
          type="tel"
          className="lz-num"
          autoComplete="tel"
          disabled={disabled}
          aria-invalid={error !== null || undefined}
          start={`+${callingCodes.get(country) ?? ''}`}
          value={text}
          onChange={next => read(next, country)}
          onBlur={() => {
            setLeft(true);
            if (!problem) setDraft(null);
          }}
        />
      </Field>
    </div>
  );
}
