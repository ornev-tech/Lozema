/** @jsxImportSource react */
import { formatNumber, search } from '@lozema/core';
import { useState } from 'react';
import { Button, CheckboxGroup, DatePicker, Field, NumberInput, PopoverButton, Select, TextInput, useReader, useTexts } from '../index';
import { operatorText } from './describe';
import type { GridField, GridFilter, GridOperator } from './query';
import { fill, useWords } from './words';

export interface ColumnFilterProps {
  field: GridField;
  /** The condition of this column, or `null`. */
  value: GridFilter | null;
  onChange: (value: GridFilter | null) => void;
}
const operators: Record<Exclude<GridField['kind'], 'choice'>, readonly GridOperator[]> = {
  text: ['has', 'is'],
  number: ['is', 'above', 'from', 'below', 'to', 'between'],
  date: ['is', 'above', 'from', 'below', 'to', 'between'],
};
/** So many values can be read without a search. */
const FEW = 8;

function Values({ field, value, onDone }: { field: GridField; value: GridFilter | null; onDone: (value: GridFilter | null) => void }) {
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const options = field.options ?? [];
  const [picked, setPicked] = useState<readonly string[]>(value?.values ?? []);
  const [typed, setTyped] = useState('');
  const shown = typed.trim() ? search(options.map(option => ({ option, title: option.text, ...(option.other ? { other: option.other } : {}) })), typed).map(one => one.option) : options;
  const isShown = (id: string) => shown.some(option => option.value === id);
  return (
    <form className="lz-column-filter" onSubmit={event => {
      event.preventDefault();
      onDone(picked.length ? { field: field.id, is: 'oneOf', values: options.map(option => option.value).filter(id => picked.includes(id)) } : null);
    }}>
      {options.length > FEW ? <Field label={words.find}><TextInput type="search" value={typed} onChange={setTyped} /></Field> : null}
      <fieldset className="lz-column-values">
        <legend className="lz-sr">{field.title}</legend>
        {shown.length ? (
          <CheckboxGroup
            selectAll
            items={shown.map(({ value: id, text, count }) => ({ value: id, text: <>{text}{count === undefined ? null : <> <bdi className="lz-num lz-muted">{formatNumber(count, reader)}</bdi></>}</> }))}
            value={picked.filter(isShown)}
            /* What the search hides stays as it was. */
            onChange={next => setPicked([...picked.filter(id => !isShown(id)), ...next])}
          />
        ) : <p>{texts.noResults}</p>}
      </fieldset>
      <Actions onClear={() => onDone(null)} />
    </form>
  );
}

function Conditions({ field, value, onDone }: { field: GridField & { kind: 'text' | 'number' | 'date' }; value: GridFilter | null; onDone: (value: GridFilter | null) => void }) {
  const words = useWords();
  const choices = operators[field.kind];
  const [is, setIs] = useState<GridOperator>(value?.is ?? choices[0]!);
  const [ends, setEnds] = useState<readonly (string | null)[]>(value?.values ?? []);
  const [wrong, setWrong] = useState<readonly boolean[]>([]);
  const [error, setError] = useState<string | null>(null);
  const set = (at: number, next: string | null, isWrong = false) => {
    setError(null);
    setEnds(now => [0, 1].map(index => (index === at ? next : (now[index] ?? null))));
    setWrong(now => [0, 1].map(index => (index === at ? isWrong : (now[index] ?? false))));
  };
  const places = is === 'between' ? [0, 1] : [0];
  const input = (at: number) => {
    const now = ends[at] ?? null;
    if (field.kind === 'number') return <NumberInput value={now === null ? null : Number(now)} onChange={(next, problem) => set(at, next === null ? null : String(next), problem !== null)} />;
    if (field.kind === 'date') return <DatePicker value={now} onChange={(next, problem) => set(at, next, problem !== null)} />;
    return <TextInput value={now ?? ''} onChange={next => set(at, next)} />;
  };
  return (
    <form className="lz-column-filter" noValidate onSubmit={event => {
      event.preventDefault();
      const values = places.flatMap(at => ends[at]?.trim() || []);
      if (places.some(at => wrong[at]) || (values.length && values.length < places.length)) {
        setError(words.notValid);
        return;
      }
      const [first, last] = values;
      if (first && last && (field.kind === 'number' ? Number(first) > Number(last) : first > last)) {
        setError(words.endFirst);
        return;
      }
      onDone(values.length ? { field: field.id, is, values } : null);
    }}>
      <Field label={words.condition}>
        <Select value={is} items={choices.map(one => ({ value: one, text: operatorText(one, field.kind, words) }))} onChange={next => next && setIs(next)} />
      </Field>
      {places.map(at => <Field key={at} label={places.length > 1 ? (at ? words.last : words.first) : words.value} error={at === places.length - 1 ? error : undefined}>{input(at)}</Field>)}
      <Actions onClear={() => onDone(null)} />
    </form>
  );
}

function Actions({ onClear }: { onClear: () => void }) {
  const words = useWords();
  return (
    <div className="lz-column-actions">
      <Button type="submit" variant="main">{words.apply}</Button>
      <Button onClick={onClear}>{words.clear}</Button>
    </div>
  );
}

/** The filter of one column, behind a button in its header: a list of values, or a condition. */
export function ColumnFilter({ field, value, onChange }: ColumnFilterProps) {
  const words = useWords();
  return (
    <PopoverButton iconOnly icon="filter" variant="quiet" size="sm" className={value ? 'lz-column-filtered' : undefined} label={fill(value ? words.filterOn : words.filterBy, field.title)} heading={fill(words.filterBy, field.title)}>
      {close => {
        const done = (next: GridFilter | null) => {
          onChange(next);
          close();
        };
        const { kind } = field;
        return kind === 'choice' ? <Values field={field} value={value} onDone={done} /> : <Conditions field={{ ...field, kind }} value={value} onDone={done} />;
      }}
    </PopoverButton>
  );
}
