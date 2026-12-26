/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useEffectEvent, useId } from 'react';
import { IconButton, Select, useReader } from '../index';
import { fill, useWords } from './words';

export interface PageOf {
  /** The first page is 1. */
  page: number;
  pageSize: number;
}
export interface PagerProps extends PageOf {
  /** All rows on all pages. */
  total: number;
  /** Offers other numbers of rows. */
  sizes?: readonly number[] | undefined;
  onChange: (next: PageOf) => void;
  /** The rows of the new page are on their way. */
  busy?: boolean | undefined;
}

/** The pages of a list. When the last row of the last page is gone, it asks for the page before. */
export function Pager({ page, pageSize, total, sizes, onChange, busy = false }: PagerProps) {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const last = Math.max(1, Math.ceil(total / pageSize));
  const back = useEffectEvent(() => onChange({ page: last, pageSize }));
  useEffect(() => { if (!busy && page > last) back(); }, [busy, page, last]);
  const number = (value: number) => formatNumber(value, reader);
  const first = (page - 1) * pageSize;
  const go = (icon: 'first' | 'back' | 'next' | 'last', label: string, to: number) => {
    const isOff = to < 1 || to > last || to === page;
    return <IconButton icon={icon} label={label} aria-disabled={isOff || undefined} onClick={() => { if (!isOff) onChange({ page: to, pageSize }); }} />;
  };
  return (
    <nav className="lz-pager" aria-label={words.pages}>
      <output><bdi className="lz-num">{total ? fill(words.range, number(first + 1), number(Math.min(first + pageSize, total)), number(total)) : words.none}</bdi></output>
      {sizes ? <><label htmlFor={id}>{words.size}</label><Select id={id} required value={String(pageSize)} items={[...new Set([...sizes, pageSize])].toSorted((a, b) => a - b).map(size => ({ value: String(size), text: number(size) }))}
        /* The first row of this page stays in sight. */
        onChange={size => onChange({ page: Math.floor(first / Number(size)) + 1, pageSize: Number(size) })} /></> : null}
      <span className="lz-pager-buttons">
        {go('first', words.first, 1)}
        {go('back', words.before, page - 1)}
        {go('next', words.after, page + 1)}
        {go('last', words.last, last)}
      </span>
    </nav>
  );
}
