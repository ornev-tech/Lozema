/** @jsxImportSource react */
import { useRef, useState, type PointerEvent } from 'react';
import { useSaid } from '../charts/ChartTable';
import { areaPath, linePath } from '../charts/geometry';
import { useWidth } from '../charts/useWidth';
import { Button, moveByArrow, useDateSettings, useReader } from '../index';
import { classes } from '../shared/styles';
import { useWords } from './words';

export interface RangeSelectorProps {
  /** What is chosen, such as "Period of the sales". */
  label: string;
  /** Moments or names in their order. Days as `2026-12-22`. */
  categories: readonly string[];
  /** The course of a number behind the choice, one for each category. `null` where nothing is known. */
  values?: readonly (number | null)[] | undefined;
  /** The places of the first and the last chosen category, from 0. Both are part of the choice. */
  value: readonly [from: number, to: number];
  /** Runs while it is moved. For a request to the server wait until it rests. */
  onChange: (value: [from: number, to: number]) => void;
  disabled?: boolean | undefined;
}
const HEIGHT = 56;
const EDGE = 4;

/** Chooses a part of a long time below a chart. Both ends move, and so does all between them. */
export function RangeSelector({ label, categories, values, value: [first, last], onChange, disabled = false }: RangeSelectorProps) {
  const words = useWords();
  const { language } = useReader();
  const { chartsLtr = false } = useDateSettings();
  const { nameOf } = useSaid(undefined);
  const { box, width } = useWidth();
  const held = useRef<{ x: number; from: number; to: number } | null>(null);
  const [isHeld, setHeld] = useState(false);
  const end = Math.max(0, categories.length - 1);
  const [from, to] = [Math.max(0, Math.min(first, last, end)), Math.min(end, Math.max(first, last, 0))];
  const rtl = language === 'ar' && !chartsLtr;
  if (!categories.length) return <p className="lz-chart-none lz-muted">{words.none}</p>;

  const step = width / Math.max(1, end);
  const x = (at: number) => (rtl ? width - at * step : at * step);
  const known = (values ?? []).filter(value => value !== null);
  const [low, high] = [Math.min(0, ...known), Math.max(0, ...known) || 1];
  const y = (value: number) => EDGE + ((high - value) / (high - low)) * (HEIGHT - 2 * EDGE);
  const line = values ? linePath(categories.map((_, at) => (typeof values[at] === 'number' ? [x(at), y(values[at])] : null))) : '';
  const change = (next: [number, number]) => {
    if (next[0] !== from || next[1] !== to) onChange(next);
  };
  const take = (event: PointerEvent<HTMLDivElement>) => {
    if (disabled || event.button !== 0) return;
    held.current = { x: event.clientX, from, to };
    event.currentTarget.setPointerCapture(event.pointerId);
    setHeld(true);
  };
  const move = (event: PointerEvent) => {
    if (!held.current) return;
    const wished = Math.round(((event.clientX - held.current.x) * (rtl ? -1 : 1)) / step);
    const by = Math.max(-held.current.from, Math.min(end - held.current.to, wished));
    change([held.current.from + by, held.current.to + by]);
  };
  const drop = () => {
    held.current = null;
    setHeld(false);
  };
  const share = (at: number) => `${end ? (at / end) * 100 : 0}%`;
  const shared = { dir: rtl ? 'rtl' : 'ltr', min: 0, max: end, disabled, onKeyDown: moveByArrow } as const;
  return (
    <fieldset className="lz-range" disabled={disabled}>
      <legend className="lz-sr">{label}</legend>
      <div ref={box} dir={rtl ? 'rtl' : 'ltr'} className="lz-range-box" style={{ '--lz-min': share(from), '--lz-width': share(to - from) }}>
        <svg width="100%" height={HEIGHT} viewBox={`0 0 ${width} ${HEIGHT}`} preserveAspectRatio="none" aria-hidden="true">
          {line ? <><path d={areaPath(line, y(0))} className="lz-range-area" /><path d={line} className="lz-chart-line lz-range-line" /></> : null}
        </svg>
        <span className="lz-range-off" />
        <div className={classes('lz-range-window', isHeld && 'lz-range-held')} onPointerDown={take} onPointerMove={move} onPointerUp={drop} onPointerCancel={drop} />
        <span className="lz-range-off" />
        <input {...shared} type="range" aria-label={`${label}: ${words.start}`} aria-valuetext={nameOf(categories[from]!)} value={from} onChange={event => change([Math.min(event.target.valueAsNumber, to), to])} />
        <input {...shared} type="range" aria-label={`${label}: ${words.end}`} aria-valuetext={nameOf(categories[to]!)} value={to} onChange={event => change([from, Math.max(event.target.valueAsNumber, from)])} />
      </div>
      <div className="lz-range-foot">
        <output><bdi className="lz-num">{nameOf(categories[from]!)}</bdi> – <bdi className="lz-num">{nameOf(categories[to]!)}</bdi></output>
        {from > 0 || to < end ? <Button size="sm" variant="quiet" disabled={disabled} onClick={() => onChange([0, end])}>{words.whole}</Button> : null}
      </div>
    </fieldset>
  );
}
