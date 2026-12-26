/** @jsxImportSource react */
import { formatDate, formatNumber, normalize } from '@lozema/core';
import { useId, useLayoutEffect, useMemo, useRef, useState, type ChangeEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Button, lzOptionList, MenuButton, useFieldLink, useOwnError, useReader, type ComboItem } from '../index';
import { classes } from '../shared/styles';
import { askedAt, callAt, caretIn, fieldBeside, labelsOf, toShown, toStored, visible, type Asked } from './display';
import { Failure, functions, readFormula, type FormulaField, type FormulaProblem, type FormulaType, type FormulaValue } from './language';
import { kinds, useWords } from './words';

export interface FormulaEditorProps {
  /** What the formula may read. The same list belongs to the server. */
  fields: readonly FormulaField[];
  /** The stored formula, with the ids of the fields: `[price] * [count]`. */
  value: string;
  /** Runs with every change, also while the formula is not finished. Ask `readFormula` before saving. */
  onChange: (value: string) => void;
  /** What has to come out, such as `number` for a price. */
  gives?: FormulaType | undefined;
  /** Gives it a name when it stands outside a `Field`. */
  'aria-label'?: string | undefined;
  rows?: number | undefined;
  disabled?: boolean | undefined;
  readOnly?: boolean | undefined;
}
const MOST_HITS = 8;

/** Writes a formula with fields and functions, and says what is wrong and what comes out. The language can do nothing but calculate. */
export function FormulaEditor({ fields, value, onChange, gives, rows = 3, disabled = false, readOnly = false, 'aria-label': label }: FormulaEditorProps) {
  const reader = useReader();
  const words = useWords();
  const { field: link, aria } = useFieldLink();
  const area = useRef<HTMLTextAreaElement>(null);
  const goesTo = useRef<number | null>(null);
  const [listId, helpId] = [useId(), useId()];
  const labels = useMemo(() => labelsOf(fields), [fields]);
  const [caret, setCaret] = useState(0);
  const [isWriting, setWriting] = useState(false);
  /* What was asked for when the list was closed. It opens again with the next letter. */
  const [closed, setClosed] = useState('');
  const [active, setActive] = useState(0);
  const shown = toShown(value, labels);
  const isOff = disabled || readOnly;

  /* A name that was finished is written anew, and the browser then puts the caret at the end. */
  useLayoutEffect(() => {
    if (goesTo.current === null) return;
    area.current?.setSelectionRange(goesTo.current, goesTo.current);
    goesTo.current = null;
  });

  /* ---------- what is wrong, or what comes out ---------- */
  const { formula, problem: found } = useMemo(() => readFormula(value, fields), [value, fields]);
  const problem: (Omit<FormulaProblem, 'code'> & { code: FormulaProblem['code'] | 'gives' }) | undefined = found ?? (gives && formula.type !== gives ? { code: 'gives', from: 0, to: value.length, detail: gives } : undefined);
  const says = problem ? words.problems[problem.code].replace('#', problem.code === 'type' || problem.code === 'gives' ? words.types[problem.detail as FormulaType] : (problem.detail ?? '')) : null;
  const isEmpty = found?.code === 'empty';
  useOwnError(isWriting || isEmpty ? null : says);
  const textOf = (result: FormulaValue): string => {
    if (result === null || result === '') return words.empty;
    if (typeof result === 'number') return formatNumber(result, reader, { maximumFractionDigits: 6 });
    if (typeof result === 'boolean') return result ? words.yes : words.no;
    return formula?.type === 'date' ? formatDate(result, reader) : result;
  };
  const example = (): ReactNode => {
    if (!formula) return null;
    if (formula.fields.some(id => fields.find(field => field.id === id)?.example === undefined)) return words.correct;
    try {
      return <>{words.result}: <strong><bdi>{textOf(formula.run(Object.fromEntries(fields.map(field => [field.id, field.example ?? null]))))}</bdi></strong></>;
    } catch (error) {
      if (error instanceof Failure) return words.failures[error.code];
      throw error;
    }
  };
  const showPlace = () => {
    const place = (at: number) => toShown(value.slice(0, at), labels).length;
    area.current?.focus();
    area.current?.setSelectionRange(place(problem!.from), place(problem!.to));
  };
  const call = isWriting ? callAt(shown, caret) : null;
  const help = call && words.functions[call.name];

  /* ---------- suggestions ---------- */
  const asked: Asked | null = isWriting && !isOff ? askedAt(shown, caret) : null;
  const hitsOf = ({ query, isField }: Asked): ComboItem[] => {
    const wanted = normalize(query);
    const some = fields.filter(field => normalize(labels.get(field.id)!).includes(wanted) || field.id.toLowerCase().includes(wanted)).map(field => ({ value: `[${field.id}]`, text: labels.get(field.id)!, detail: words.types[field.type] }));
    const calls = isField ? [] : functions.filter(({ name }) => name.startsWith(query.toUpperCase()) || (query.length > 1 && normalize(words.functions[name]![0]).includes(wanted))).map(({ name }) => ({ value: name, text: name, detail: words.functions[name]![0] }));
    return [...calls, ...some].slice(0, MOST_HITS);
  };
  const hits = asked && `${asked.from} ${asked.query}` !== closed ? hitsOf(asked) : [];
  const current = Math.min(active, hits.length - 1);
  const close = () => setClosed(asked ? `${asked.from} ${asked.query}` : '');

  /** As if it was typed, so that undo brings back what was there. */
  const write = (text: string, from: number, to: number, back = 0) => {
    const element = area.current!;
    element.focus();
    element.setSelectionRange(from, to);
    document.execCommand('insertText', false, text);
    const at = element.selectionEnd - back;
    goesTo.current = at;
    element.setSelectionRange(at, at);
    setCaret(at);
  };
  const insert = (item: string, from: number, to: number) => {
    if (item.startsWith('[')) write(toShown(item, labels), from, to);
    else write(`${item}()`, from, to, functions.find(one => one.name === item)!.takes.length ? 1 : 0);
  };
  const insertHere = (item: string) => {
    const { selectionStart, selectionEnd } = area.current!;
    insert(item, selectionStart, selectionEnd);
  };
  const choose = (item: ComboItem) => {
    if (asked) insert(item.value, asked.from, caret);
  };

  const change = (event: ChangeEvent<HTMLTextAreaElement>) => {
    const { value: typed, selectionEnd } = event.target;
    const next = toStored(typed, labels);
    const after = toShown(next, labels);
    const at = after === typed ? selectionEnd : caretIn(typed, selectionEnd, after, labels);
    if (after !== typed) goesTo.current = at;
    setCaret(at);
    setActive(0);
    setClosed('');
    onChange(next);
  };
  const onKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
    const { selectionStart, selectionEnd } = event.currentTarget;
    if (hits.length && !event.nativeEvent.isComposing) {
      const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
      if (by) setActive((current + by + hits.length) % hits.length);
      else if (event.key === 'Enter') choose(hits[current]!);
      else if (event.key === 'Escape') {
        close();
        event.stopPropagation();
      }
      if (by || event.key === 'Enter' || event.key === 'Escape') {
        event.preventDefault();
        return;
      }
    }
    const beside = selectionStart === selectionEnd && !isOff ? fieldBeside(shown, selectionStart, event.key) : null;
    if (beside) event.currentTarget.setSelectionRange(...beside);
  };
  const OptionList = lzOptionList;
  return (
    <div className="lz-formula">
      {readOnly ? null : (
        <div className="lz-formula-tools">
          <MenuButton size="sm" icon="plus" label={words.field} disabled={disabled || !fields.length} items={fields.map(field => ({ text: labels.get(field.id)!, onSelect: () => insertHere(`[${field.id}]`) }))} />
          <MenuButton size="sm" label={words.function} disabled={disabled} items={Object.entries(kinds).map(([kind, names]) => ({ text: words[kind as keyof typeof kinds], items: names.split(' ').map(name => ({ text: `${words.functions[name]![0]} (${name})`, onSelect: () => insertHere(name) })) }))} />
        </div>
      )}
      <textarea
        {...aria}
        ref={area}
        dir="ltr"
        rows={rows}
        value={shown}
        disabled={disabled}
        readOnly={readOnly}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        className="lz-input lz-formula-text"
        aria-label={label}
        aria-describedby={classes(aria['aria-describedby'], helpId)}
        aria-invalid={aria['aria-invalid'] ?? (!isWriting && !isEmpty && says !== null ? true : undefined)}
        aria-autocomplete="list"
        aria-controls={hits.length ? listId : undefined}
        aria-activedescendant={hits.length ? `${listId}-${current}` : undefined}
        onChange={change}
        onKeyDown={onKeyDown}
        onSelect={event => setCaret(event.currentTarget.selectionEnd)}
        onFocus={() => setWriting(true)}
        onBlur={() => setWriting(false)}
      />
      {hits.length ? <OptionList id={listId} label={link?.labelId} hits={hits} query={visible(asked!.query)} active={current} chosen={[]} multiple={false} message={null} anchor={area} onActive={setActive} onChoose={choose} onClose={close} /> : null}
      <output className="lz-sr">{hits.length ? words.found.replace('#', formatNumber(hits.length, reader)) : ''}</output>
      <div id={helpId} className="lz-formula-foot">
        {help ? <p className="lz-muted"><bdi className="lz-formula-name">{call.name}</bdi> {help[0]}{help[1] ? <>: {help[1].split(/[،,] /u).map((one, at, all) => <span key={at} className={at === Math.min(call.at, all.length - 1) ? 'lz-formula-now' : undefined}>{one}{at < all.length - 1 ? (reader.language === 'ar' ? '، ' : ', ') : ''}</span>)}</> : null}</p> : null}
        {problem ? (isEmpty ? null : <p className="lz-muted">{isWriting || !link ? (isWriting ? `${words.unfinished}: ${says}` : says) : null} <Button size="sm" variant="quiet" onClick={showPlace}>{words.show}</Button></p>) : <p>{example()}</p>}
      </div>
    </div>
  );
}
