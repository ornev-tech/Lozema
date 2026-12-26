/** @jsxImportSource react */
import { formatDate, formatNumber } from '@lozema/core';
import { useReader } from '../index';
import type { ChartProps, ChartSeries } from './Chart';
import { useWords } from './words';

export const isDay = (text: string) => /^\d{4}-\d\d-\d\d$/.test(text);

/** A value and a category as they are written for the reader. */
export const useSaid = (format: ChartProps['format']) => {
  const reader = useReader();
  const words = useWords();
  return {
    said: (value: number | null | undefined, own = format) => (value === null || value === undefined ? words.missing : own ? own(value) : formatNumber(value, reader)),
    nameOf: (category: string) => (isDay(category) ? formatDate(category, reader) : category),
  };
};

/** The numbers behind a picture. */
export function ChartTable({ title, axis, categories, series, format, target, notes = [] }: Pick<ChartProps, 'title' | 'axis' | 'categories' | 'format' | 'target' | 'notes'> & { series: readonly (ChartSeries & Pick<ChartProps, 'format'>)[] }) {
  const { said, nameOf } = useSaid(format);
  const words = useWords();
  return (
    <details className="lz-chart-data">
      <summary>{words.table}</summary>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section tabIndex={0} aria-label={title}>
        <table>
          <thead><tr><th scope="col">{axis}</th>{series.map(({ id, name }) => <th key={id} scope="col"><bdi>{name}</bdi></th>)}{notes.length ? <th scope="col">{words.note}</th> : null}</tr></thead>
          <tbody>{categories.map((category, at) => <tr key={category}><th scope="row"><bdi className={isDay(category) ? 'lz-num lz-ltr' : undefined}>{nameOf(category)}</bdi></th>{series.map(({ id, values, format: own }) => <td key={id}><bdi className="lz-num">{said(values[at], own)}</bdi></td>)}{notes.length ? <td><bdi>{notes.filter(note => note.at === at).map(note => note.text).join(' ')}</bdi></td> : null}</tr>)}</tbody>
          {target ? <tfoot><tr><th scope="row"><bdi>{target.text}</bdi></th><td colSpan={series.length + (notes.length ? 1 : 0)}><bdi className="lz-num">{said(target.value)}</bdi></td></tr></tfoot> : null}
        </table>
      </section>
    </details>
  );
}
