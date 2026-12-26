/** @jsxImportSource react */
import { formatNumber, type AnyIcon } from '@lozema/core';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';

/** A status in a word or two. The words must make sense without the color. */
export function Badge({ tone = 'neutral', icon, children }: { tone?: Tone | undefined; icon?: AnyIcon | undefined; children: ReactNode }) {
  return (
    <span className={classes('lz-badge', tone !== 'neutral' && `lz-badge-${tone}`)}>
      {icon ? <Icon name={icon} /> : null}
      {children}
    </span>
  );
}

/** A quiet status. `live` lets the dot pulse, for people who have not asked for less motion. */
export function StatusDot({ tone = 'neutral', live = false, children }: { tone?: Tone | undefined; live?: boolean | undefined; children: ReactNode }) {
  return <span className={classes('lz-dot', tone !== 'neutral' && `lz-dot-${tone}`, live && 'lz-dot-live')}>{children}</span>;
}

export interface TagItem {
  value: string;
  text: string;
}
export interface TagsProps {
  /** What the tags are, for screen readers: "Categories". */
  label: string;
  items: readonly TagItem[];
  /** Adds a remove button to each tag. The focus goes on to the next one. */
  onRemove?: ((value: string) => void) | undefined;
  /** Lets each tag be turned on and off. */
  selected?: readonly string[] | undefined;
  onSelect?: ((value: string, selected: boolean) => void) | undefined;
}

export function Tags({ label, items, onRemove, selected = [], onSelect }: TagsProps) {
  const texts = useTexts();
  const list = useRef<HTMLUListElement>(null);
  /* The place of the removed tag. The one that moves there takes the focus, or the last one, or the list itself. */
  const removed = useRef<{ index: number; value: string } | null>(null);
  useEffect(() => {
    if (removed.current === null || items.some(item => item.value === removed.current?.value)) return;
    const buttons = [...(list.current?.querySelectorAll('button') ?? [])];
    (buttons[Math.min(removed.current.index, buttons.length - 1)] ?? list.current)?.focus();
    removed.current = null;
  });
  const remove = (index: number, value: string) => {
    removed.current = { index, value };
    onRemove?.(value);
  };
  return (
    <ul ref={list} aria-label={label} tabIndex={-1} className="lz-tag-list">
      {items.map(({ value, text }, index) => (
        <li key={value}>
          {onSelect ? (
            <button type="button" className="lz-tag" aria-pressed={selected.includes(value)} onClick={() => onSelect(value, !selected.includes(value))}>
              {selected.includes(value) ? <Icon name="check" /> : null}
              <bdi className="lz-clip">{text}</bdi>
            </button>
          ) : (
            <span className="lz-tag">
              <bdi className="lz-clip">{text}</bdi>
              {onRemove ? (
                <button
                  type="button"
                  aria-label={texts.removeItem.replace('#', text)}
                  onClick={() => remove(index, value)}
                  onKeyDown={event => {
                    if (event.key !== 'Delete' && event.key !== 'Backspace') return;
                    event.preventDefault();
                    remove(index, value);
                  }}
                >
                  <Icon name="x" />
                </button>
              ) : null}
            </span>
          )}
        </li>
      ))}
    </ul>
  );
}

const SPOKEN_AFTER_MS = 1000;

/** A wait of unknown length. It is read out only when it lasts longer than a second. */
export function Spinner({ label, large = false, delay = 0 }: {
  label?: string | undefined;
  large?: boolean | undefined;
  /** Milliseconds before it is seen, so that a fast answer does not make it flash. */
  delay?: number | undefined;
}) {
  const texts = useTexts();
  const text = label ?? texts.loading;
  const [isSpoken, setSpoken] = useState(false);
  useEffect(() => {
    const timer = setTimeout(() => setSpoken(true), SPOKEN_AFTER_MS);
    return () => clearTimeout(timer);
  }, []);
  return (
    <span className={classes('lz-wait', large && 'lz-wait-large')} style={delay ? { '--lz-wait': `${delay}ms` } : undefined}>
      <span className="lz-spin" />
      <span aria-hidden="true">{text}</span>
      <output className="lz-sr">{isSpoken ? text : ''}</output>
    </span>
  );
}

/** Gray shapes in the place of what is loading. Give the region around them `aria-busy`. */
export function Skeleton({ shape = 'list', count = 5 }: { shape?: 'list' | 'record' | 'card' | undefined; count?: number | undefined }) {
  return (
    <div className="lz-skeleton" aria-hidden="true">
      {Array.from({ length: count }, (_, i) =>
        shape === 'list' ? (
          <div key={i} className="lz-skeleton-row">
            <span className="lz-bone" />
            <span className="lz-bone" />
            <span className="lz-bone" />
          </div>
        ) : (
          <div key={i} className="lz-skeleton-pair">
            <span className="lz-bone lz-bone-short" />
            <span className={classes('lz-bone', shape === 'card' && 'lz-bone-block')} />
          </div>
        ),
      )}
    </div>
  );
}

/** The number on a button, such as the new notices on the bell. */
export const useCount = (count: number | undefined) => {
  const reader = useReader();
  const texts = useTexts();
  if (!count) return null;
  return {
    mark: (
      <span className="lz-count" aria-hidden="true">
        <bdi className="lz-ltr">{count > 99 ? `${formatNumber(99, reader)}+` : formatNumber(count, reader)}</bdi>
      </span>
    ),
    text: texts.newCount.replace('#', formatNumber(count, reader)),
  };
};
