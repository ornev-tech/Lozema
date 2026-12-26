/** @jsxImportSource react */
import { useEffect, useRef, useState, type KeyboardEvent } from 'react';
import { Field, Icon, IconButton, TextInput } from '../index';
import { useWords } from './words';

export interface InlineEditProps {
  /** What the value is: "Name of the list". */
  label: string;
  value: string;
  /** Saves the new text. When it fails, the text stays in the field with a message. */
  onSave: (value: string) => Promise<unknown> | void;
  /** What is wrong with a text, before it is saved. */
  check?: ((value: string) => string | null) | undefined;
  disabled?: boolean | undefined;
}

/** A text that is changed where it stands. Enter saves, Escape brings the old text back. */
export function InlineEdit({ label, value, onSave, check, disabled }: InlineEditProps) {
  const words = useWords();
  const [draft, setDraft] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const opener = useRef<HTMLButtonElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const givesBack = useRef(false);
  const isEditing = draft !== null;
  useEffect(() => {
    if (isEditing) input.current?.select();
    else if (givesBack.current) opener.current?.focus();
    givesBack.current = isEditing;
  }, [isEditing]);

  const close = () => {
    setDraft(null);
    setError(null);
  };
  const save = async () => {
    if (draft === null || isBusy) return;
    const wrong = check?.(draft) ?? null;
    setError(wrong);
    if (wrong !== null) return;
    if (draft === value) {
      close();
      return;
    }
    setBusy(true);
    try {
      await onSave(draft);
      close();
    } catch {
      setError(words.notSaved);
      input.current?.focus();
    } finally {
      setBusy(false);
    }
  };
  if (draft === null)
    return (
      <button ref={opener} type="button" className="lz-inline-edit" disabled={disabled} onClick={() => setDraft(value)}>
        <span className="lz-sr">{`${label}: `}</span>
        <bdi className={value ? undefined : 'lz-muted'}>{value || words.empty}</bdi>
        <Icon name="edit" />
        <span className="lz-sr">{words.edit}</span>
      </button>
    );
  const keys = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing || (event.key !== 'Enter' && event.key !== 'Escape')) return;
    /* Neither the form nor the dialog around it hears these keys. */
    event.preventDefault();
    event.stopPropagation();
    if (event.key === 'Enter') void save();
    else if (!isBusy) close();
  };
  return (
    <Field label={<span className="lz-sr">{label}</span>} error={error} className="lz-inline-field">
      <TextInput
        ref={input}
        value={draft}
        readOnly={isBusy}
        onChange={text => {
          setDraft(text);
          setError(null);
        }}
        onKeyDown={keys}
        end={
          <span className="lz-combo-end">
            <IconButton icon="check" label={words.save} busy={isBusy} onClick={() => void save()} />
            <IconButton icon="x" label={words.cancel} disabled={isBusy} onClick={close} />
          </span>
        }
      />
    </Field>
  );
}
