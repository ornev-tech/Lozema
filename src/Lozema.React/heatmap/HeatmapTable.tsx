/** @jsxImportSource react */
import { formatNumber, type Language } from '@lozema/core';
import { useId } from 'react';
import { EmptyState, Skeleton, useReader } from '../index';
import { classes } from '../shared/styles';
import { LEVELS, levelOf, scaleOf, startOf } from './scale';

const words = {
  ar: { less: 'أقل', more: 'أكثر', none: 'لا بيانات', row: 'الصف', scale: 'التدرج: من # إلى $' },
  en: { less: 'Less', more: 'More', none: 'No data', row: 'Row', scale: 'Scale: from # to $' },
} satisfies Record<Language, Record<string, string>>;

export interface HeatmapLine {
  id: string;
  text: string;
}
export interface HeatmapProps {
  /** What the numbers count, such as "Orders by day and hour". */
  title: string;
  rows: readonly HeatmapLine[];
  columns: readonly HeatmapLine[];
  /** One list for each row, with a number for each column. `null` where nothing was measured, which is not the same as 0. */
  values: readonly (readonly (number | null)[])[];
  /** Writes a number, such as with a unit. */
  format?: ((value: number) => string) | undefined;
  /** `false` shows only the tones. The numbers are still read out and show when the pointer rests on a cell. */
  numbers?: boolean | undefined;
  /** Where the lightest tone starts. Set both ends to compare several of them. */
  min?: number | undefined;
  max?: number | undefined;
  loading?: boolean | undefined;
  /** Said when there are no rows, and what to do. */
  empty?: string | undefined;
}

/** Numbers in rows and columns, darker where there are more. It is a table, so nobody needs the tones to read it. */
export function Heatmap({ title, rows, columns, values, format, numbers = true, min, max, loading = false, empty }: HeatmapProps) {
  const reader = useReader();
  const id = useId();
  const own = words[reader.language];
  const write = format ?? ((value: number) => formatNumber(value, reader));
  if (loading) return <Skeleton shape="list" />;
  if (!rows.length || !columns.length || values.every(row => row.every(value => value === null))) return <EmptyState kind="noData" title={empty ?? own.none} />;
  const scale = scaleOf(values.flat(), min, max);
  return (
    <figure className="lz-heat" aria-labelledby={id}>
      <figcaption id={id}>{title}</figcaption>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a box that scrolls must be reachable with the keyboard */}
      <section className="lz-heat-box" tabIndex={0} aria-labelledby={id}>
        <table>
          <thead>
            <tr>
              <th scope="col"><span className="lz-sr">{own.row}</span></th>
              {columns.map(column => <th key={column.id} scope="col">{column.text}</th>)}
            </tr>
          </thead>
          <tbody>
            {rows.map((row, y) => (
              <tr key={row.id}>
                <th scope="row">{row.text}</th>
                {columns.map((column, x) => {
                  const value = values[y]?.[x] ?? null;
                  if (value === null) return <td key={column.id} className="lz-heat-none"><span aria-hidden="true">–</span><span className="lz-sr">{own.none}</span></td>;
                  const text = write(value);
                  return <td key={column.id} className={`lz-heat-${levelOf(value, scale)}`} title={numbers ? undefined : `${row.text}, ${column.text}: ${text}`}><bdi className={classes('lz-num', !numbers && 'lz-sr')}>{text}</bdi></td>;
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <div className="lz-heat-scale">
        <span className="lz-sr">{own.scale.replace('#', write(scale.low)).replace('$', write(scale.high))}</span>
        <span aria-hidden="true">{own.less} <bdi className="lz-num">{write(scale.low)}</bdi></span>
        {Array.from({ length: LEVELS }, (_, at) => <span key={at} className={`lz-heat-${at + 1}`} aria-hidden="true" title={write(startOf(at + 1, scale))} />)}
        <span aria-hidden="true"><bdi className="lz-num">{write(scale.high)}</bdi> {own.more}</span>
      </div>
    </figure>
  );
}
