/** @jsxImportSource react */
import { formatPercent } from '@lozema/core';
import { ChartTable, useSaid } from '../charts/ChartTable';
import { useWords } from '../charts/words';
import { useReader } from '../index';
import { sharesOf } from './shares';
import { lessOf } from './sums';
import { useOwnWords } from './words';

export interface BulletRow {
  id: string;
  name: string;
  value: number;
  target?: number | undefined;
  /** What it was before, such as last year. `comparison` names it. */
  compare?: number | undefined;
  /** For a row in another unit than the others. Use it with `scale="row"`. */
  format?: ((value: number) => string) | undefined;
  /** Which direction is good in this row. A falling cost is better. */
  better?: 'up' | 'down' | undefined;
}
export interface BulletRange {
  /** What a value in it means, such as "Weak". */
  name: string;
  /** Where it ends, for all rows or worked out for each one. */
  to: number | ((row: BulletRow) => number);
}
export interface BulletChartProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  rows: readonly BulletRow[];
  /** At most three, from the lowest up, as gray areas behind the bars. */
  ranges?: readonly BulletRange[] | undefined;
  /** What `compare` is, such as "Last year". */
  comparison?: string | undefined;
  /** The value with its unit. */
  format?: ((value: number) => string) | undefined;
  /** One scale for all rows, so that their bars can be compared, or one for each row. */
  scale?: 'shared' | 'row' | undefined;
  /** A press on the name of a row. */
  onSelect?: ((id: string) => void) | undefined;
}

const MOST_RANGES = 3;
/* The lowest range is the darkest, so the bar of a weak value stands on the strongest gray. */
const shades = [0.36, 0.22, 0.1];
const isValue = (value: number | undefined): value is number => value !== undefined;

/** Values against their targets, one below the other, with what they were before and what counts as good. */
export function BulletChart({ title, summary, rows, ranges = [], comparison, format, scale = 'shared', onSelect }: BulletChartProps) {
  if (ranges.length > MOST_RANGES) throw new RangeError(`A bullet chart shows at most ${MOST_RANGES} ranges, not ${ranges.length}`);
  if (!comparison && rows.some(row => isValue(row.compare))) throw new RangeError('A row has `compare`. Say what it is with `comparison`, such as "Last year".');
  const reader = useReader();
  const words = useWords();
  const own = useOwnWords();
  const { said } = useSaid(format);
  if (!rows.length) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const endOf = (range: BulletRange, row: BulletRow) => (typeof range.to === 'number' ? range.to : range.to(row));
  const valuesOf = (row: BulletRow) => [row.value, row.target, row.compare, ...ranges.map(range => endOf(range, row))].filter(value => isValue(value) && Number.isFinite(value)) as number[];
  const all = rows.flatMap(valuesOf);
  /** The first range that the value does not go past. Beyond the last one it stays the last. */
  const rangeOf = (row: BulletRow) => ranges.find(range => row.value <= endOf(range, row)) ?? ranges.at(-1);
  const differenceOf = ({ value, target, format: rowFormat }: BulletRow) => {
    if (!isValue(target)) return null;
    const difference = lessOf(value, target);
    if (!difference) return own.on;
    const size = `${said(Math.abs(difference), rowFormat ?? format)}${target ? ` (${formatPercent(Math.abs(difference / target), reader)})` : ''}`;
    return own[difference > 0 ? 'above' : 'below'].replace('#', () => size);
  };
  const toneOf = ({ value, target, better = 'up' }: BulletRow) => (!isValue(target) || value === target ? '' : (value > target) === (better === 'up') ? 'lz-kpi-better' : 'lz-kpi-worse');
  const cell = (id: string, name: string, textOf: (row: BulletRow) => string) => ({ id, name, values: rows.map((_, place) => place), format: (place: number) => textOf(rows[place]!) });
  const written = (row: BulletRow, value: number | undefined) => said(value, row.format ?? format);
  const hasTarget = rows.some(row => isValue(row.target));
  return (
    <figure className="lz-chart lz-chart-rows">
      <figcaption className="lz-sr">{title}. {summary}</figcaption>
      <ul className="lz-legend lz-chart-keys" aria-label={own.kinds}>
        <li><svg width="16" height="16" aria-hidden="true"><rect y="5" width="16" height="6" className="lz-bullet-value" /></svg>{own.value}</li>
        {hasTarget ? <li><svg width="16" height="16" aria-hidden="true"><path d="M8 0V16" className="lz-bullet-target" /></svg>{own.target}</li> : null}
        {comparison ? <li><svg width="16" height="16" aria-hidden="true"><circle cx="8" cy="8" r="4" className="lz-bullet-before" /></svg>{comparison}</li> : null}
        {ranges.map(({ name }, place) => <li key={name}><svg width="16" height="16" aria-hidden="true"><rect width="16" height="16" className="lz-bullet-range" fillOpacity={shades[place]} /></svg>{name}</li>)}
      </ul>
      <ul className="lz-bars lz-bullets">
        {rows.map(row => {
          const { at, between } = sharesOf(scale === 'row' ? valuesOf(row) : all, reader.language === 'ar');
          const difference = differenceOf(row);
          const range = rangeOf(row);
          return (
            <li key={row.id}>
              {onSelect ? <button type="button" onClick={() => onSelect(row.id)}><bdi>{row.name}</bdi></button> : <bdi>{row.name}</bdi>}
              <svg aria-hidden="true">
                {ranges.map((one, place) => <rect key={one.name} {...between(place ? endOf(ranges[place - 1]!, row) : Number.NEGATIVE_INFINITY, endOf(one, row))} height="24" className="lz-bullet-range" fillOpacity={shades[place]} />)}
                <line x1={at(0)} x2={at(0)} y2="24" className="lz-chart-zero" />
                <rect {...between(0, row.value)} y="8" height="8" className="lz-bullet-value" />
                {isValue(row.compare) ? <circle cx={at(row.compare)} cy="12" r="4" className="lz-bullet-before" /> : null}
                {isValue(row.target) ? <line x1={at(row.target)} x2={at(row.target)} y1="2" y2="22" className="lz-bullet-target" /> : null}
              </svg>
              <div>
                <strong><bdi className="lz-num">{written(row, row.value)}</bdi></strong>
                {isValue(row.target) ? <span className="lz-sr">, {own.target} {written(row, row.target)}</span> : null}
                {isValue(row.compare) ? <span className="lz-sr">, {comparison} {written(row, row.compare)}</span> : null}
                {range ? <span className="lz-sr">, {own.range}: {range.name}</span> : null}
                {difference ? <span className={toneOf(row)}><span className="lz-sr">, </span><bdi>{difference}</bdi></span> : null}
              </div>
            </li>
          );
        })}
      </ul>
      <ChartTable title={title} axis={own.step} categories={rows.map(row => row.name)} series={[
        cell('value', own.value, row => written(row, row.value)),
        ...(hasTarget ? [cell('target', own.target, row => written(row, row.target)), cell('difference', own.difference, row => differenceOf(row) ?? words.missing)] : []),
        ...(comparison ? [cell('compare', comparison, row => written(row, row.compare))] : []),
        ...(ranges.length ? [cell('range', own.range, row => rangeOf(row)!.name)] : []),
      ]} />
    </figure>
  );
}
