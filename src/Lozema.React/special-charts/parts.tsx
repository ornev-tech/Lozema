/** @jsxImportSource react */
import type { ReactNode, RefObject } from 'react';
import { moveByArrow } from '../index';
import { useWords } from './words';

/** The numbers behind a picture, as a table that opens below it. */
export function DataTable({ title, heads, rows }: { title: string; heads: readonly string[]; rows: readonly { id: string; cells: readonly ReactNode[] }[] }) {
  const words = useWords();
  return (
    <details className="lz-chart-data">
      <summary>{words.table}</summary>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section tabIndex={0} aria-label={title}>
        <table>
          <thead><tr>{heads.map(head => <th key={head} scope="col">{head}</th>)}</tr></thead>
          <tbody>{rows.map(({ id, cells }) => <tr key={id}>{cells.map((cell, at) => (at ? <td key={heads[at]}><bdi className="lz-num">{cell}</bdi></td> : <th key={heads[at]} scope="row"><bdi>{cell}</bdi></th>))}</tr>)}</tbody>
        </table>
      </section>
    </details>
  );
}

export interface ReadingProps {
  slider: RefObject<HTMLInputElement | null>;
  title: string;
  count: number;
  active: number | null;
  /** What is said at a place. */
  textOf: (at: number) => string;
  onRead: (at: number | null) => void;
  onEnter?: (() => void) | undefined;
}
/** The real control of a picture: the arrow keys, Home and End go from part to part, and each one is read out. */
export function Reading({ slider, title, count, active, textOf, onRead, onEnter }: ReadingProps) {
  const words = useWords();
  return (
    <input
      ref={slider}
      type="range"
      min={0}
      max={count - 1}
      value={active ?? 0}
      aria-label={`${words.read}: ${title}`}
      aria-valuetext={active === null ? words.read : textOf(active)}
      onChange={event => onRead(event.target.valueAsNumber)}
      onFocus={() => onRead(active ?? 0)}
      onBlur={() => onRead(null)}
      onKeyDown={event => {
        moveByArrow(event);
        if (event.key === 'Escape') onRead(null);
        if (event.key === 'Enter') onEnter?.();
      }}
    />
  );
}
