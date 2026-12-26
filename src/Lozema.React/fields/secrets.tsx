/** @jsxImportSource react */
import { formatNumber, normalize, type Language } from '@lozema/core';
import { useEffect, useRef, useState, type ClipboardEvent, type KeyboardEvent } from 'react';
import { Icon } from '../shared/Icon';
import { useReader } from '../shared/reader';
import { classes } from '../shared/styles';
import { withNumbers } from '../shared/withNumbers';
import { useFieldLink } from './Field';

export interface PasswordRule {
  text: string;
  test: (password: string) => boolean;
}
/* Not among the shared texts, which every page loads, and few pages ask for a new password or a code. */
const WORDS = {
  ar: { rulesMet: 'تحقق # من # شروط', rulesNone: 'لم تُدخل كلمة مرور بعد', met: 'تحقق', notMet: 'لم يتحقق', same: 'متطابقة في الحقلين', digitOf: 'الرقم # من #' },
  en: { rulesMet: '# of # rules met', rulesNone: 'No password entered yet', met: 'met', notMet: 'not met', same: 'Same in both fields', digitOf: 'Digit # of #' },
};
const RULES = {
  ar: ['10 أحرف على الأقل', 'حرف واحد على الأقل', 'رقم واحد على الأقل', 'رمز واحد على الأقل، مثل !'],
  en: ['At least 10 characters', 'At least one letter', 'At least one digit', 'At least one symbol, like !'],
};
const TESTS: PasswordRule['test'][] = [p => p.length >= 10, p => /[\p{L}]/u.test(p), p => /[\p{Nd}]/u.test(p), p => /[^\p{L}\p{Nd}\s]/u.test(p)];
/** A proposal. The server decides, so pass the rules that the server applies. */
export const passwordRules = (language: Language): PasswordRule[] => TESTS.map((test, at) => ({ text: RULES[language][at]!, test }));

/* Not after every letter: a screen reader would never finish a sentence. */
const PAUSE_MS = 1000;

/** Which rules a new password meets. It shows below the password field. `again` is what the second field holds, where a page has one. */
export function PasswordStrength({ value, rules, again }: { value: string; rules?: readonly PasswordRule[] | undefined; again?: string | undefined }) {
  const reader = useReader();
  const texts = WORDS[reader.language];
  const all = [...(rules ?? passwordRules(reader.language))];
  if (again !== undefined) all.push({ text: texts.same, test: password => !!password && password === again });
  const met = all.filter(rule => rule.test(value)).length;
  const result = value && withNumbers(reader, texts.rulesMet, met, all.length);
  const [said, setSaid] = useState('');
  useEffect(() => {
    const timer = setTimeout(() => setSaid(result), PAUSE_MS);
    return () => clearTimeout(timer);
  }, [result]);
  const tone = met === all.length ? 'lz-bar-ok' : met * 2 < all.length ? 'lz-bar-bad' : 'lz-bar-warn';
  return (
    <div className="lz-rules">
      <div className={classes('lz-bar', tone)} style={{ '--lz-value': `${(met / all.length) * 100}%` }} aria-hidden="true" />
      <p>{result || texts.rulesNone}</p>
      <ul>
        {all.map(({ text, test }) => {
          const isMet = test(value);
          return (
            <li key={text} className={isMet ? 'lz-met' : undefined}>
              <Icon name={isMet ? 'check' : 'more'} />
              <span>
                {text.replace(/\d+/, digits => formatNumber(Number(digits), reader))} <span className="lz-sr">({isMet ? texts.met : texts.notMet})</span>
              </span>
            </li>
          );
        })}
      </ul>
      <output className="lz-sr">{said}</output>
    </div>
  );
}

export interface CodeInputProps {
  /** The digits typed so far, as 0-9. */
  value: string;
  onChange: (value: string) => void;
  onComplete?: ((value: string) => void) | undefined;
  length?: number | undefined;
  disabled?: boolean | undefined;
}

const digitsIn = (text: string) => normalize(text).replace(/\D/g, '');

/** A short code from a message or an app. Put it in a `Field` with `group`, which gives it its name. */
export function CodeInput({ value, onChange, onComplete, length = 6, disabled }: CodeInputProps) {
  const reader = useReader();
  const texts = WORDS[reader.language];
  const { aria } = useFieldLink();
  const boxes = useRef<HTMLDivElement>(null);
  const focus = (index: number) => (boxes.current?.children[Math.max(0, Math.min(index, length - 1))] as HTMLInputElement | undefined)?.focus();
  const change = (next: string) => {
    const code = next.slice(0, length);
    onChange(code);
    if (code.length === length && code !== value) onComplete?.(code);
  };
  /* Digits go in at a box and push out what was there. A code is always filled from the left without holes. */
  const enter = (index: number, digits: string) => {
    if (!digits) return;
    const at = Math.min(index, value.length);
    change(value.slice(0, at) + digits + value.slice(at + digits.length));
    focus(at + digits.length);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>, index: number) => {
    const isBack = event.key === 'Backspace';
    if (isBack || event.key === 'Delete') {
      event.preventDefault();
      const at = isBack && index >= value.length ? value.length - 1 : index;
      if (at < 0) return;
      change(value.slice(0, at) + value.slice(at + 1));
      focus(isBack && index < value.length ? at - 1 : at);
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowRight') {
      /* The boxes run from left to right in both languages. */
      event.preventDefault();
      focus(index + (event.key === 'ArrowRight' ? 1 : -1));
    }
  };
  return (
    <div className="lz-code-boxes" ref={boxes}>
      {Array.from({ length }, (_, index) => (
        <input
          key={index}
          className="lz-input"
          inputMode="numeric"
          autoComplete={index === 0 ? 'one-time-code' : 'off'}
          aria-label={withNumbers(reader, texts.digitOf, index + 1, length)}
          aria-invalid={aria['aria-invalid']}
          disabled={disabled}
          value={value[index] ? formatNumber(Number(value[index]), reader) : ''}
          onFocus={event => event.target.select()}
          onKeyDown={event => onKeyDown(event, index)}
          onPaste={(event: ClipboardEvent<HTMLInputElement>) => {
            event.preventDefault();
            const digits = digitsIn(event.clipboardData.getData('text'));
            enter(digits.length >= length ? 0 : index, digits);
          }}
          onChange={event => {
            const digits = digitsIn(event.target.value);
            const old = value[index] ?? '';
            /* A phone may fill the whole code into one box, and typing beside the old digit gives both. */
            if (digits.length >= length) enter(0, digits.slice(0, length));
            else enter(index, digits.length === 2 && old ? digits.replace(old, '') : digits);
          }}
        />
      ))}
    </div>
  );
}
