/** @jsxImportSource react */
import { formatCount } from '@lozema/core';
import { useLayoutEffect, useRef, useState } from 'react';
import { TextInput, useOwnError, useReader, type TextInputProps } from '../index';
import { caretAfter, isPlace, readMask, showMask } from './mask';
import { characters, useWords } from './words';

export interface MaskedInputProps extends Omit<TextInputProps, 'clearable' | 'value' | 'defaultValue' | 'onChange' | 'type' | 'dir' | 'ref' | 'inputMode'> {
  /** `#` is a digit and `A` a Latin letter: `#### #### ####`. Other characters are signs that appear by themselves. */
  mask: string;
  /** Without the signs: `1234AB`. */
  value: string;
  /** Do not save while it is not `complete`. An empty field is complete; `required` is the matter of the form. */
  onChange: (value: string, complete: boolean) => void;
}

/** A value of a fixed form, such as a national number. Digits of either script are taken. */
export function MaskedInput({ mask, value, onChange, onBlur, onKeyDown, ...rest }: MaskedInputProps) {
  const words = useWords();
  const reader = useReader();
  const input = useRef<HTMLInputElement>(null);
  const caret = useRef<number | null>(null);
  const [hasLeft, setLeft] = useState(false);
  const [isLong, setLong] = useState(false);
  const places = [...mask].filter(isPlace).length;
  const isUnfinished = hasLeft && value.length > 0 && value.length < places;
  useOwnError(isLong || isUnfinished ? words[isLong ? 'tooMany' : 'unfinished'].replace('#', formatCount(places, characters, reader)) : null);
  /* The signs move the text, so the caret goes back behind the letter that was typed. */
  useLayoutEffect(() => {
    if (caret.current === null) return;
    input.current?.setSelectionRange(caret.current, caret.current);
    caret.current = null;
  });
  return (
    <TextInput
      autoComplete="off"
      spellCheck={false}
      placeholder={mask.replace(/[#A]/g, '_')}
      {...rest}
      ref={input}
      dir="ltr"
      className="lz-num"
      inputMode={mask.includes('A') ? 'text' : 'numeric'}
      value={showMask(mask, value)}
      onKeyDown={event => {
        onKeyDown?.(event);
        const { selectionStart: at, selectionEnd: end, value: shown } = event.currentTarget;
        /* Backspace behind a sign removes the letter before it. */
        if (event.key !== 'Backspace' || at === null || at !== end) return;
        let to = at;
        while (to > 0 && !/[A-Z\d]/.test(shown[to - 1]!)) to--;
        if (to !== at) event.currentTarget.setSelectionRange(to, to);
      }}
      onChange={(typed, event) => {
        const { value: next, more } = readMask(mask, typed);
        const before = readMask(mask, typed.slice(0, event.target.selectionStart ?? typed.length)).value.length;
        caret.current = caretAfter(mask, before);
        setLong(more);
        if (next.length === places) setLeft(false);
        onChange(next, next.length === 0 || next.length === places);
      }}
      onBlur={event => {
        setLeft(true);
        setLong(false);
        onBlur?.(event);
      }}
    />
  );
}
