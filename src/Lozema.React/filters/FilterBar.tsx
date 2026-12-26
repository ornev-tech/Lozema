/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { Button } from '../actions/Button';
import { Badge } from '../feedback/marks';
import { Field } from '../fields/Field';
import { TextInput } from '../fields/TextInput';
import { SidePanel } from '../overlays/SidePanel';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { useIsWide } from '../shared/useIsWide';

export interface FilterBarProps {
  search: string;
  /** Runs a moment after typing stops. Not needed with `query`. */
  onSearch?: ((text: string) => void) | undefined;
  /** A search of its own in place of the search field, such as `QueryBar`. `search` is then what stands in it. */
  query?: ReactNode;
  /** What can be found, such as "Number, name or phone". */
  placeholder?: string | undefined;
  /** How many filters are on. `useFilters` counts them. */
  count: number;
  /** Clears the filters and the search in one step. */
  onClear: () => void;
  /** Said to screen readers when it changes, such as "38 orders". */
  result?: string | undefined;
  /** The filters, each in a `Field`. On a phone they move into a panel behind one button. A bar without them only searches. */
  children?: ReactNode;
  /** At the end, such as the choice of columns. */
  tools?: ReactNode;
}

const TYPING_MS = 250;

/** The search and the filters above a list. */
export function FilterBar({ search, onSearch, query, placeholder, count, onClear, result, children, tools }: FilterBarProps) {
  const texts = useTexts();
  const reader = useReader();
  const isWide = useIsWide();
  const bar = useRef<HTMLDivElement>(null);
  const [typed, setTyped] = useState<string | null>(null);
  const [isOpen, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const send = useEffectEvent((text: string) => {
    if (text !== search) onSearch?.(text);
    setTyped(null);
  });
  useEffect(() => {
    if (typed === null) return undefined;
    const timer = setTimeout(() => send(typed), TYPING_MS);
    return () => clearTimeout(timer);
  }, [typed]);
  const clear = () => {
    setTyped(null);
    setNote(texts.filtersCleared);
    onClear();
  };
  const isActive = count > 0 || (typed ?? search) !== '';
  /* A search of its own is a landmark already. */
  const Bar = query ? 'div' : 'search';
  return (
    <Bar ref={bar} className="lz-filters">
      {query ?? <Field label={texts.search} className="lz-find">
        <TextInput
          type="search"
          start={<Icon name="search" />}
          placeholder={placeholder}
          value={typed ?? search}
          onChange={text => {
            setNote('');
            setTyped(text);
          }}
        />
      </Field>}
      {isWide ? (
        <>
          {children}
          {isActive ? (
            <Button
              variant="quiet"
              onClick={() => {
                clear();
                /* The button goes away, and the focus must not go with it. */
                bar.current?.querySelector('input')?.focus();
              }}
            >
              {texts.clearFilters}
            </Button>
          ) : null}
        </>
      ) : children ? (
        <>
          <Button icon="filter" aria-haspopup="dialog" onClick={() => setOpen(true)}>
            {texts.filters}
            {count ? <Badge tone="info"><bdi className="lz-num">{formatNumber(count, reader)}</bdi></Badge> : null}
          </Button>
          <SidePanel
            open={isOpen}
            title={texts.filters}
            onClose={() => setOpen(false)}
            footer={(
              <>
                <Button variant="main" onClick={() => setOpen(false)}>{texts.showResults}</Button>
                <Button onClick={() => { clear(); setOpen(false); }}>{texts.clearFilters}</Button>
              </>
            )}
          >
            <div className="lz-filter-list">{children}</div>
          </SidePanel>
        </>
      ) : null}
      {tools ? <div className="lz-filter-tools">{tools}</div> : null}
      <output className="lz-sr">{[note, result].filter(Boolean).join('. ')}</output>
    </Bar>
  );
}
