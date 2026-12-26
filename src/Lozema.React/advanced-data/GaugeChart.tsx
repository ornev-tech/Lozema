/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useReader } from '../index';
import { ringPath } from './shares';
import { useWords } from './words';

export interface GaugeChartProps {
  label: string;
  value: number;
  min?: number | undefined;
  max: number;
  /** From where on it is near the limit and past it. When `past` is the smaller one, low values are the bad ones. */
  limits?: { near: number; past: number } | undefined;
  format?: ((value: number) => string) | undefined;
}
const SIZE = 180;
const HEIGHT = 96;
const EDGE = 2;
const WIDTH = 18;

/** One value on a dial, for a page with few numbers. `Meter` says the same in one line. */
export function GaugeChart({ label, value, min = 0, max, limits, format }: GaugeChartProps) {
  const reader = useReader();
  const words = useWords();
  const full = format ?? ((number: number) => formatNumber(number, reader));
  const sign = limits && limits.past < limits.near ? -1 : 1;
  const state = !limits ? null : value * sign >= limits.past * sign ? 'past' : value * sign >= limits.near * sign ? 'near' : null;
  const place = (number: number) => (max > min ? Math.max(0, Math.min(1, (number - min) / (max - min))) : 0);
  const center = SIZE / 2;
  const arc = (from: number, to: number) => ringPath(from / 2 - 0.25, to / 2 - 0.25, center, center - EDGE, center - EDGE - WIDTH);
  const part = place(value);
  const text = `${full(value)} ${words.of} ${full(max)}`;
  return (
    <div className="lz-gauge">
      <span aria-hidden="true">{label}</span>
      {/* It fills from the side where reading starts, as every bar does. */}
      <svg className="lz-flip" width={SIZE} height={HEIGHT} viewBox={`0 0 ${SIZE} ${HEIGHT}`} aria-hidden="true">
        <path d={arc(0, 1)} className="lz-gauge-track" />
        {part ? <path d={arc(0, part)} className={state ? `lz-gauge-${state}` : 'lz-gauge-value'} /> : null}
        {limits ? [limits.near, limits.past].map(limit => <path key={limit} d={arc(Math.max(0, place(limit) - 0.004), Math.min(1, place(limit) + 0.004))} className="lz-gauge-limit" />) : null}
      </svg>
      <strong aria-hidden="true"><bdi className="lz-num">{full(value)}</bdi></strong>
      <p className="lz-gauge-ends lz-muted" aria-hidden="true"><bdi className="lz-num">{full(min)}</bdi><bdi className="lz-num">{full(max)}</bdi></p>
      {state ? <p className={state === 'past' ? 'lz-kpi-worse' : 'lz-meter-near'} aria-hidden="true">{words[state]}</p> : null}
      <meter className="lz-sr" aria-label={label} min={min} max={max} value={value} aria-valuetext={state ? `${text}, ${words[state]}` : text} />
    </div>
  );
}
