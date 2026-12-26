/** @jsxImportSource react */
import { useRef, useState } from 'react';
import { announce, IconButton, useReader, useTexts } from '../index';
import { flag } from './icons';
import { toggleNames } from './words';

export type MarkToggleKind = 'flag' | 'favorite';

export interface MarkToggleProps {
  /** A flag for what waits for the reader, a star for what they often come back to. */
  kind: MarkToggleKind;
  /** Whether the record has the mark. */
  on: boolean;
  /** The record. In a list every button needs it, or all of them have the same name. */
  of?: string | undefined;
  /** Keeps the mark, and answers when it is kept. The button changes at once, and goes back when this fails. */
  onChange: (on: boolean) => unknown;
  size?: 'md' | 'sm' | undefined;
  disabled?: boolean | undefined;
}

/** Puts the flag or the star of the reader on a record. */
export function MarkToggle({ kind, on, of, onChange, size, disabled }: MarkToggleProps) {
  const { language } = useReader();
  const texts = useTexts();
  /* What was pressed, until the page knows it too. */
  const [wish, setWish] = useState<boolean | null>(null);
  const [failed, setFailed] = useState<string | undefined>();
  const isRunning = useRef(false);
  const isOn = wish ?? on;
  const name = toggleNames[language][kind];
  const change = async () => {
    if (isRunning.current) return;
    isRunning.current = true;
    setWish(!isOn);
    setFailed(undefined);
    try {
      await onChange(!isOn);
    } catch (reason) {
      /* Without a connection the browser throws a TypeError with words of its own, in English. */
      const text = reason instanceof Error && !(reason instanceof TypeError) && reason.message ? reason.message : texts.notSaved;
      setFailed(text);
      announce(text);
    }
    isRunning.current = false;
    setWish(null);
  };
  return (
    <IconButton
      className={`lz-mark-toggle lz-mark-toggle-${kind}`} icon={kind === 'flag' ? flag : 'star'} label={of ? `${name}: ${of}` : name} message={failed}
      size={size} disabled={disabled} aria-pressed={isOn} onClick={() => void change()} onBlur={() => setFailed(undefined)}
    />
  );
}
