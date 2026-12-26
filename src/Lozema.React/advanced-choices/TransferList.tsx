/** @jsxImportSource react */
import { formatNumber, search } from '@lozema/core';
import { useId, useRef, useState, type ReactNode, type RefObject } from 'react';
import { announce, Badge, Checkbox, IconButton, TextInput, useReader } from '../index';
import { useWords } from './words';

export interface TransferItem {
  value: string;
  text: string;
  /** A code or a short detail. It is searched too. */
  detail?: string | undefined;
  /** The text in the other language. Searched, not shown. */
  other?: string | undefined;
  /** Stays where it is. */
  disabled?: boolean | undefined;
}
export interface TransferListProps {
  items: readonly TransferItem[];
  /** The chosen ones, in the order of `items`. */
  value: readonly string[];
  onChange: (value: string[]) => void;
  /** The names of the two lists, such as "All rights" and "Rights of this role". */
  labels?: { available: string; chosen: string } | undefined;
  disabled?: boolean | undefined;
}

const shownOf = (items: readonly TransferItem[], query: string) =>
  query.trim() ? search(items.map(item => ({ item, title: item.text, ...(item.other ? { other: item.other } : {}), ...(item.detail ? { detail: item.detail } : {}) })), query).map(({ item }) => item) : items;

interface SideProps {
  title: string;
  items: readonly TransferItem[];
  picked: readonly string[];
  onPick: (picked: string[]) => void;
  /** Moves one item at once, with a double click. */
  onMove: (value: string) => void;
  query: string;
  onQuery: (query: string) => void;
  find: RefObject<HTMLInputElement | null>;
  disabled: boolean;
}
function Side({ title, items, picked, onPick, onMove, query, onQuery, find, disabled }: SideProps) {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const shown = shownOf(items, query);
  const open = shown.filter(item => !item.disabled).map(({ value }) => value);
  const on = open.filter(value => picked.includes(value)).length;
  const others = picked.filter(value => !open.includes(value));
  return (
    <section className="lz-transfer-side" aria-labelledby={id}>
      <header>
        <strong id={id}>{title}</strong>
        <Badge><bdi className="lz-num">{picked.length ? `${formatNumber(picked.length, reader)} / ` : ''}{formatNumber(items.length, reader)}</bdi></Badge>
      </header>
      <TextInput ref={find} id={`${id}-find`} type="search" aria-label={`${words.find}: ${title}`} placeholder={words.find} value={query} onChange={onQuery} />
      <Checkbox label={words.all} checked={on > 0 && on === open.length} mixed={on > 0 && on < open.length} disabled={disabled || !open.length} onChange={checked => onPick(checked ? [...others, ...open] : others)} />
      {shown.length ? (
        <ul>
          {shown.map(item => (
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- a short way for the pointer; the box and the buttons do the same
            <li key={item.value} onDoubleClick={() => !disabled && !item.disabled && onMove(item.value)}>
              <Checkbox label={<bdi>{item.text}</bdi>} hint={item.detail === undefined ? undefined : <bdi>{item.detail}</bdi>} checked={picked.includes(item.value)} disabled={disabled || item.disabled} onChange={checked => onPick(checked ? [...picked, item.value] : picked.filter(value => value !== item.value))} />
            </li>
          ))}
        </ul>
      ) : <p className="lz-muted">{items.length ? words.nothing : words.empty}</p>}
    </section>
  );
}

/** Chooses many items by moving them from one list to the other. Both lists can be searched. Put it in a `Field` with `group`. */
export function TransferList({ items, value, onChange, labels, disabled = false }: TransferListProps) {
  const reader = useReader();
  const words = useWords();
  const [picked, setPicked] = useState<{ available: string[]; chosen: string[] }>({ available: [], chosen: [] });
  const [query, setQuery] = useState({ available: '', chosen: '' });
  const find = { available: useRef<HTMLInputElement>(null), chosen: useRef<HTMLInputElement>(null) };
  const lists = { available: items.filter(item => !value.includes(item.value)), chosen: items.filter(item => value.includes(item.value)) };
  /* What left a list by another way is not marked there any more. */
  const marks = (side: 'available' | 'chosen') => picked[side].filter(mark => lists[side].some(item => item.value === mark));
  const names = labels ?? { available: words.available, chosen: words.chosen };

  const move = (from: 'available' | 'chosen', moved: readonly string[]) => {
    if (!moved.length) return;
    onChange(items.filter(item => (from === 'available' ? value.includes(item.value) || moved.includes(item.value) : value.includes(item.value) && !moved.includes(item.value))).map(item => item.value));
    setPicked({ available: marks('available').filter(mark => !moved.includes(mark)), chosen: marks('chosen').filter(mark => !moved.includes(mark)) });
    const texts = items.filter(item => moved.includes(item.value)).map(item => item.text);
    announce((from === 'available' ? words.added : words.removed).replace('#', texts.length > 5 ? formatNumber(texts.length, reader) : texts.join('، ')));
  };
  const movable = (side: 'available' | 'chosen') => shownOf(lists[side], query[side]).filter(item => !item.disabled).map(item => item.value);
  /* The button stays reachable when nothing is left to move, so the focus is not lost. */
  const button = (icon: 'next' | 'back' | 'last' | 'first', label: string, from: 'available' | 'chosen', moved: readonly string[]): ReactNode => (
    <IconButton icon={icon} variant="default" label={label} disabled={disabled} aria-disabled={!moved.length || undefined} onClick={() => move(from, moved)} />
  );
  const side = (name: 'available' | 'chosen') => (
    <Side title={names[name]} items={lists[name]} picked={marks(name)} onPick={next => setPicked({ ...picked, [name]: next })} query={query[name]} onQuery={next => setQuery({ ...query, [name]: next })} find={find[name]} disabled={disabled}
      onMove={one => {
        move(name, [one]);
        /* The row is gone, and the focus must not go with it. */
        find[name].current?.focus();
      }}
    />
  );
  return (
    <div className="lz-transfer">
      {side('available')}
      <div className="lz-transfer-buttons">
        {button('next', words.add, 'available', marks('available'))}
        {button('last', words.addAll, 'available', movable('available'))}
        {button('back', words.remove, 'chosen', marks('chosen'))}
        {button('first', words.removeAll, 'chosen', movable('chosen'))}
      </div>
      {side('chosen')}
    </div>
  );
}
