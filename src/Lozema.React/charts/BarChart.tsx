/** @jsxImportSource react */
import { useState, type ReactNode } from 'react';
import { useReader } from '../index';
import type { ChartProps } from './Chart';
import { ChartLegend } from './ChartLegend';
import { ChartTable, useSaid } from './ChartTable';
import { MOST_SERIES, useFills } from './marks';
import { useWords } from './words';

export interface BarChartProps extends Omit<ChartProps, 'time' | 'height' | 'target'> {
  /** The series of one category in one bar, with their sum at its end. Only for amounts that are not below zero. */
  stacked?: boolean | undefined;
}

/** Compares values under each other. For long names, or for more categories than columns have room for. */
export function BarChart({ title, summary, axis, categories, series, format, stacked = false, onSelect }: BarChartProps) {
  if (series.length > MOST_SERIES) throw new RangeError(`A chart shows at most ${MOST_SERIES} series, not ${series.length}`);
  const isRtl = useReader().language === 'ar';
  const words = useWords();
  const { said, nameOf } = useSaid(format);
  const { patterns, fillOf } = useFills();
  const [hidden, setHidden] = useState<readonly string[]>([]);
  if (!series.some(one => one.values.some(value => value !== null))) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const shown = series.map((one, place) => ({ ...one, place })).filter(one => !hidden.includes(one.id));
  /* Nothing known is not zero. */
  const sumOf = (at: number) => (shown.some(({ values }) => typeof values[at] === 'number') ? shown.reduce((sum, { values }) => sum + Math.max(0, values[at] ?? 0), 0) : null);
  const all = stacked ? categories.map((_, at) => sumOf(at) ?? 0) : shown.flatMap(({ values }) => values.map(value => value ?? 0));
  const [low, high] = [Math.min(0, ...all), Math.max(0, ...all)];
  const share = (value: number) => ((value - low) / (high - low || 1)) * 100;
  /** A piece of a bar between two values. It starts at the side where reading starts. */
  const piece = (key: string, place: number, from: number, to: number) => {
    const [start, end] = [share(Math.min(from, to)), share(Math.max(from, to))];
    return <rect key={key} x={`${isRtl ? 100 - end : start}%`} width={`${end - start}%`} height="100%" rx="2" fill={fillOf(place)} />;
  };
  const line = (key: string, pieces: ReactNode, value: string, name?: string) => (
    <div key={key} className="lz-bars-line">
      <svg aria-hidden="true">
        {low < 0 ? <line x1={`${isRtl ? 100 - share(0) : share(0)}%`} x2={`${isRtl ? 100 - share(0) : share(0)}%`} y2="100%" className="lz-chart-zero" /> : null}
        {pieces}
      </svg>
      <span>{name ? <span className="lz-sr">{name}: </span> : null}<bdi className="lz-num">{value}</bdi></span>
    </div>
  );

  return (
    <figure className="lz-chart">
      <figcaption className="lz-sr">{title}. {summary}</figcaption>
      {series.length > 1 ? <ChartLegend kind="column" items={series.map(({ id, name }) => ({ id, name, hidden: hidden.includes(id) }))} onToggle={id => setHidden(hidden.includes(id) ? hidden.filter(one => one !== id) : [...hidden, id])} /> : null}
      {/* The fills are named from the bars, so their picture must be there but takes no room. */}
      <svg width="0" height="0" className="lz-bars-fills" aria-hidden="true">{patterns}</svg>
      <ul className="lz-bars">
        {categories.map((category, at) => {
          let from = 0;
          return (
            <li key={category}>
              {onSelect ? <button type="button" onClick={() => onSelect(at)}><bdi>{nameOf(category)}</bdi></button> : <bdi>{nameOf(category)}</bdi>}
              <div>
                {stacked
                  ? line('all', shown.map(({ id, place, values }) => {
                    const start = from;
                    from += Math.max(0, values[at] ?? 0);
                    return piece(id, place, start, from);
                  }), said(sumOf(at)))
                  : shown.map(({ id, place, name, values }) => line(id, typeof values[at] === 'number' ? piece(id, place, 0, values[at]) : null, said(values[at]), series.length > 1 ? name : undefined))}
              </div>
            </li>
          );
        })}
      </ul>
      <ChartTable title={title} axis={axis} categories={categories} series={series} format={format} />
    </figure>
  );
}
