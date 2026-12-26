/** @jsxImportSource react */
import { arrowStep, formatCount, isRtl, pieces } from '@lozema/core';
import { useId, useRef, useState, type KeyboardEvent } from 'react';
import { Icon, PopoverButton, Tags, TextInput, useFieldLink, useReader } from '../index';
import { childrenOf, found, leavesOf, pathOf, rowsOf, type Row, type TreeItem } from './tree';
import { chosenCount, useWords } from './words';

interface Common {
  items: readonly TreeItem[];
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
}
export interface TreeSelectProps extends Common {
  value: string | null;
  onChange: (value: string, item: TreeItem) => void;
}
export interface TreeMultiSelectProps extends Common {
  /** The lowest items that were chosen. One above them is on when all below it are. */
  value: readonly string[];
  onChange: (value: string[]) => void;
}

interface TreeProps {
  items: readonly TreeItem[];
  chosen: readonly string[];
  multiple: boolean;
  onChoose: (item: TreeItem) => void;
}
const INDENTS = ['', 'lz-tree-2', 'lz-tree-3', 'lz-tree-4', 'lz-tree-5'];

function Tree({ items, chosen, multiple, onChoose }: TreeProps) {
  const words = useWords();
  const id = useId();
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState<ReadonlySet<string>>(() => new Set(chosen.flatMap(value => pathOf(items, value).slice(0, -1).map(item => item.value))));
  /* While searching, everything that was found is open until the person closes it. */
  const [closed, setClosed] = useState<ReadonlySet<string>>(new Set());
  const [active, setActive] = useState<string | null>(multiple ? null : (chosen[0] ?? null));
  const list = useRef<HTMLDivElement>(null);
  const text = query.trim();
  const hits = text ? found(items, text) : null;
  const opened = hits ? new Set([...open, ...hits.open].filter(value => !closed.has(value))) : open;
  const rows = rowsOf(hits?.items ?? items, opened);
  const entry = rows.some(row => row.item.value === active) ? active : (rows[0]?.item.value ?? null);
  const whole = (item: TreeItem) => pathOf(items, item.value).at(-1) ?? item;

  const stateOf = (item: TreeItem) => {
    if (!multiple) return chosen.includes(item.value);
    const leaves = leavesOf(whole(item));
    const on = leaves.filter(value => chosen.includes(value)).length;
    return on === 0 ? false : on === leaves.length ? true : 'mixed';
  };
  const show = (value: string, isOpen: boolean) => {
    setOpen(new Set(isOpen ? [...open, value] : [...open].filter(other => other !== value)));
    setClosed(new Set(isOpen ? [...closed].filter(other => other !== value) : [...closed, value]));
  };
  const go = (row: Row | undefined) => {
    if (!row) return;
    setActive(row.item.value);
    [...(list.current?.querySelectorAll<HTMLElement>('[role="treeitem"]') ?? [])].find(node => node.dataset['value'] === row.item.value)?.focus();
  };
  const choose = (item: TreeItem) => {
    if (!item.disabled) onChoose(whole(item));
  };
  const keys = (event: KeyboardEvent<HTMLElement>, row: Row) => {
    const at = rows.indexOf(row);
    const step = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const hasBelow = childrenOf(row.item).length > 0;
    if (event.key === 'ArrowDown') go(rows[at + 1]);
    else if (event.key === 'ArrowUp') go(rows[at - 1]);
    else if (event.key === 'Home') go(rows[0]);
    else if (event.key === 'End') go(rows.at(-1));
    else if (event.key === 'Enter' || event.key === ' ') choose(row.item);
    /* Forward opens and then goes in, back closes and then goes out. */
    else if (step === 1 && row.isOpen) go(rows[at + 1]);
    else if (step === 1 && hasBelow) show(row.item.value, true);
    else if (step === -1 && row.isOpen) show(row.item.value, false);
    else if (step === -1) go(rows.find(other => other.item.value === row.parent));
    else if (!step) return;
    event.preventDefault();
    event.stopPropagation();
  };
  return (
    <div className="lz-tree-panel">
      <TextInput id={id} type="search" aria-label={words.find} placeholder={words.find} value={query}
        onChange={next => {
          setQuery(next);
          setClosed(new Set());
        }}
        onKeyDown={event => {
          if (event.key !== 'ArrowDown') return;
          event.preventDefault();
          go(rows.find(row => row.item.value === entry));
        }}
      />
      {/* oxlint-disable-next-line jsx-a11y/interactive-supports-focus -- one of its rows takes the focus */}
      <div ref={list} role="tree" className="lz-tree" aria-label={words.choose} aria-multiselectable={multiple || undefined}>
        {rows.map(row => {
          const { item, level, isOpen, position, size } = row;
          const state = stateOf(item);
          const hasBelow = childrenOf(item).length > 0;
          return (
            // oxlint-disable-next-line jsx-a11y/click-events-have-key-events -- see onKeyDown, which the rule does not follow
            <div key={item.value} role="treeitem" data-value={item.value} tabIndex={item.value === entry ? 0 : -1} aria-level={level} aria-posinset={position} aria-setsize={size} aria-expanded={hasBelow ? isOpen : undefined} aria-disabled={item.disabled || undefined}
              {...(multiple ? { 'aria-checked': state } : { 'aria-selected': state === true })}
              className={['lz-item', INDENTS[Math.min(level, INDENTS.length) - 1]].filter(Boolean).join(' ')}
              onFocus={() => setActive(item.value)}
              onKeyDown={event => keys(event, row)}
              onClick={() => choose(item)}
            >
              {hasBelow ? (
                /* Only for the pointer: the arrow keys do the same, and the row says whether it is open. */
                // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-static-element-interactions -- see above
                <span className="lz-tree-toggle" aria-hidden="true" onClick={event => {
                  event.stopPropagation();
                  show(item.value, !isOpen);
                }}><Icon name="next" /></span>
              ) : <span className="lz-tree-toggle" />}
              {multiple ? <span className="lz-tree-box" aria-hidden="true">{state === true ? <Icon name="check" /> : null}</span> : null}
              <bdi className="lz-clip">{text ? pieces(item.text, text).map((piece, at) => (piece.found ? <mark key={at}>{piece.text}</mark> : piece.text)) : item.text}</bdi>
              {!multiple && state ? <span className="lz-item-end"><Icon name="check" /></span> : null}
            </div>
          );
        })}
      </div>
      <output>{rows.length ? '' : words.nothing}</output>
    </div>
  );
}

const useNamed = () => {
  const newId = useId();
  const { aria, field } = useFieldLink();
  const id = aria.id ?? newId;
  return { 'id': id, 'aria-labelledby': field ? `${field.labelId} ${id}` : undefined, 'aria-describedby': aria['aria-describedby'] };
};

/** One item of a tree, such as a category. The button shows the whole path, because the same name may stand in two places. */
export function TreeSelect({ items, value, onChange, placeholder, disabled }: TreeSelectProps) {
  const words = useWords();
  const named = useNamed();
  const path = value === null ? [] : pathOf(items, value);
  return (
    <span className="lz-tree-path">
      <PopoverButton {...named} label={path.map(item => item.text).join(' / ') || (value ?? placeholder ?? words.choose)} heading={placeholder ?? words.choose} disabled={disabled}>
        {close => <Tree items={items} chosen={value === null ? [] : [value]} multiple={false} onChoose={item => {
          onChange(item.value, item);
          close();
        }} />}
      </PopoverButton>
    </span>
  );
}

/** Several items of a tree. Choosing one that has others below it chooses all of them. */
export function TreeMultiSelect({ items, value, onChange, placeholder, disabled }: TreeMultiSelectProps) {
  const words = useWords();
  const reader = useReader();
  const named = useNamed();
  const order = items.flatMap(function leaves(item: TreeItem): string[] {
    return childrenOf(item).length ? childrenOf(item).flatMap(leaves) : [item.value];
  });
  const change = (next: readonly string[]) => onChange(order.filter(leaf => next.includes(leaf)));
  return (
    <div className="lz-tree-field">
      <PopoverButton {...named} label={value.length ? formatCount(value.length, chosenCount, reader) : (placeholder ?? words.choose)} heading={placeholder ?? words.choose} disabled={disabled}>
        <Tree items={items} chosen={value} multiple onChoose={item => {
          const leaves = leavesOf(item);
          change(leaves.every(leaf => value.includes(leaf)) ? value.filter(leaf => !leaves.includes(leaf)) : [...value, ...leaves]);
        }} />
      </PopoverButton>
      {value.length ? <Tags label={words.chosen} items={value.map(leaf => ({ value: leaf, text: pathOf(items, leaf).at(-1)?.text ?? leaf }))} onRemove={disabled ? undefined : leaf => change(value.filter(other => other !== leaf))} /> : null}
    </div>
  );
}
