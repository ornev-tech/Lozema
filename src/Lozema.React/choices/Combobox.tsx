/** @jsxImportSource react */
import { formatNumber, pieces, place, search } from '@lozema/core';
import { useEffect, useEffectEvent, useId, useLayoutEffect, useMemo, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { IconButton } from '../actions/Button';
import { useFieldLink } from '../fields/Field';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { usePopover } from '../shared/usePopover';
import { withNumbers } from '../shared/withNumbers';

export interface ComboItem {
  value: string;
  text: string;
  /** A code or a short detail beside the text. It is searched too. */
  detail?: string | undefined;
  /** The same text in the other language, and other words people use. Searched, not shown. */
  other?: string | undefined;
  also?: string | undefined;
  disabled?: boolean | undefined;
}
interface ComboCommon {
  /** The whole list. It is searched here, in Arabic and Latin letters. */
  items?: readonly ComboItem[] | undefined;
  /** Or a service that searches. It runs a moment after the last key; `signal` stops an answer that is no longer wanted. */
  load?: ((query: string, signal: AbortSignal) => Promise<readonly ComboItem[]>) | undefined;
  /** For `load`: the fewest letters to search for. */
  minLength?: number | undefined;
  placeholder?: string | undefined;
  disabled?: boolean | undefined;
  /** Adds a record that is missing. `label` names it: "Add customer". The new item is chosen. */
  create?: { label: string; run: (typed: string) => Promise<ComboItem | null> } | undefined;
}
export interface ComboboxProps extends ComboCommon {
  value: string | null;
  onChange: (value: string | null, item: ComboItem | null) => void;
  /** With `load`: the item of `value`, so that its text can be shown before anything is loaded. */
  selected?: ComboItem | null | undefined;
  clearable?: boolean | undefined;
  /** Any text is allowed and the list only suggests. `value` is then the text itself, also when an item is chosen. */
  free?: boolean | undefined;
}
export interface MultiSelectProps extends ComboCommon {
  value: readonly string[];
  onChange: (value: string[], items: ComboItem[]) => void;
  /** With `load`: the items of `value`. */
  selected?: readonly ComboItem[] | undefined;
  /** So many tags are shown; the rest is a number. All of them are marked in the list. */
  maxShown?: number | undefined;
  /** With `items`: a first line chooses everything that was found, or takes it back. */
  all?: boolean | undefined;
}

const TYPING_MS = 250;
/** More than this cannot be read. The list asks for another word instead. */
const MOST = 100;
/** The line that chooses everything. No item of a page has this value. */
const ALL = '\0all';
type Found = { query: string; items: readonly ComboItem[] } | { query: string; failed: true };

const findable = new WeakMap<ComboItem, { item: ComboItem; title: string; other?: string; detail?: string; also?: string }>();
const toFindable = (item: ComboItem) => {
  let entry = findable.get(item);
  if (!entry) {
    const { text: title, other, detail, also } = item;
    entry = { item, title, ...(other ? { other } : {}), ...(detail ? { detail } : {}), ...(also ? { also } : {}) };
    findable.set(item, entry);
  }
  return entry;
};

/** What the list shows for a query: from the given items or from the service. */
const useFound = ({ items, load, minLength = 0 }: ComboCommon, query: string, isOpen: boolean) => {
  const [found, setFound] = useState<Found | null>(null);
  const tooShort = !items && query.length < minLength;
  const ask = useEffectEvent((signal: AbortSignal) => load?.(query, signal));
  const usesService = !items;
  useEffect(() => {
    if (!isOpen || !usesService || tooShort) return undefined;
    const control = new AbortController();
    const timer = setTimeout(
      async () => {
        try {
          const answer = await ask(control.signal);
          if (answer && !control.signal.aborted) setFound({ query, items: answer });
        } catch {
          if (!control.signal.aborted) setFound({ query, failed: true });
        }
      },
      query ? TYPING_MS : 0,
    );
    return () => {
      clearTimeout(timer);
      control.abort();
    };
  }, [isOpen, usesService, tooShort, query]);
  const local = useMemo(() => (items && query ? search(items.map(toFindable), query).map(entry => entry.item) : (items ?? [])), [items, query]);
  if (items) return { hits: local, state: 'ready' as const };
  if (tooShort) return { hits: [], state: 'short' as const };
  if (found?.query !== query) return { hits: [], state: 'loading' as const };
  return 'failed' in found ? { hits: [], state: 'failed' as const } : { hits: found.items, state: 'ready' as const };
};

interface ListProps {
  id: string;
  label: string | undefined;
  hits: readonly ComboItem[];
  query: string;
  active: number;
  chosen: readonly string[];
  multiple: boolean;
  message: string | null;
  anchor: RefObject<HTMLElement | null>;
  onActive: (index: number) => void;
  onChoose: (item: ComboItem) => void;
  onClose: () => void;
}

export function OptionList({ id, label, hits, query, active, chosen, multiple, message, anchor, onActive, onChoose, onClose }: ListProps) {
  const panel = useRef<HTMLDivElement>(null);
  usePopover({ panel, anchor, onClose });
  /* The list changes its height while typing, so it is put in place again. */
  useLayoutEffect(() => {
    if (!panel.current || !anchor.current) return;
    panel.current.style.setProperty('min-inline-size', `${anchor.current.offsetWidth}px`);
    place(panel.current, anchor.current);
  });
  useEffect(() => {
    if (active >= 0) document.getElementById(`${id}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [id, active]);
  return (
    // oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- keeps the focus in the field, where the keys are
    <div ref={panel} popover="manual" className="lz-pop lz-pop-list" onMouseDown={event => event.preventDefault()}>
      {hits.length ? (
        // oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the browser's own list cannot search or mark letters
        <div role="listbox" id={id} aria-labelledby={label} aria-multiselectable={multiple || undefined}>
          {hits.map((item, index) => {
            const isChosen = chosen.includes(item.value);
            return (
              // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/interactive-supports-focus, jsx-a11y/prefer-tag-over-role -- the keys are handled in the field
              <div key={item.value} role="option" id={`${id}-${index}`} aria-selected={isChosen} aria-disabled={item.disabled || undefined} className={classes('lz-item lz-option', index === active && 'lz-option-active')} onPointerMove={() => index !== active && onActive(index)} onClick={() => onChoose(item)}>
                {isChosen ? <Icon name="check" /> : <span className="lz-item-space" />}
                <bdi className="lz-clip">{query && item.value !== ALL ? pieces(item.text, query).map((piece, at) => (piece.found ? <mark key={at}>{piece.text}</mark> : piece.text)) : item.text}</bdi>
                {item.detail ? (
                  <span className="lz-item-end lz-muted">
                    <bdi>{item.detail}</bdi>
                  </span>
                ) : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {message ? <p>{message}</p> : null}
    </div>
  );
}

interface BaseProps extends ComboCommon {
  chosen: readonly string[];
  /** The text in the field while nobody types. */
  text: string;
  multiple?: boolean;
  tags?: ReactNode;
  onChoose: (item: ComboItem) => void;
  onEmpty?: (() => void) | undefined;
  onBack?: (() => void) | undefined;
  /** Every text that is typed counts. */
  onType?: ((typed: string) => void) | undefined;
  onAll?: ((found: ComboItem[]) => void) | undefined;
}

function ComboBase({ chosen, text, multiple = false, tags, onChoose, onEmpty, onBack, onType, onAll, placeholder, disabled, create, ...source }: BaseProps) {
  const reader = useReader();
  const texts = useTexts();
  const listId = useId();
  const { aria, field } = useFieldLink();
  const box = useRef<HTMLSpanElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [isOpen, setOpen] = useState(false);
  const [typed, setTyped] = useState<string | null>(null);
  const [active, setActive] = useState(-1);
  const [isCreating, setCreating] = useState(false);
  const query = (typed ?? '').trim();
  const { hits: all, state } = useFound(source, query, isOpen);
  const usable = onAll ? all.filter(item => !item.disabled) : [];
  const allLine: ComboItem[] = usable.length > 1 ? [{ value: ALL, text: texts.selectAll, detail: formatNumber(usable.length, reader) }] : [];
  const hits = [...allLine, ...all.slice(0, MOST)];
  const marked = allLine.length && usable.every(item => chosen.includes(item.value)) ? [ALL, ...chosen] : chosen;
  /* While typing, the best match is ready for Enter. */
  const current = active < 0 && query && !onType ? hits.findIndex(item => !item.disabled && item.value !== ALL) : Math.min(active, hits.length - 1);
  const count = (words: string, n: number) => withNumbers(reader, words, n);
  const message = state === 'short' ? count(texts.typeMore, source.minLength ?? 0) : state === 'loading' ? texts.loading : state === 'failed' ? texts.loadFailed : !hits.length ? (onType ? null : texts.noResults) : all.length > MOST ? count(texts.firstOnly, MOST) : null;

  const open = () => {
    if (isOpen || disabled) return;
    setOpen(true);
    setActive(multiple ? -1 : all.findIndex(item => chosen.includes(item.value)));
  };
  const close = () => {
    setOpen(false);
    setTyped(null);
    setActive(-1);
  };
  const choose = (item: ComboItem) => {
    if (item.disabled) return;
    if (item.value === ALL) return onAll?.(usable);
    onChoose(item);
    if (multiple) setTyped(null);
    else close();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    const { key } = event;
    if (event.nativeEvent.isComposing) return;
    if (key === 'ArrowDown' || key === 'ArrowUp') {
      event.preventDefault();
      if (!isOpen) return open();
      const step = key === 'ArrowDown' ? 1 : -1;
      const from = current < 0 && step < 0 ? hits.length : current;
      for (let i = 1; i <= hits.length; i++) {
        const next = (from + step * i + hits.length * 2) % hits.length;
        if (!hits[next]?.disabled) return setActive(next);
      }
    } else if (key === 'Enter' && isOpen) {
      const item = hits[current];
      /* A text of one's own is complete: Enter then does what it does in any field. */
      if (!item && onType) return close();
      event.preventDefault();
      if (item) choose(item);
    } else if (key === 'Escape' && isOpen) {
      /* Only the list closes, not the dialog around it. */
      event.preventDefault();
      event.stopPropagation();
      close();
    } else if (key === 'Backspace' && !typed && !input.current?.value) onBack?.();
  };
  const runCreate = async () => {
    if (!create || isCreating) return;
    setCreating(true);
    const words = query;
    close();
    try {
      const item = await create.run(words);
      if (item) onChoose(item);
    } finally {
      setCreating(false);
      input.current?.focus();
    }
  };
  const hasList = isOpen && hits.length > 0;
  return (
    <>
      <span
        ref={box}
        className="lz-box lz-combo"
        onBlur={event => {
          if (!event.currentTarget.contains(event.relatedTarget)) close();
        }}
      >
        {tags}
        <input {...aria} ref={input} role="combobox" type="text" dir="auto" autoComplete="off" spellCheck={false} aria-autocomplete="list" aria-expanded={isOpen} aria-controls={hasList ? listId : undefined} aria-activedescendant={hasList && current >= 0 ? `${listId}-${current}` : undefined} className="lz-input" placeholder={placeholder ?? ' '} disabled={disabled} value={typed ?? text} onClick={open} onKeyDown={onKeyDown}
          onChange={event => {
            setTyped(event.target.value);
            setActive(-1);
            setOpen(true);
            if (onType) onType(event.target.value);
            else if (event.target.value === '') onEmpty?.();
          }}
        />
        <span className="lz-combo-end">
          {onEmpty && chosen.length ? (
            <IconButton icon="x" label={texts.clear} disabled={disabled} onClick={() => {
              onEmpty();
              close();
              input.current?.focus();
            }} />
          ) : null}
          <IconButton icon="down" label={texts.showList} tabIndex={-1} aria-expanded={isOpen} disabled={disabled} onClick={() => {
            input.current?.focus();
            if (isOpen) close();
            else open();
          }} />
          {create ? <IconButton icon="plus" label={create.label} disabled={disabled} busy={isCreating} onClick={() => void runCreate()} /> : null}
        </span>
      </span>
      {isOpen && (hits.length || message) ? <OptionList id={listId} label={field?.labelId} hits={hits} query={query} active={current} chosen={marked} multiple={multiple} message={message} anchor={box} onActive={setActive} onChoose={choose} onClose={close} /> : null}
      <output className="lz-sr">{isOpen ? (message ?? count(texts.results, all.length)) : ''}</output>
    </>
  );
}

/** Keeps what was chosen, because the next answer of a service may not hold it. */
const useKnown = (items: readonly ComboItem[] | undefined, selected: readonly ComboItem[]) => {
  const [picked, setPicked] = useState<readonly ComboItem[]>([]);
  return {
    find: (value: string) => [selected, picked, items ?? []].flatMap(list => list.find(item => item.value === value) ?? [])[0],
    remember: (item: ComboItem) => setPicked(list => [...list.filter(other => other.value !== item.value), item]),
  };
};

/** Finds and chooses one item of a long list. */
export function Combobox({ value, onChange, selected, clearable = false, free = false, ...rest }: ComboboxProps) {
  const known = useKnown(rest.items, selected ? [selected] : []);
  if (free) {
    const take = (text: string, item: ComboItem | null) => onChange(text || null, item);
    const same = rest.items?.find(item => item.text === value);
    return <ComboBase {...rest} chosen={value === null ? [] : [same?.value ?? value]} text={value ?? ''} onChoose={item => take(item.text, item)} onType={text => take(text, null)} onEmpty={clearable ? () => take('', null) : undefined} />;
  }
  return (
    <ComboBase
      {...rest}
      chosen={value === null ? [] : [value]}
      text={value === null ? '' : (known.find(value)?.text ?? value)}
      onChoose={item => {
        known.remember(item);
        onChange(item.value, item);
      }}
      onEmpty={clearable ? () => value !== null && onChange(null, null) : undefined}
    />
  );
}

/** Finds and chooses several items. Backspace in the empty field removes the last one. */
export function MultiSelect({ value, onChange, selected = [], maxShown = 3, all = false, ...rest }: MultiSelectProps) {
  const reader = useReader();
  const texts = useTexts();
  const tags = useRef<HTMLSpanElement>(null);
  const known = useKnown(rest.items, selected);
  const itemOf = (id: string) => known.find(id) ?? { value: id, text: id };
  const change = (next: string[], added?: ComboItem) => onChange(next, next.map(id => (added?.value === id ? added : itemOf(id))));
  const remove = (id: string) => change(value.filter(other => other !== id));
  const hidden = value.length - maxShown;
  return (
    <ComboBase
      {...rest}
      multiple
      chosen={value}
      text=""
      onAll={all && rest.items ? found => {
        const ids = found.map(item => item.value);
        change(ids.every(id => value.includes(id)) ? value.filter(id => !ids.includes(id)) : [...value, ...ids.filter(id => !value.includes(id))]);
      } : undefined}
      onBack={() => value.length && remove(value.at(-1)!)}
      onChoose={item => {
        if (value.includes(item.value)) return remove(item.value);
        known.remember(item);
        return change([...value, item.value], item);
      }}
      tags={
        value.length ? (
          <span className="lz-tags" ref={tags}>
            {value.slice(0, maxShown).map(id => (
              <span className="lz-tag" key={id}>
                <bdi className="lz-clip">{itemOf(id).text}</bdi>
                <button
                  type="button"
                  disabled={rest.disabled}
                  aria-label={texts.removeItem.replace('#', itemOf(id).text)}
                  onClick={() => {
                    tags.current?.parentElement?.querySelector('input')?.focus();
                    remove(id);
                  }}
                >
                  <Icon name="x" />
                </button>
              </span>
            ))}
            {hidden > 0 ? <span className="lz-muted">{withNumbers(reader, texts.andMore, hidden)}</span> : null}
          </span>
        ) : null
      }
    />
  );
}
