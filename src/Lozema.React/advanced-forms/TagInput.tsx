/** @jsxImportSource react */
import { normalize, search, withoutDirectionMarks } from '@lozema/core';
import { useId, useRef, useState } from 'react';
import { Icon, lzOptionList as OptionList, useFieldLink, useOwnError, useOwnHint, useTexts } from '../index';
import { useWords } from './words';

export interface TagInputProps {
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** Tags that were used before. */
  suggestions?: readonly string[] | undefined;
  disabled?: boolean | undefined;
}

const clean = (text: string) => withoutDirectionMarks(text).trim().replace(/\s+/g, ' ');

/** Free words. Enter or a comma adds one, Backspace in the empty field takes the last one back. The same word is not taken twice, also when it is written with another alef. */
export function TagInput({ value, onChange, suggestions = [], disabled }: TagInputProps) {
  const words = useWords();
  const texts = useTexts();
  const listId = useId();
  const { aria, field } = useFieldLink();
  const box = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [typed, setTyped] = useState('');
  const [twice, setTwice] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [said, setSaid] = useState('');
  useOwnError(twice === null ? null : words.twice.replace('#', twice));
  useOwnHint(words.tagHint);

  const has = (tags: readonly string[], tag: string) => tags.some(other => normalize(other) === normalize(tag));
  const query = typed.trim();
  const hits = search(suggestions.filter(tag => !has(value, tag)).map(title => ({ title })), query).slice(0, 8).map(({ title }) => ({ value: title, text: title }));
  const hasList = isOpen && hits.length > 0;
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  /* What is there already stays in the field, so that the person sees which one it was. */
  const add = (parts: readonly string[]) => {
    const next = [...value];
    let repeated: string | null = null;
    for (const tag of parts.map(clean).filter(Boolean)) {
      if (has(next, tag)) repeated = tag;
      else next.push(tag);
    }
    setTwice(repeated);
    setTyped(repeated ?? '');
    close();
    if (next.length === value.length) return;
    setSaid(words.added.replace('#', next.slice(value.length).join('، ')));
    onChange(next);
  };
  const remove = (tag: string) => {
    setTwice(null);
    setSaid(words.removed.replace('#', tag));
    onChange(value.filter(other => other !== tag));
    input.current?.focus();
  };
  return (
    <>
      <span ref={box} className="lz-box lz-combo">
        {value.length ? (
          <span className="lz-tags">
            {value.map(tag => (
              <span className="lz-tag" key={tag}>
                <bdi className="lz-clip">{tag}</bdi>
                <button type="button" disabled={disabled} aria-label={texts.removeItem.replace('#', tag)} onClick={() => remove(tag)}>
                  <Icon name="x" />
                </button>
              </span>
            ))}
          </span>
        ) : null}
        <input {...aria} ref={input} type="text" dir="auto" autoComplete="off" className="lz-input" placeholder=" " disabled={disabled} value={typed}
          {...(suggestions.length ? { 'role': 'combobox', 'aria-autocomplete': 'list' as const, 'aria-expanded': hasList, 'aria-controls': hasList ? listId : undefined, 'aria-activedescendant': hasList && active >= 0 ? `${listId}-${active}` : undefined } : {})}
          onChange={event => {
            const parts = event.target.value.split(/[,،;؛\n]/);
            setTwice(null);
            if (parts.length > 1) {
              add(parts);
              return;
            }
            setTyped(event.target.value);
            setActive(-1);
            setOpen(true);
          }}
          onKeyDown={event => {
            if (event.nativeEvent.isComposing) return;
            if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && hasList) {
              event.preventDefault();
              const step = event.key === 'ArrowDown' ? 1 : -1;
              setActive(active < 0 && step < 0 ? hits.length - 1 : (active + step + hits.length) % hits.length);
            } else if (event.key === 'Enter' && query) {
              event.preventDefault();
              add([(hasList && hits[active]?.text) || typed]);
            } else if (event.key === 'Escape' && hasList) {
              event.preventDefault();
              event.stopPropagation();
              close();
            } else if (event.key === 'Backspace' && !typed && value.length) remove(value.at(-1)!);
          }}
          onBlur={event => {
            /* A word that was typed and not confirmed is not lost. */
            if (!box.current?.contains(event.relatedTarget) && query && twice === null) add([typed]);
            close();
          }}
        />
      </span>
      {hasList ? <OptionList id={listId} label={field?.labelId} hits={hits} query={query} active={active} chosen={[]} multiple={false} message={null} anchor={box} onActive={setActive} onChoose={item => add([item.text])} onClose={close} /> : null}
      <output className="lz-sr">{said}</output>
    </>
  );
}
