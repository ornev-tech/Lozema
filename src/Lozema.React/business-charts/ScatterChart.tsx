/** @jsxImportSource react */
import { formatNumber, type Reader } from '@lozema/core';
import { useMemo, useRef, useState, type PointerEvent } from 'react';
import { colorOf, MOST_SERIES } from '../charts/marks';
import { useWidth } from '../charts/useWidth';
import { announce, useReader } from '../index';
import { DataTable, Reading } from '../special-charts/parts';
import { ticksOf } from './axes';
import { radiusOf, shapeAt } from './shapes';
import { useOwnWords } from './words';

export interface ScatterPoint {
  id: string;
  name: string;
  x: number;
  y: number;
  /** A third value, as the area of the point. `size` of the chart names it. */
  size?: number | undefined;
  /** The id of its group. */
  group?: string | undefined;
}
export interface ScatterAxis {
  /** What is measured, with its unit: "Price in SAR". */
  title: string;
  /** The full value with its unit. */
  format?: ((value: number) => string) | undefined;
  /** The short number beside the axis. Without it such as 1.5K. */
  tick?: ((value: number) => string) | undefined;
  /** Starts at zero also when all values are far away from it. */
  zero?: boolean | undefined;
}
export interface ScatterChartProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  /** What a point is, such as "Product". The head of the first column of the table. */
  pointName: string;
  /** At most 1,000. */
  points: readonly ScatterPoint[];
  /** The axis along the bottom. It starts at the side where reading starts. */
  x: ScatterAxis;
  y: ScatterAxis;
  /** Turns the points into bubbles: the area of each one is its `size`. */
  size?: Pick<ScatterAxis, 'title' | 'format'> | undefined;
  /** At most five, each with a color and a shape of its own. */
  groups?: readonly { id: string; name: string }[] | undefined;
  /** A press on a point, or Enter while it is read. */
  onSelect?: ((id: string) => void) | undefined;
  height?: number | undefined;
}

const MOST_POINTS = 1000;
const TOP = 10;
const BOTTOM = 28;
const EDGE = 8;
const LETTER_WIDTH = 8;
const DOT = 4.5;
const WIDEST = 24;
/* How far from a point the pointer may be, and how near two points are to count as one place. */
const REACH = 32;
const SAME = 5;
const MOST_NAMED = 5;
/* Always the same one, so that a chart without groups is not worked out again with every reading. */
const NO_GROUPS: readonly { id: string; name: string }[] = [];

const refuse = (points: readonly ScatterPoint[], groups: readonly { id: string }[]) => {
  if (points.length > MOST_POINTS) throw new RangeError(`A scatter chart shows at most ${MOST_POINTS} points, not ${points.length}. Sum them up on the server, or let people filter them.`);
  if (groups.length > MOST_SERIES) throw new RangeError(`A chart shows at most ${MOST_SERIES} groups, not ${groups.length}`);
  const lost = groups.length ? points.find(point => !groups.some(group => group.id === point.group)) : undefined;
  if (lost) throw new RangeError(`"${lost.name}" has the group "${lost.group}", which is not among \`groups\`.`);
};

const groupNameOf = (groups: readonly { id: string; name: string }[], point: ScatterPoint) => groups.find(group => group.id === point.group)?.name;
const factsOf = ({ x, y, size }: Pick<ScatterChartProps, 'x' | 'y' | 'size'>, point: ScatterPoint) => [[x, point.x], [y, point.y], ...(size ? [[size, point.size]] : [])] as [ScatterAxis, number | undefined][];
const textOf = (axis: Pick<ScatterAxis, 'format'>, value: number | undefined, reader: Reader, missing: string) => (value === undefined ? missing : axis.format ? axis.format(value) : formatNumber(value, reader));

/** Points by two values, to see whether they go together, and which ones stand apart. With `size` as bubbles. */
export function ScatterChart({ title, summary, pointName, points, x, y, size, groups = NO_GROUPS, onSelect, height = 320 }: ScatterChartProps) {
  refuse(points, groups);
  const reader = useReader();
  const isRtl = reader.language === 'ar';
  const own = useOwnWords();
  const { box, width } = useWidth();
  const slider = useRef<HTMLInputElement>(null);
  const [hidden, setHidden] = useState<readonly string[]>([]);
  const [active, setActive] = useState<string | null>(null);
  const hasSize = size !== undefined;
  const [zeroX, zeroY] = [x.zero, y.zero];

  /* All that costs time with many points, and that reading one of them does not change. */
  const { placed, ticksX, ticksY } = useMemo(() => {
    const scale = (values: readonly number[], zero = false) => {
      const [low, high] = [Math.min(...values), Math.max(...values)];
      /* Bubbles need room around their middle. */
      const room = hasSize ? (high - low) * 0.08 : 0;
      return ticksOf([low < 0 ? low - room : Math.max(0, low - room), high + room], !zero);
    };
    const most = Math.max(0, ...points.map(point => point.size ?? 0));
    return {
      ticksX: points.length ? scale(points.map(point => point.x), zeroX) : [],
      ticksY: points.length ? scale(points.map(point => point.y), zeroY) : [],
      placed: points.map(point => ({ point, place: Math.max(0, groups.findIndex(group => group.id === point.group)), radius: hasSize ? radiusOf(point.size ?? 0, most, WIDEST, DOT - 1) : DOT }))
        .toSorted((a, b) => a.point.x - b.point.x || a.point.y - b.point.y),
    };
  }, [points, groups, hasSize, zeroX, zeroY]);
  const short = (axis: ScatterAxis, value: number) => (axis.tick ?? (tick => formatNumber(tick, reader, { notation: 'compact', maximumFractionDigits: 2 })))(value);
  const textsY = ticksY.map(tick => short(y, tick));
  const gutter = Math.max(0, ...textsY.map(text => text.length)) * LETTER_WIDTH + EDGE;
  const spots = useMemo(() => {
    const share = (value: number, ticks: readonly number[]) => (value - ticks[0]!) / (ticks.at(-1)! - ticks[0]!);
    return placed.filter(({ point }) => !hidden.includes(point.group ?? '')).map(one => {
      const along = gutter + share(one.point.x, ticksX) * (width - gutter - EDGE * 2);
      return { ...one, left: isRtl ? width - along : along, top: TOP + (1 - share(one.point.y, ticksY)) * (height - TOP - BOTTOM) };
    });
  }, [placed, hidden, ticksX, ticksY, gutter, width, height, isRtl]);
  /* The large ones first, so that none covers a small one. */
  const picture = useMemo(() => spots.toSorted((a, b) => b.radius - a.radius).map(({ point, place, radius, left, top }) => <path key={point.id} d={shapeAt(place, left, top, radius)} fill={colorOf(place)} stroke={colorOf(place)} className="lz-scatter-point" />), [spots]);
  /* A thousand rows of numbers, which neither reading a point nor hiding a group changes. */
  const table = useMemo(() => {
    const cellsOf = (point: ScatterPoint) => [point.name, ...(groups.length ? [groupNameOf(groups, point)] : []), ...factsOf({ x, y, size }, point).map(([axis, value]) => textOf(axis, value, reader, own.missing))];
    return <DataTable title={title} heads={[pointName, ...(groups.length ? [own.group] : []), x.title, y.title, ...(size ? [size.title] : [])]} rows={points.map(point => ({ id: point.id, cells: cellsOf(point) }))} />;
  }, [points, groups, x, y, size, title, pointName, reader, own]);
  if (!points.length) return <p className="lz-chart-none lz-muted">{own.none}</p>;

  const turned = (along: number) => (isRtl ? width - along : along);
  const atX = (index: number) => turned(gutter + (index / (ticksX.length - 1)) * (width - gutter - EDGE * 2));
  const atY = (index: number) => TOP + (1 - index / (ticksY.length - 1)) * (height - TOP - BOTTOM);
  const here = spots.findIndex(({ point }) => point.id === active);
  const spot = spots[here];
  const near = spot ? spots.filter(one => one !== spot && Math.hypot(one.left - spot.left, one.top - spot.top) < SAME) : [];
  const comma = isRtl ? '، ' : ', ';
  const nearNames = `${near.slice(0, MOST_NAMED).map(({ point }) => point.name).join(comma)}${near.length > MOST_NAMED ? `${comma}+${near.length - MOST_NAMED}` : ''}`;
  const readAt = (index: number) => {
    const point = spots[index]?.point;
    if (!point) return own.read;
    return [`${point.name}${groupNameOf(groups, point) ? ` (${groupNameOf(groups, point)})` : ''}`, ...factsOf({ x, y, size }, point).map(([axis, value]) => `${axis.title}: ${textOf(axis, value, reader, own.missing)}`), ...(near.length ? [`${own.together}: ${nearNames}`] : [])].join(comma);
  };

  /** Inside a bubble the smallest one counts. Otherwise the nearest point. */
  const find = (event: PointerEvent<HTMLDivElement>) => {
    const edge = event.currentTarget.getBoundingClientRect();
    const [left, top] = [event.clientX - edge.left, event.clientY - edge.top];
    let best: string | null = null;
    let least = REACH;
    for (const one of spots) {
      const away = Math.hypot(one.left - left, one.top - top);
      const rank = away <= one.radius ? one.radius - WIDEST * 2 + away / WIDEST : away;
      if (rank < least) [best, least] = [one.point.id, rank];
    }
    setActive(best);
    return best;
  };
  const toggle = (id: string) => {
    const isHidden = hidden.includes(id);
    if (!isHidden && hidden.length === groups.length - 1) announce(own.last);
    else setHidden(isHidden ? hidden.filter(one => one !== id) : [...hidden, id]);
  };
  const every = Math.ceil((Math.max(...ticksX.map(tick => short(x, tick).length)) * LETTER_WIDTH + EDGE) / Math.max(1, (width - gutter) / ticksX.length));
  const start = spot ? turned(spot.left) : 0;
  const side = start > width / 2 ? { insetInlineEnd: width - start + WIDEST / 2 } : { insetInlineStart: start + WIDEST / 2 };
  return (
    <figure className="lz-chart">
      {groups.length ? (
        <ul className="lz-legend" aria-label={own.groups}>
          {groups.map((group, place) => <li key={group.id}><button type="button" aria-pressed={!hidden.includes(group.id)} onClick={() => toggle(group.id)}><svg width="16" height="16" aria-hidden="true"><path d={shapeAt(place, 8, place === 2 ? 9 : 8, 5)} fill={colorOf(place)} stroke={colorOf(place)} className="lz-scatter-point" /></svg><bdi>{group.name}</bdi></button></li>)}
        </ul>
      ) : null}
      <div className="lz-combo-axes" aria-hidden="true"><bdi>{y.title}</bdi>{size ? <bdi>{own.area}: {size.title}</bdi> : null}</div>
      <div
        ref={box}
        className={onSelect ? 'lz-chart-plot lz-chart-opens' : 'lz-chart-plot'}
        onPointerMove={find}
        onPointerLeave={event => { if (event.pointerType === 'mouse') setActive(null); }}
        onPointerDown={event => {
          /* The field takes the first point when it gets the focus, so the pressed one is set after that. */
          event.preventDefault();
          slider.current?.focus({ preventScroll: true });
          find(event);
        }}
        onPointerUp={event => {
          const id = event.pointerType === 'mouse' ? find(event) : null;
          if (id) onSelect?.(id);
        }}
      >
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${summary} ${own.along}: ${x.title}. ${own.up}: ${y.title}.${size ? ` ${own.area}: ${size.title}.` : ''}`}>
          {ticksY.map((tick, index) => <path key={tick} d={`M${turned(gutter)} ${atY(index)}H${turned(width - EDGE)}`} className={tick ? 'lz-chart-grid' : 'lz-chart-zero'} />)}
          {ticksX.map((tick, index) => <path key={tick} d={`M${atX(index)} ${TOP}V${height - BOTTOM}`} className={tick ? 'lz-chart-grid' : 'lz-chart-zero'} />)}
          <g>{ticksY.map((tick, index) => <text key={tick} x={turned(gutter - EDGE)} y={atY(index)} dy="0.35em" direction={isRtl ? 'rtl' : 'ltr'} textAnchor="end">{textsY[index]}</text>)}</g>
          <g>{ticksX.map((tick, index) => (index % every ? null : <text key={tick} x={atX(index)} y={height - EDGE} textAnchor="middle">{short(x, tick)}</text>))}</g>
          {picture}
          {spot ? <><path d={`M${turned(gutter)} ${spot.top}H${spot.left}V${height - BOTTOM}`} className="lz-chart-line lz-scatter-guide" /><path d={shapeAt(spot.place, spot.left, spot.top, spot.radius + 1)} fill={colorOf(spot.place)} className="lz-scatter-active" /></> : null}
        </svg>
        <Reading slider={slider} title={title} count={spots.length} active={here < 0 ? null : here} textOf={readAt} onRead={index => setActive(index === null ? null : spots[index]!.point.id)} onEnter={() => { if (active) onSelect?.(active); }} />
        {spot ? (
          <div className="lz-chart-tip" style={side} aria-hidden="true">
            <strong><bdi>{spot.point.name}</bdi></strong>
            {groupNameOf(groups, spot.point) ? <div><bdi className="lz-muted">{groupNameOf(groups, spot.point)}</bdi></div> : null}
            {factsOf({ x, y, size }, spot.point).map(([axis, value]) => <div key={axis.title}><strong><bdi className="lz-num">{textOf(axis, value, reader, own.missing)}</bdi></strong> <bdi className="lz-muted">{axis.title}</bdi></div>)}
            {near.length ? <div><bdi>{own.together}: {nearNames}</bdi></div> : null}
          </div>
        ) : null}
      </div>
      <div className="lz-combo-axes lz-scatter-along" aria-hidden="true"><bdi>{x.title}</bdi></div>
      {table}
    </figure>
  );
}
