/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Field, Icon, IconButton, lzOptionList as OptionList, PopoverButton, Tags, TextInput, useReader, useTexts } from '../index';
import { describeFilter } from './describe';
import { readQuery, suggest, writeQuery, type GridField, type GridQuery, type QueryProblem } from './query';
import { fill, useWords } from './words';

export interface QueryBarProps {
  /** The columns that conditions can name. */
  fields: readonly GridField[];
  /** The query that is on now, as it was typed. Keep it in the address of the page or in a saved view. */
  value: string;
  /** Runs on Enter, and only when everything was understood. */
  onChange: (value: string, query: GridQuery) => void;
  /** What plain words can find, such as "Name or code". */
  placeholder?: string | undefined;
  /** Said to screen readers when it changes, such as "38 orders". */
  result?: string | undefined;
}

/** A search field that also understands conditions, such as `total>100`, in Arabic and English. */
export function QueryBar({ fields, value, onChange, placeholder, result }: QueryBarProps) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const id = useId();
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const caretTo = useRef<number | null>(null);
  const [draft, setDraft] = useState<string | null>(null);
  const [caret, setCaret] = useState(0);
  const [isOpen, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [problem, setProblem] = useState<QueryProblem | null>(null);
  const typed = draft ?? value;
  const applied = readQuery(value, fields);
  const hits = isOpen ? suggest(typed.slice(0, caret), fields) : [];
  const listId = `${id}-list`;

  useEffect(() => {
    if (caretTo.current === null) return;
    input.current?.setSelectionRange(caretTo.current, caretTo.current);
    caretTo.current = null;
  });
  const close = () => {
    setOpen(false);
    setActive(-1);
  };
  const run = (next: string) => {
    const { problems, ...query } = readQuery(next, fields);
    close();
    setProblem(problems[0] ?? null);
    if (problems.length) return;
    setDraft(null);
    onChange(next.trim(), query);
  };
  const take = (index: number) => {
    const hit = hits[index];
    if (!hit) return;
    const start = typed.slice(0, hit.from) + hit.insert;
    caretTo.current = start.length;
    setDraft(start + typed.slice(caret).trimStart());
    setCaret(start.length);
    setActive(-1);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    if (event.nativeEvent.isComposing) return;
    if (event.key === 'Enter') {
      event.preventDefault();
      if (active >= 0) take(active);
      else run(typed);
    } else if (event.key === 'Escape' && hits.length) {
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) {
        setCaret(event.currentTarget.selectionStart ?? typed.length);
        setOpen(true);
        return;
      }
      if (!hits.length) return;
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive(active < 0 && step < 0 ? hits.length - 1 : (active + step + hits.length) % hits.length);
    }
  };
  const explain = ({ kind, part, field }: QueryProblem) => (kind === 'field' ? fill(words.noField, part) : kind === 'missing' ? fill(words.missing, field?.title ?? '') : fill(words.badValue, part, field?.title ?? ''));
  const examples = fields.flatMap(field => {
    const choice = field.options?.[0]?.text;
    return field.kind === 'number' ? [`${field.title}>100`, `${field.title}:100..200`] : field.kind === 'date' ? [`${field.title}>=01/12/2026`] : choice ? [`${field.title}:${choice}`] : field.kind === 'text' ? [`${field.title}:"…"`] : [];
  }).slice(0, 6);
  return (
    <search className="lz-query">
      <Field id={id} label={words.query} error={problem ? explain(problem) : undefined}>
        <div ref={box} className="lz-query-box" onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) close();
        }}>
          <TextInput
            ref={input}
            // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- it is an input
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={hits.length > 0}
            aria-controls={hits.length ? listId : undefined}
            aria-activedescendant={hits.length && active >= 0 ? `${listId}-${active}` : undefined}
            placeholder={placeholder}
            autoComplete="off"
            spellCheck={false}
            enterKeyHint="search"
            start={<Icon name="search" />}
            end={typed ? <IconButton icon="x" label={texts.clear} onClick={() => {
              run('');
              input.current?.focus();
            }} /> : undefined}
            value={typed}
            onClick={event => {
              setCaret(event.currentTarget.selectionStart ?? 0);
              setOpen(true);
            }}
            onKeyDown={onKeyDown}
            onChange={(text, event) => {
              setProblem(null);
              setDraft(text);
              setCaret(event.target.selectionStart ?? text.length);
              setActive(-1);
              setOpen(true);
            }}
          />
          <PopoverButton iconOnly icon="info" variant="quiet" label={words.help}>
            <p>{words.helpText}</p>
            <ul className="lz-query-examples">{examples.map(one => <li key={one}><bdi dir={reader.language === 'ar' ? 'rtl' : 'ltr'}><code>{one}</code></bdi></li>)}</ul>
            <p>{words.helpQuote}</p>
          </PopoverButton>
        </div>
      </Field>
      {hits.length ? <OptionList id={listId} label={`${id}-label`} hits={hits.map(({ text, detail }) => ({ value: text, text, detail }))} query="" active={active} chosen={[]} multiple={false} message={null} anchor={box} onActive={setActive} onClose={close} onChoose={item => {
        take(hits.findIndex(hit => hit.text === item.value));
        input.current?.focus();
      }} /> : null}
      {applied.filters.length ? (
        <Tags label={words.conditions} items={applied.filters.map((filter, at) => ({ value: String(at), text: describeFilter(filter, fields.find(field => field.id === filter.field)!, words, reader) }))}
          onRemove={at => run(writeQuery({ text: applied.text, filters: applied.filters.filter((_, index) => String(index) !== at) }, fields))} />
      ) : null}
      <output className="lz-sr">{hits.length ? fill(words.suggestions, formatNumber(hits.length, reader)) : result}</output>
    </search>
  );
}
