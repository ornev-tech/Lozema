/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useRef, useState, type PointerEvent } from 'react';
import { colorOf, MOST_SERIES } from '../charts/marks';
import { useWidth } from '../charts/useWidth';
import { useReader } from '../index';
import { classes } from '../shared/styles';
import { placeFlows, type FlowLink, type FlowNode, type PlacedLink, type PlacedNode } from './flows';
import { DataTable, Reading } from './parts';
import { useWords } from './words';

export interface SankeyChartProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  nodes: readonly FlowNode[];
  /** All in one direction. A flow that comes back to where it started is refused. */
  links: readonly FlowLink[];
  /** The full value, such as an amount with its currency. */
  format?: ((value: number) => string) | undefined;
  height?: number | undefined;
}
const NODE = 12;
const GAP = 22;
const EDGE = 8;
/* About the width of one letter of the names. */
const LETTER_WIDTH = 7;
/** Below this width a value would leave no room for the names. */
const ROOM_FOR_VALUES = 560;
const cut = (text: string, room: number) => {
  const most = Math.max(3, Math.floor(room / LETTER_WIDTH));
  return text.length > most ? `${text.slice(0, most - 1).trimEnd()}…` : text;
};

/** How amounts go from one place to the next, such as from sources to orders. The width of a band is its amount. */
export function SankeyChart({ title, summary, nodes, links, format, height = 320 }: SankeyChartProps) {
  const reader = useReader();
  const words = useWords();
  const { box, width } = useWidth();
  const slider = useRef<HTMLInputElement>(null);
  const [active, setActive] = useState<number | null>(null);
  const [over, setOver] = useState<{ link: PlacedLink; x: number; y: number } | null>(null);
  const isRtl = reader.language === 'ar';
  const said = format ?? ((value: number) => formatNumber(value, reader));
  const names = new Map(nodes.map(node => [node.id, node.name]));
  const nameOf = (id: string) => names.get(id) ?? id;
  const placed = placeFlows(nodes, links, height - 2 * EDGE, GAP);
  if (!placed.nodes.length) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const step = (width - NODE) / Math.max(1, placed.columns - 1);
  /** Counted from the side where reading starts, then turned over for the drawing. */
  const x = (along: number) => (isRtl ? width - along : along);
  const sources = placed.nodes.filter(node => node.column === 0);
  /* The first column gives the colors, and only when there are enough of them. Every node has its name beside it, so no color stands alone. */
  const fillOf = (id: string) => {
    const place = sources.findIndex(node => node.id === id);
    return place < 0 ? 'var(--lozema-text-muted)' : sources.length > MOST_SERIES ? colorOf(0) : colorOf(place);
  };
  const node = active === null ? undefined : placed.nodes[active];
  const isLit = (link: PlacedLink) => (over ? over.link === link : !node || link.from === node.id || link.to === node.id);
  const band = ({ from, to, fromY, toY }: PlacedLink) => {
    const column = (id: string) => placed.nodes.find(one => one.id === id)!.column * step;
    const [start, end] = [column(from) + NODE, column(to)];
    const middle = (start + end) / 2;
    return `M${x(start)} ${fromY + EDGE}C${x(middle)} ${fromY + EDGE} ${x(middle)} ${toY + EDGE} ${x(end)} ${toY + EDGE}`;
  };
  const listOf = (list: readonly PlacedLink[], end: 'from' | 'to') => list.toSorted((a, b) => b.value - a.value).map(link => `${nameOf(link[end])} ${said(link.value)}`).join(isRtl ? '، ' : ', ');
  const textOf = (at: number) => {
    const { id, name, value } = placed.nodes[at]!;
    const [before, after] = [placed.links.filter(link => link.to === id), placed.links.filter(link => link.from === id)];
    return [`${name}: ${said(value)}`, before.length ? `${words.comes} ${listOf(before, 'from')}` : '', after.length ? `${words.goes} ${listOf(after, 'to')}` : ''].filter(Boolean).join('. ');
  };
  /* The name stands beside its node, on the side of the middle for the last column. */
  const label = ({ id, name, value, column, top, height: own }: PlacedNode) => {
    const isLast = column > 0 && column === placed.columns - 1;
    const withValue = width >= ROOM_FOR_VALUES;
    const text = withValue ? said(value) : '';
    const shown = cut(name, step - NODE - 3 * EDGE - text.length * LETTER_WIDTH);
    const at = column * step + (isLast ? -EDGE : NODE + EDGE);
    return <text key={id} x={x(at)} y={top + own / 2 + EDGE} dy="0.35em" direction={isRtl ? 'rtl' : 'ltr'} textAnchor={isLast ? 'end' : 'start'}><tspan className="lz-flow-name">{shown}</tspan>{withValue ? <tspan dx={isRtl ? -6 : 6}>{text}</tspan> : null}</text>;
  };
  const point = (event: PointerEvent, link: PlacedLink) => {
    const { left, top } = box.current!.getBoundingClientRect();
    setOver({ link, x: event.clientX - left, y: event.clientY - top });
  };
  const tip = over ? { text: `${nameOf(over.link.from)} ${isRtl ? '←' : '→'} ${nameOf(over.link.to)}`, value: said(over.link.value), x: over.x, y: over.y } : node ? { text: node.name, value: said(node.value), x: x(node.column * step + NODE / 2), y: node.top + node.height / 2 } : null;
  const tipStart = tip ? (isRtl ? width - tip.x : tip.x) : 0;
  return (
    <figure className="lz-chart">
      <div ref={box} className="lz-chart-plot lz-flow" onPointerDown={event => {
        event.preventDefault();
        slider.current?.focus({ preventScroll: true });
      }}>
        <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`${title}. ${summary}`}>
          {placed.links.map(link => (
            <path key={`${link.from} ${link.to}`} d={band(link)} stroke={fillOf(link.from)} strokeWidth={Math.max(1, link.thickness)} className={classes('lz-flow-band', !isLit(link) && 'lz-flow-dim')} onPointerMove={event => point(event, link)} onPointerLeave={() => setOver(null)} />
          ))}
          {placed.nodes.map((one, at) => (
            <rect key={one.id} x={isRtl ? width - one.column * step - NODE : one.column * step} y={one.top + EDGE} width={NODE} height={Math.max(2, one.height)} rx="2" fill={fillOf(one.id)} className={classes(node && node !== one && 'lz-flow-soft')} onPointerEnter={() => setActive(at)} onPointerLeave={() => setActive(null)} />
          ))}
          {placed.nodes.map(label)}
        </svg>
        <Reading slider={slider} title={title} count={placed.nodes.length} active={active} textOf={textOf} onRead={setActive} />
        {tip ? (
          <div className="lz-chart-tip lz-chart-tip-at" style={{ '--lz-min': `${Math.min(tipStart + EDGE, Math.max(0, width - 180))}px`, '--lz-row': `${Math.max(0, Math.min(tip.y + EDGE, height - 48))}px` }} aria-hidden="true">
            <bdi>{tip.text}</bdi>
            <div><strong><bdi className="lz-num">{tip.value}</bdi></strong></div>
          </div>
        ) : null}
      </div>
      <DataTable title={title} heads={[words.from, words.to, words.value]} rows={placed.links.toSorted((a, b) => b.value - a.value).map(link => ({ id: `${link.from} ${link.to}`, cells: [nameOf(link.from), nameOf(link.to), said(link.value)] }))} />
    </figure>
  );
}
