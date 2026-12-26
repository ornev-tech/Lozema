/** @jsxImportSource react */
import { useId, useState, type ReactNode } from 'react';
import { Field } from '../fields/Field';
import { TextArea, TextInput } from '../fields/TextInput';
import { Tabs } from '../pages/Tabs';
import { useReader, useTexts } from '../shared/reader';

export interface TranslationLanguage {
  /** Such as `ar` or `en-GB`. */
  id: string;
  /** Its own name, such as العربية. */
  name: string;
  required?: boolean | undefined;
}
export interface TranslationFieldsProps {
  /** What is translated, such as the name of the product. */
  label: string;
  hint?: ReactNode;
  languages: readonly TranslationLanguage[];
  values: Readonly<Record<string, string | undefined>>;
  onChange: (language: string, value: string) => void;
  errors?: Readonly<Record<string, string | undefined>> | undefined;
  multiline?: boolean | undefined;
  /** The control of a language gets this id with `-` and the language, for an error summary. */
  id?: string | undefined;
}

const RTL = /^(ar|fa|he|ku|ps|sd|ug|ur|yi)\b/;

/** One value in each language. Every field keeps the direction of its own language, whatever the page speaks. */
export function TranslationFields({ label, hint, languages, values, onChange, errors, multiline = false, id }: TranslationFieldsProps) {
  const texts = useTexts();
  const { language: pageLanguage } = useReader();
  const newId = useId();
  const [selected, setSelected] = useState(languages[0]?.id ?? '');
  const missing = languages.filter(language => !values[language.id]?.trim());
  const Control = multiline ? TextArea : TextInput;
  return (
    <fieldset aria-label={label} className="lz-translations">
      <Tabs
        label={`${label}: ${texts.languages}`}
        selected={selected}
        onSelect={setSelected}
        items={languages.map(({ id: language, name, required }) => ({
          id: language,
          label: name,
          errors: errors?.[language] ? 1 : undefined,
          content: (
            <Field id={`${id ?? newId}-${language}`} label={`${label} (${name})`} hint={hint} error={errors?.[language]} required={required}>
              <Control lang={language} dir={RTL.test(language) ? 'rtl' : 'ltr'} value={values[language] ?? ''} onChange={(value: string) => onChange(language, value)} />
            </Field>
          ),
        }))}
      />
      {missing.length ? <p className="lz-field-hint">{texts.missingLanguages.replace('#', missing.map(language => language.name).join(pageLanguage === 'ar' ? '، ' : ', '))}</p> : null}
    </fieldset>
  );
}
