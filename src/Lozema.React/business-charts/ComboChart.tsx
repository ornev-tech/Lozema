/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Fragment, useRef, useState, type PointerEvent } from 'react';
import type { ChartNote, ChartSeries } from '../charts/Chart';
import { ChartLegend } from '../charts/ChartLegend';
import { ChartTable, isDay, useSaid } from '../charts/ChartTable';
import { columnPath, linePath } from '../charts/geometry';
import { colorOf, dashes, MOST_SERIES, useFills } from '../charts/marks';
import { useWidth } from '../charts/useWidth';
import { useWords } from '../charts/words';
import { moveByArrow, useDateSettings, useReader } from '../index';
import { aligned, ticksOf } from './axes';
import { useOwnWords } from './words';

export interface ComboSeries extends ChartSeries {
  /** A line for what is measured in another way than the columns, such as a share or an average. */
  as?: 'column' | 'line' | undefined;
  axis?: 'first' | 'second' | undefined;
  /** What was planned, one for each category. A short line stands at its height. */
  goals?: readonly (number | null)[] | undefined;
}
export interface ComboAxis {
  /** What is measured, with its unit: "Sales in SAR". */
  title: string;
  /** The full value with its unit, in the reading and in the table. */
  format: (value: number) => string;
  /** The short number beside a line of the axis. Without it such as 1.5K. */
  tick?: ((value: number) => string) | undefined;
  /** Starts near the lowest value and not at zero, which makes small differences look large. Only for an axis without columns. */
  cut?: boolean | undefined;
}
export interface ComboChartProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  /** What the categories are, such as Month. The head of the first column of the table. */
  categoryName: string;
  /** Names, or days as `2026-12-22`. */
  categories: readonly string[];
  /** At most five, columns and lines together. */
  series: readonly ComboSeries[];
  /** The axis where reading starts. */
  first: ComboAxis;
  /** The axis at the other side, for series with `axis: 'second'`. */
  second?: ComboAxis | undefined;
  /** Puts the columns on each other. A goal then counts for the whole column. All columns use one axis. */
  stacked?: boolean | undefined;
  /** The categories are moments in their order. */
  time?: boolean | undefined;
  /** What explains a value, such as a campaign in this month. `at` is the place of its category, from 0. */
  notes?: readonly ChartNote[] | undefined;
  /** A press on a category, or Enter while it is read. */
  onSelect?: ((place: number) => void) | undefined;
  height?: number | undefined;
}

const TOP = 10;
const BOTTOM = 30;
const EDGE = 8;
/* About the width of one letter beside or under an axis. */
const LETTER_WIDTH = 8;
const WIDEST_COLUMN = 28;
const isValue = (value: number | null | undefined): value is number => typeof value === 'number';

const refuse = (series: readonly ComboSeries[], first: ComboAxis, second: ComboAxis | undefined, stacked: boolean) => {
  if (series.length > MOST_SERIES) throw new RangeError(`A chart shows at most ${MOST_SERIES} series, not ${series.length}`);
  const onSecond = series.find(one => one.axis === 'second');
  if (onSecond && !second) throw new RangeError(`"${onSecond.name}" uses the second axis. Give the chart \`second\` with a title.`);
  const columns = series.filter(one => one.as !== 'line');
  const cut = columns.find(one => (one.axis === 'second' ? second : first)?.cut);
  if (cut) throw new RangeError(`"${cut.name}" stands as columns, and their height has to start at zero. Leave out \`cut\`, or show it as a line.`);
  if (stacked && new Set(columns.map(one => one.axis ?? 'first')).size > 1) throw new RangeError('Columns on each other need the same axis.');
};

/** Columns and lines over the same categories, with a second axis when the lines are measured in another unit. */
export function ComboChart({ title, summary, categoryName, categories, series, first, second, stacked = false, time = false, notes = [], onSelect, height = 260 }: ComboChartProps) {
  refuse(series, first, second, stacked);
  const reader = useReader();
  const { chartsLtr = false } = useDateSettings();
  const words = useWords();
  const own = useOwnWords();
  const { box, width } = useWidth();
  const { patterns, fillOf } = useFills();
  const { nameOf } = useSaid(undefined);
  const slider = useRef<HTMLInputElement>(null);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const [active, setActive] = useState<number | null>(null);
  const count = categories.length;
  if (!count || !series.some(one => one.values.some(isValue))) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const pageIsRtl = reader.language === 'ar';
  const rtl = pageIsRtl && !(time && chartsLtr);
  const comma = pageIsRtl ? '، ' : ', ';
  const hasSecond = second !== undefined && series.some(one => one.axis === 'second');
  const axisOf = (one: ComboSeries) => (one.axis === 'second' ? second! : first);
  const said = (one: ComboSeries, value: number | null | undefined) => (isValue(value) ? axisOf(one).format(value) : words.missing);
  const all = series.map((one, place) => ({ ...one, place }));
  const shown = all.filter(one => !hidden.includes(one.id));
  const columns = shown.filter(one => one.as !== 'line');
  const lines = shown.filter(one => one.as === 'line');

  /* An axis keeps its numbers when its last series is hidden. */
  const valuesOn = (axis: 'first' | 'second') => {
    const on = (list: typeof all) => list.filter(one => (one.axis ?? 'first') === axis);
    const used = on(shown).length ? on(shown) : on(all);
    const single = used.filter(one => !stacked || one.as === 'line');
    const sums = stacked ? categories.flatMap((_, at) => [1, -1].map(sign => used.reduce((sum, one) => sum + (one.as !== 'line' && Math.sign(one.values[at] ?? 0) === sign ? one.values[at]! : 0), 0))) : [];
    return [...single.flatMap(one => one.values), ...used.flatMap(one => one.goals ?? []), ...sums].filter(isValue);
  };
  const alone = ticksOf(valuesOn('first'), first.cut);
  const [firstTicks, secondTicks] = hasSecond ? aligned(alone, ticksOf(valuesOn('second'), second.cut)) : [alone, []];
  const textsOf = (axis: ComboAxis, ticks: readonly number[]) => ticks.map(axis.tick ?? (tick => formatNumber(tick, reader, { notation: 'compact', maximumFractionDigits: 2 })));
  const sides = [{ axis: first, ticks: firstTicks }, ...(hasSecond ? [{ axis: second, ticks: secondTicks }] : [])].map(({ axis, ticks }) => {
    const texts = textsOf(axis, ticks);
    return { axis, ticks, texts, gutter: Math.max(...texts.map(text => text.length)) * LETTER_WIDTH + EDGE };
  });
  const gutter = sides[0]!.gutter;
  const farGutter = sides[1]?.gutter ?? EDGE;
  const inner = width - gutter - farGutter;
  const band = inner / count;
  /* Counted from the side where reading starts, then turned over for the drawing. */
  const turned = (along: number) => (rtl ? width - along : along);
  const x = (at: number) => turned(gutter + band * (at + 0.5));
  const yOn = (one: ComboSeries) => {
    const ticks = one.axis === 'second' ? secondTicks : firstTicks;
    const [low, high] = [ticks[0]!, ticks.at(-1)!];
    return (value: number) => TOP + ((high - value) / (high - low)) * (height - TOP - BOTTOM);
  };
  const lineAt = (at: number) => TOP + ((firstTicks.length - 1 - at) / (firstTicks.length - 1)) * (height - TOP - BOTTOM);
  const nameWidth = Math.max(...categories.map(category => (isDay(category) ? 5 : category.length))) * LETTER_WIDTH + EDGE;
  const every = Math.ceil(count / Math.max(1, Math.floor(inner / nameWidth)));

  const wide = Math.min(WIDEST_COLUMN, (band * 0.7) / (stacked ? 1 : Math.max(1, columns.length)));
  const middleOf = (at: number, index: number) => x(at) + (stacked ? 0 : (index - (columns.length - 1) / 2) * wide * (rtl ? -1 : 1));
  const columnsAt = (at: number) => {
    const heights = { above: 0, below: 0 };
    return columns.map((one, index) => {
      const value = one.values[at];
      if (!value) return null;
      const y = yOn(one);
      const side = value > 0 ? 'above' : 'below';
      const start = stacked ? heights[side] : 0;
      heights[side] += value;
      const [from, to] = [y(start), y(start + value)];
      const isEnd = !stacked || !columns.slice(index + 1).some(other => Math.sign(other.values[at] ?? 0) === Math.sign(value));
      /* Two pixels of the page between neighbors, and never less than a visible line for a small value. */
      const tip = Math.abs(from - to) < 2 ? from - Math.sign(value) * 2 : to + (isEnd ? 0 : Math.sign(value) * 2);
      return <path key={one.id} d={columnPath(middleOf(at, index) - wide / 2 + 1, Math.max(1, wide - 2), from, tip, isEnd)} fill={fillOf(one.place)} />;
    });
  };
  const goalMarks = [...columns.map((one, index) => ({ one, half: wide / 2 + 3, middle: (at: number) => middleOf(at, index) })), ...lines.map(one => ({ one, half: 10, middle: x }))]
    .flatMap(({ one, half, middle }) => (one.goals ?? []).map((goal, at) => (isValue(goal) && at < count ? `M${middle(at) - half} ${yOn(one)(goal)}h${2 * half}` : ''))).join('');

  const show = (event: PointerEvent<HTMLDivElement>) => {
    const from = turned(event.clientX - event.currentTarget.getBoundingClientRect().left);
    const near = Math.max(0, Math.min(count - 1, Math.floor((from - gutter) / band)));
    setActive(near);
    return near;
  };
  const noteAt = (at: number) => notes.filter(note => note.at === at).map(note => note.text).join(' ');
  const goalName = (name: string) => own.goal.replace('#', name);
  const readAt = (at: number) => `${nameOf(categories[at]!)}: ${shown.map(one => `${one.name} ${said(one, one.values[at])}${isValue(one.goals?.[at]) ? ` (${goalName(one.name)} ${said(one, one.goals[at])})` : ''}`).join(comma)}${noteAt(at) ? `. ${noteAt(at)}` : ''}`;
  /* Says the axis in words, so color is not the only way to know. */
  const sideOf = (one: ComboSeries) => ((one.axis === 'second') === rtl ? own.left : own.right);
  const tipStart = active === null ? 0 : pageIsRtl ? width - x(active) : x(active);
  const tipSide = tipStart > width / 2 ? { insetInlineEnd: width - tipStart + EDGE } : { insetInlineStart: tipStart + EDGE };
  const start = time ? count - 1 : 0;
  return (
    <figure className="lz-chart">
      <ChartLegend kind="column" items={series.map(one => ({ id: one.id, name: hasSecond ? `${one.name} (${sideOf(one)})` : one.name, kind: one.as, hidden: hidden.includes(one.id) }))} onToggle={id => setHidden(hidden.includes(id) ? hidden.filter(one => one !== id) : [...hidden, id])} />
      <div className="lz-combo-axes" dir={rtl ? 'rtl' : 'ltr'} aria-hidden="true">{sides.map(({ axis }) => <bdi key={axis.title}>{axis.title}</bdi>)}</div>
      <div
        ref={box}
        className={onSelect ? 'lz-chart-plot lz-chart-opens' : 'lz-chart-plot'}
        onPointerMove={show}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}
        onPointerDown={event => {
          show(event);
          /* Keeps the reading open under a finger until something else is touched. */
          event.preventDefault();
          slider.current?.focus({ preventScroll: true });
        }}
        onPointerUp={event => { if (event.pointerType === 'mouse') onSelect?.(show(event)); }}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${summary} ${sides.map(({ axis }, at) => `${(at === 1) === rtl ? own.left : own.right}: ${axis.title}.`).join(' ')}${time ? ` ${rtl ? words.leftward : words.rightward}.` : ''}`}>
          {patterns}
          {active === null ? null : <rect x={x(active) - band / 2} y={TOP} width={band} height={height - TOP - BOTTOM} className="lz-chart-band" />}
          {firstTicks.map((tick, at) => (
            <path key={tick} d={`M${turned(gutter)} ${lineAt(at)}H${turned(width - farGutter)}`} className={tick === 0 || secondTicks[at] === 0 ? 'lz-chart-zero' : 'lz-chart-grid'} />
          ))}
          {sides.map(({ axis, ticks, texts }, side) => (
            <g key={axis.title}>
              {ticks.map((tick, at) => <text key={tick} x={turned(side ? width - farGutter + EDGE : gutter - EDGE)} y={lineAt(at)} dy="0.35em" direction={pageIsRtl ? 'rtl' : 'ltr'} textAnchor={(rtl === pageIsRtl) === (side === 0) ? 'end' : 'start'}>{texts[at]}</text>)}
            </g>
          ))}
          {categories.map((category, at) => (at % every ? null : <text key={category} x={x(at)} y={height - EDGE} textAnchor="middle">{isDay(category) ? nameOf(category).slice(0, 5) : category}</text>))}
          {categories.map((category, at) => <g key={category}>{columnsAt(at)}</g>)}
          {lines.map(one => {
            const y = yOn(one);
            const path = linePath(categories.map((_, at) => (isValue(one.values[at]) ? [x(at), y(one.values[at])] : null)));
            const value = active === null ? null : one.values[active];
            return (
              <Fragment key={one.id}>
                {/* The color of the page around the line keeps it clear of the columns. */}
                <path d={path} className="lz-chart-line lz-combo-halo" />
                <path d={path} className="lz-chart-line" stroke={colorOf(one.place)} strokeDasharray={dashes[one.place]} />
                {active !== null && isValue(value) ? <circle cx={x(active)} cy={y(value)} r="5" fill={colorOf(one.place)} className="lz-chart-dot" /> : null}
              </Fragment>
            );
          })}
          {goalMarks ? <><path d={goalMarks} className="lz-combo-goal lz-combo-halo" /><path d={goalMarks} className="lz-combo-goal" /></> : null}
          {categories.map((category, at) => (noteAt(at) ? <path key={category} d={`M${x(at)} ${height - BOTTOM}V${TOP}M${x(at) - 5} ${TOP - 9}h10v7l-5 5l-5 -5z`} className="lz-chart-note" /> : null))}
        </svg>
        {/* The real control: arrow keys, Home and End, and the words for a screen reader. */}
        <input
          ref={slider}
          type="range"
          dir={rtl ? 'rtl' : 'ltr'}
          min={0}
          max={count - 1}
          value={active ?? start}
          aria-label={`${words.read}: ${title}`}
          aria-valuetext={active === null ? words.read : readAt(active)}
          onChange={event => setActive(event.target.valueAsNumber)}
          onFocus={() => setActive(now => now ?? start)}
          onBlur={() => setActive(null)}
          onKeyDown={event => {
            moveByArrow(event);
            if (event.key === 'Escape') setActive(null);
            if (event.key === 'Enter' && active !== null) onSelect?.(active);
          }}
        />
        {active === null ? null : (
          <div className="lz-chart-tip" style={tipSide} aria-hidden="true">
            <bdi>{nameOf(categories[active]!)}</bdi>
            {noteAt(active) ? <p><bdi>{noteAt(active)}</bdi></p> : null}
            {shown.map(one => (
              <div key={one.id}>
                <svg width="16" height="8"><path d="M1 4H15" className="lz-chart-line" stroke={colorOf(one.place)} strokeDasharray={one.as === 'line' ? dashes[one.place] : undefined} /></svg>
                <strong><bdi className="lz-num">{said(one, one.values[active])}</bdi></strong>
                <bdi className="lz-muted">{one.name}</bdi>
                {isValue(one.goals?.[active]) ? <bdi className="lz-muted">{own.goal.replace('#', said(one, one.goals[active]))}</bdi> : null}
              </div>
            ))}
          </div>
        )}
      </div>
      <ChartTable title={title} axis={categoryName} categories={categories} notes={notes} series={series.flatMap(one => [
        { id: one.id, name: one.name, values: one.values, format: axisOf(one).format },
        ...(one.goals ? [{ id: `${one.id} goal`, name: goalName(one.name), values: one.goals, format: axisOf(one).format }] : []),
      ])} />
    </figure>
  );
}
