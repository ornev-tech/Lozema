/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import type { ReactNode } from 'react';
import { useDateSettings, useReader } from '../index';
import { linePath } from './geometry';
import { useWords } from './words';

export interface SparklineProps {
  values: readonly (number | null)[];
  type?: 'line' | 'columns' | undefined;
}
const SPARK = { width: 70, height: 40, edge: 4 };

/** The course of a number in a small space. It is not read out: the number beside it holds the meaning. */
export function Sparkline({ values, type = 'line' }: SparklineProps) {
  const { language } = useReader();
  const { chartsLtr = false } = useDateSettings();
  const { width, height, edge } = SPARK;
  const known = values.filter(value => value !== null);
  if (!known.length) return null;
  const [low, high] = [Math.min(...known, ...(type === 'columns' ? [0] : [])), Math.max(...known, ...(type === 'columns' ? [0] : []))];
  const step = (width - 2 * edge) / Math.max(1, values.length - 1);
  const x = (at: number) => (language === 'ar' && !chartsLtr ? width - edge - at * step : edge + at * step);
  const y = (value: number) => (high === low ? height / 2 : edge + ((high - value) / (high - low)) * (height - 2 * edge));
  const last = values.length - 1;
  const end = values[last];
  return (
    <svg className="lz-spark" width={width} height={height} aria-hidden="true">
      {type === 'line' ? <path d={linePath(values.map((value, at) => (value === null ? null : [x(at), y(value)])))} /> : values.map((value, at) => (value === null ? null : <path key={x(at)} strokeWidth={Math.max(1, step * 0.6)} strokeLinecap="butt" d={`M${x(at)} ${y(0)}V${y(value)}`} />))}
      {type === 'line' && typeof end === 'number' ? <circle cx={x(last)} cy={y(end)} r="3" /> : null}
    </svg>
  );
}

export interface KpiTileProps {
  label: string;
  /** Ready to show, such as from `formatMoney`. It gets smaller when it is long and is never cut. */
  value: string;
  /** The share of change: 0.12 is 12% more. Leave it out when there is nothing to compare with. */
  change?: number | undefined;
  /** Which direction is good. A falling cost is better. */
  better?: 'up' | 'down' | undefined;
  /** What it is compared with, such as "than the 30 days before". */
  note?: ReactNode;
  trend?: readonly (number | null)[] | undefined;
  href?: string | undefined;
  /** What the link opens, such as "View orders". */
  action?: string | undefined;
  /** The number is on its way: a gray shape stands in its place. */
  loading?: boolean | undefined;
}

/** One key figure. */
export function KpiTile({ label, value, change, better = 'up', note, trend, href, action, loading = false }: KpiTileProps) {
  const reader = useReader();
  const words = useWords();
  const direction = change ? (change > 0 ? 'up' : 'down') : null;
  const isBetter = direction === better;
  const letters = Math.max(8, value.replace(/[\u061C\u200E\u200F\u2066-\u2069]/g, '').length);
  if (loading) return <div className="lz-kpi" aria-busy="true"><span className="lz-kpi-label">{label}</span><strong className="lz-kpi-value"><span className="lz-bone lz-bone-short" /></strong></div>;
  const inside = (
    <>
      <span className="lz-kpi-label">{label}</span>
      <strong className="lz-kpi-value" style={{ '--lz-columns': letters }}><bdi>{value}</bdi></strong>
      {change === undefined && !note ? null : (
        <span className="lz-kpi-note">
          {change === undefined ? null : direction ? (
            <span className={isBetter ? 'lz-kpi-better' : 'lz-kpi-worse'}>
              <span aria-hidden="true">{direction === 'up' ? '▲' : '▼'}</span>
              <span className="lz-sr">{words[direction]}</span> <bdi className="lz-num">{formatPercent(Math.abs(change), reader)}</bdi>
              <span className="lz-sr">, {isBetter ? words.better : words.worse}</span>
            </span>
          ) : words.same}
          {note ? <> {note}</> : null}
        </span>
      )}
      {trend ? <Sparkline values={trend} /> : null}
      {href && action ? <span className="lz-kpi-open">{action}</span> : null}
    </>
  );
  return href ? <a className="lz-kpi" href={href}>{inside}</a> : <div className="lz-kpi">{inside}</div>;
}

export interface MeterProps {
  label: string;
  value: number;
  min?: number | undefined;
  max: number;
  /** From where on it is near the limit and past it. When `past` is the smaller one, low values are the bad ones, such as stock. */
  limits?: { near: number; past: number } | undefined;
  format?: ((value: number) => string) | undefined;
}

/** A value against a limit. For work that is going on use `ProgressBar`. */
export function Meter({ label, value, min = 0, max, limits, format }: MeterProps) {
  const reader = useReader();
  const words = useWords();
  const full = format ?? ((number: number) => formatNumber(number, reader));
  const sign = limits && limits.past < limits.near ? -1 : 1;
  const state = !limits ? null : value * sign >= limits.past * sign ? 'past' : value * sign >= limits.near * sign ? 'near' : null;
  const part = max > min ? Math.max(0, Math.min(1, (value - min) / (max - min))) : 0;
  const text = `${full(value)} ${words.of} ${full(max)}`;
  return (
    <div className="lz-progress">
      <div className="lz-progress-head" aria-hidden="true">
        <span>{label}</span>
        <span className="lz-muted">{state ? <strong className={state === 'past' ? 'lz-kpi-worse' : 'lz-meter-near'}>{words[state]} · </strong> : null}<bdi className="lz-num">{full(value)}</bdi> {words.of} <bdi className="lz-num">{full(max)}</bdi></span>
      </div>
      <div className={`lz-bar${state ? (state === 'past' ? ' lz-bar-bad' : ' lz-bar-warn') : ''}`} style={{ '--lz-value': `${part * 100}%` }} aria-hidden="true" />
      <meter className="lz-sr" aria-label={label} min={min} max={max} value={value} aria-valuetext={state ? `${text}, ${words[state]}` : text} />
    </div>
  );
}

export interface RankedItem {
  id: string;
  label: string;
  value: number;
  href?: string | undefined;
}
export interface RankedListProps {
  /** Names the list when no heading does. */
  label?: string | undefined;
  /** In their order: the first is the highest. */
  items: readonly RankedItem[];
  /** The value of a full bar. Without it, the highest one. */
  max?: number | undefined;
  format?: ((value: number) => string) | undefined;
}

/** The highest items, such as the best-selling products. */
export function RankedList({ label, items, max = Math.max(0, ...items.map(item => item.value)), format }: RankedListProps) {
  const reader = useReader();
  return (
    <ol className="lz-ranked" aria-label={label}>
      {items.map(({ id, label: name, value, href }) => (
        <li key={id}>
          {href ? <a href={href}><bdi>{name}</bdi></a> : <bdi>{name}</bdi>}
          <bdi className="lz-num">{format ? format(value) : formatNumber(value, reader)}</bdi>
          <div className="lz-bar" style={{ '--lz-value': `${max > 0 ? Math.max(0, Math.min(1, value / max)) * 100 : 0}%` }} aria-hidden="true" />
        </li>
      ))}
    </ol>
  );
}
