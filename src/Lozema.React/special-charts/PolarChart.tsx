/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Fragment, useRef, useState, type PointerEvent } from 'react';
import { ringPath } from '../advanced-data/shares';
import type { ChartProps } from '../charts/Chart';
import { ChartLegend } from '../charts/ChartLegend';
import { ChartTable, useSaid } from '../charts/ChartTable';
import { scaleFor } from '../charts/geometry';
import { colorOf, dashes, MOST_SERIES, useFills } from '../charts/marks';
import { useWidth } from '../charts/useWidth';
import { useReader } from '../index';
import { Reading } from './parts';
import { categoryAt, pointAt, roundPath } from './polar';
import { useWords } from './words';

export interface PolarChartProps extends Pick<ChartProps, 'title' | 'summary' | 'axis' | 'categories' | 'series' | 'format'> {
  /** `lines` joins the values of each series, to compare shapes. `bars` gives each category a piece of the circle, for things that come around again, such as hours or months. */
  type?: 'lines' | 'bars' | undefined;
  height?: number | undefined;
}
/** Room for the names around the circle. */
const AROUND = 28;
const LETTER_WIDTH = 7;

/** Values around a circle, from zero in the middle. Only from zero up. */
export function PolarChart({ title, summary, axis, categories, series, format, type = 'lines', height: most = 320 }: PolarChartProps) {
  if (series.length > MOST_SERIES) throw new RangeError(`A chart shows at most ${MOST_SERIES} series, not ${series.length}`);
  const below = series.find(one => one.values.some(value => value !== null && value < 0));
  if (below) throw new RangeError(`"${below.name}" has a value below zero, which has no place on a circle. Use \`LineChart\`.`);
  const reader = useReader();
  const words = useWords();
  const { box, width } = useWidth();
  const { said, nameOf } = useSaid(format);
  const { patterns, fillOf } = useFills();
  const slider = useRef<HTMLInputElement>(null);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const isRtl = reader.language === 'ar';
  const count = categories.length;
  if (!count || !series.some(one => one.values.some(value => value !== null))) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const shown = series.map((one, place) => ({ ...one, place })).filter(one => !hidden.includes(one.id));
  /* The names at the sides take room from the circle, and never more than a third of the width. */
  const longest = Math.min(width / 3, Math.max(...categories.map(name => nameOf(name).length)) * LETTER_WIDTH);
  const radius = Math.max(40, Math.min(most / 2 - AROUND, width / 2 - longest - 8));
  /* In a narrow place the circle is smaller, and leaves no empty room above and below. */
  const height = 2 * (radius + AROUND);
  const ticks = scaleFor(shown.flatMap(one => one.values.filter(value => value !== null)), 3);
  const high = ticks.at(-1) || 1;
  const far = (value: number) => (value / high) * radius;
  const [middleX, middleY] = [width / 2, height / 2];
  const wide = 0.86 / count / Math.max(1, shown.length);
  const letters = Math.floor(longest / LETTER_WIDTH);

  const show = (event: PointerEvent<HTMLDivElement>) => {
    const { left, top } = event.currentTarget.getBoundingClientRect();
    const [x, y] = [event.clientX - left - middleX, event.clientY - top - middleY];
    setActive(Math.hypot(x, y) > radius + AROUND ? null : categoryAt(x, y, count));
  };
  const textOf = (at: number) => `${nameOf(categories[at]!)}: ${shown.map(({ name, values }) => `${name} ${said(values[at])}`).join(isRtl ? '، ' : ', ')}`;
  const spot = active === null ? null : pointAt(active / count, radius);
  /* In the upper corner that is away from the category. */
  const tipStart = spot && spot[0] > 0 !== isRtl ? 0 : Math.max(0, width - 180);
  return (
    <figure className="lz-chart">
      {series.length > 1 ? <ChartLegend kind={type === 'bars' ? 'column' : 'line'} items={series.map(({ id, name }) => ({ id, name, hidden: hidden.includes(id) }))} onToggle={id => setHidden(hidden.includes(id) ? hidden.filter(one => one !== id) : [...hidden, id])} /> : null}
      <div ref={box} className="lz-chart-plot" onPointerMove={show} onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }} onPointerDown={event => {
        event.preventDefault();
        slider.current?.focus({ preventScroll: true });
        show(event);
      }}>
        <svg width={width} height={height} viewBox={`${-middleX} ${-middleY} ${width} ${height}`} role="img" aria-label={`${title}. ${summary}`}>
          {type === 'bars' ? patterns : null}
          {active !== null && type === 'bars' ? <path d={ringPath((active - 0.5) / count, (active + 0.5) / count, 0, radius, 0)} className="lz-chart-band" /> : null}
          {ticks.map(tick => (tick ? <circle key={tick} r={far(tick)} className={tick === high ? 'lz-chart-zero lz-polar-ring' : 'lz-chart-grid lz-polar-ring'} /> : null))}
          {categories.map((name, at) => {
            const [x, y] = pointAt(type === 'bars' ? (at + 0.5) / count : at / count, radius);
            return <path key={name} d={`M0 0L${x} ${y}`} className={type === 'lines' && active === at ? 'lz-chart-here' : 'lz-chart-grid'} />;
          })}
          {type === 'bars'
            ? shown.map(({ id, place, values }, index) => <g key={id}>{values.map((value, at) => {
              const from = at / count - 0.43 / count + index * wide;
              return value ? <path key={categories[at]} d={ringPath(from, from + wide, 0, Math.max(2, far(value)), 0)} fill={fillOf(place)} className="lz-polar-piece" /> : null;
            })}</g>)
            : shown.map(({ id, place, values }) => {
              const path = roundPath(categories.map((_, at) => (typeof values[at] === 'number' ? far(values[at]) : null)));
              const value = active === null ? null : values[active];
              const [x, y] = typeof value === 'number' ? pointAt(active! / count, far(value)) : [0, 0];
              return (
                <Fragment key={id}>
                  {path.endsWith('Z') ? <path d={path} fill={colorOf(place)} className="lz-chart-area" /> : null}
                  <path d={path} className="lz-chart-line" stroke={colorOf(place)} strokeDasharray={dashes[place]} />
                  {typeof value === 'number' ? <circle cx={x} cy={y} r="5" fill={colorOf(place)} className="lz-chart-dot" /> : null}
                </Fragment>
              );
            })}
          {ticks.map(tick => (tick ? <text key={tick} x={isRtl ? -4 : 4} y={-far(tick)} dy="1em" direction={isRtl ? 'rtl' : 'ltr'} textAnchor="start" className="lz-polar-tick">{formatNumber(tick, reader, { notation: 'compact', maximumFractionDigits: 2 })}</text> : null))}
          {categories.map((name, at) => {
            const [x, y] = pointAt(at / count, radius + 12);
            const text = nameOf(name);
            /* On the right half a name goes away from the circle to the right, and on the left half to the left, in both directions of reading. */
            const anchor = Math.abs(x) < radius / 8 ? 'middle' : x > 0 === isRtl ? 'end' : 'start';
            return <text key={name} x={x} y={y} dy={`${0.35 + (0.45 * y) / (radius + 12)}em`} direction={isRtl ? 'rtl' : 'ltr'} textAnchor={anchor} className={active === at ? 'lz-flow-name' : undefined}>{text.length > letters && anchor !== 'middle' ? `${text.slice(0, Math.max(2, letters - 1))}…` : text}</text>;
          })}
        </svg>
        <Reading slider={slider} title={title} count={count} active={active} textOf={textOf} onRead={setActive} />
        {active === null || !spot ? null : (
          <div className="lz-chart-tip lz-chart-tip-at" style={{ '--lz-min': `${tipStart}px`, '--lz-row': '0px' }} aria-hidden="true">
            <bdi>{nameOf(categories[active]!)}</bdi>
            {shown.map(({ id, place, name, values }) => (
              <div key={id}>
                <svg width="16" height="8"><path d="M1 4H15" className="lz-chart-line" stroke={colorOf(place)} strokeDasharray={type === 'lines' ? dashes[place] : undefined} /></svg>
                <strong><bdi className="lz-num">{said(values[active])}</bdi></strong>
                {series.length > 1 ? <bdi className="lz-muted">{name}</bdi> : null}
              </div>
            ))}
          </div>
        )}
      </div>
      <ChartTable title={title} axis={axis} categories={categories} series={series} format={format} />
    </figure>
  );
}
