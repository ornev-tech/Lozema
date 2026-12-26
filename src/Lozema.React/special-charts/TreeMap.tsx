/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import { useEffect, useRef, useState } from 'react';
import { useWidth } from '../charts/useWidth';
import { LEVELS, levelOf, scaleOf } from '../heatmap/scale';
import { announce, Button, useReader } from '../index';
import { classes } from '../shared/styles';
import { DataTable } from './parts';
import { divide, type Box } from './squares';
import { useWords } from './words';

export interface TreeMapItem {
  id: string;
  name: string;
  /** More than zero. A group takes the sum of what is in it. */
  value?: number | undefined;
  /** A second number, such as the margin. More of it is darker. Name it with `strength` of the chart. */
  strength?: number | undefined;
  /** What is in a group. One level. */
  items?: readonly Omit<TreeMapItem, 'items'>[] | undefined;
}
export interface TreeMapProps {
  title: string;
  /** What a person would say about the picture in one sentence. It is read out. */
  summary: string;
  items: readonly TreeMapItem[];
  /** The full value, such as an amount with its currency. */
  format?: ((value: number) => string) | undefined;
  /** What the darkness means, with its own way of writing. Without it every area has the same tone. */
  strength?: { name: string; format?: ((value: number) => string) | undefined } | undefined;
  height?: number | undefined;
}
type Leaf = Omit<TreeMapItem, 'items'>;
/** The room for the name of a group, and the space around what is in it. */
const HEAD = 28;
const PAD = 2;
/** Smaller than this in either direction, an area has no room for words. Its name is in its tooltip and in the table. */
const ROOM = { width: 56, height: 30, both: 50 };

const sumOf = (item: TreeMapItem): number => (item.items ? item.items.reduce((sum, one) => sum + Math.max(0, one.value ?? 0), 0) : Math.max(0, item.value ?? 0));
const sorted = <T extends TreeMapItem>(items: readonly T[]) => items.filter(item => sumOf(item) > 0).toSorted((a, b) => sumOf(b) - sumOf(a));

/** Parts of a whole as areas, in groups that open. For many parts; for up to six use `DonutChart`. */
export function TreeMap({ title, summary, items, format, strength, height = 320 }: TreeMapProps) {
  const reader = useReader();
  const words = useWords();
  const { box, width } = useWidth();
  const [open, setOpen] = useState<string | null>(null);
  const goesTo = useRef<string | null>(null);
  const said = format ?? ((value: number) => formatNumber(value, reader));
  const strengthOf = (value: number) => (strength?.format ?? ((one: number) => formatNumber(one, reader)))(value);

  /* The button that was pressed goes away with its view, so the focus moves to the one that leads back. */
  useEffect(() => {
    if (goesTo.current === null) return;
    box.current?.parentElement?.querySelector<HTMLElement>(`[data-goes="${CSS.escape(goesTo.current)}"]`)?.focus();
    goesTo.current = null;
  });
  const all = sorted(items);
  const total = all.reduce((sum, item) => sum + sumOf(item), 0);
  if (!total) return <p className="lz-chart-none lz-muted">{words.none}</p>;
  const group = all.find(item => item.id === open && item.items);
  const shown: readonly TreeMapItem[] = group ? sorted(group.items!) : all;
  const whole = group ? sumOf(group) : total;
  const scale = scaleOf(items.flatMap(item => (item.items ?? [item]).map(one => one.strength ?? null)));
  const go = (next: TreeMapItem | null) => {
    goesTo.current = next ? '' : open;
    setOpen(next?.id ?? null);
    announce(next ? words.opened.replace('#', next.name) : `${title}: ${words.all}`);
  };

  const place = ({ x, y, width: wide, height: high }: Box) => ({ '--lz-min': `${x}px`, '--lz-row': `${y}px`, '--lz-width': `${wide}px`, '--lz-height': `${high}px` });
  const leaf = (item: Leaf, area: Box, of: number, isInGroup: boolean) => {
    const value = sumOf(item);
    const facts = [`${said(value)}`, `${formatPercent(value / of, reader)} ${isInGroup ? words.ofGroup : words.share}`, strength && item.strength !== undefined ? `${strength.name}: ${strengthOf(item.strength)}` : ''].filter(Boolean);
    const isSmall = area.width < ROOM.width || area.height < ROOM.height;
    return (
      <li key={item.id} className={classes('lz-treemap-leaf', `lz-treemap-${strength && item.strength !== undefined ? levelOf(item.strength, scale) : 2}`)} style={place(area)} title={[item.name, ...facts].join('\n')}>
        <bdi className={isSmall ? 'lz-sr' : undefined}>{item.name}</bdi>
        <bdi className={classes('lz-num', (isSmall || area.height < ROOM.both) && 'lz-sr')}>{facts[0]}</bdi>
        <span className="lz-sr">{facts.slice(1).join(', ')}</span>
      </li>
    );
  };
  const areas = divide(shown.map(sumOf), { x: 0, y: 0, width, height });
  const rows = items.flatMap(item => (item.items ?? [item]).map(one => ({ id: `${item.id} ${one.id}`, cells: [one.name, ...(all.some(({ items: inside }) => inside) ? [item.items ? item.name : '–'] : []), said(sumOf(one)), formatPercent(sumOf(one) / total, reader), ...(strength ? [one.strength === undefined ? '–' : strengthOf(one.strength)] : [])] })));
  return (
    <figure className="lz-chart lz-treemap">
      <figcaption className="lz-sr">{title}. {summary}</figcaption>
      {group ? <div className="lz-treemap-head"><Button size="sm" icon="back" data-goes="" onClick={() => go(null)}>{words.all}</Button><strong><bdi>{group.name}</bdi></strong><bdi className="lz-num lz-muted">{said(whole)}</bdi></div> : null}
      <div ref={box} className="lz-treemap-box" style={{ '--lz-height': `${height}px` }}>
        <ul aria-label={group?.name ?? title}>
          {shown.map((item, at) => {
            const area = areas[at]!;
            if (!item.items) return leaf(item, area, whole, group !== undefined);
            const inside = sorted(item.items);
            const hasHead = area.width >= ROOM.width && area.height >= HEAD * 2;
            const head = hasHead ? HEAD : 0;
            const room = { x: PAD, y: head, width: Math.max(0, area.width - 2 * PAD), height: Math.max(0, area.height - head - PAD) };
            const parts = divide(inside.map(sumOf), room);
            return (
              <li key={item.id} className="lz-treemap-group" style={place(area)}>
                <button type="button" data-goes={item.id} className={hasHead ? undefined : 'lz-treemap-cover'} aria-label={`${words.open.replace('#', item.name)}, ${said(sumOf(item))}`} title={`${item.name}\n${said(sumOf(item))}`} onClick={() => go(item)}>{hasHead ? <><bdi>{item.name}</bdi>{' '}{area.width > 160 ? <bdi className="lz-num">{said(sumOf(item))}</bdi> : null}</> : null}</button>
                <ul aria-label={item.name}>{inside.map((one, index) => leaf(one, parts[index]!, sumOf(item), true))}</ul>
              </li>
            );
          })}
        </ul>
      </div>
      {strength ? (
        <div className="lz-treemap-scale" aria-hidden="true">
          <span>{strength.name}</span>
          <bdi className="lz-num">{strengthOf(scale.low)}</bdi>
          {Array.from({ length: LEVELS }, (_, at) => <span key={at} className={`lz-treemap-${at + 1}`} />)}
          <bdi className="lz-num">{strengthOf(scale.high)}</bdi>
        </div>
      ) : null}
      <DataTable title={title} heads={[words.name, ...(all.some(({ items: inside }) => inside) ? [words.group] : []), words.value, words.share, ...(strength ? [strength.name] : [])]} rows={rows} />
    </figure>
  );
}
