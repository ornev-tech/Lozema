/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import { useState } from 'react';
import { useReader } from '../index';
import { MOST_SERIES, useFills } from '../charts/marks';
import { ringPath, sharesOf, type Part, type Share } from './shares';
import { useWords } from './words';

export interface WholeProps {
  /** What the whole is: "Orders by status". */
  label: string;
  /** At most six, the largest first. */
  parts: readonly Part[];
  format?: ((value: number) => string) | undefined;
}

/* The sixth part has no color of its own. It is the rest, so it is gray. */
const useParts = () => {
  const { patterns, fillOf } = useFills();
  return { patterns, fill: (place: number) => (place < MOST_SERIES ? fillOf(place) : 'var(--lozema-text-muted)') };
};

/** The part under the pointer, in the picture and in the list: the others step back. The numbers are always there, so nobody needs a pointer. */
const useOver = () => {
  const [over, setOver] = useState<string>();
  return (id: string) => ({ className: over && (over === id ? 'lz-over' : 'lz-behind'), onPointerEnter: () => setOver(id), onPointerLeave: () => setOver(undefined) });
};
type Over = ReturnType<typeof useOver>;

/** Every part in words. The picture beside it adds nothing that is not here. */
function PartList({ label, shares, format, over }: { label: string; shares: readonly Share[]; format: (value: number) => string; over: Over }) {
  const reader = useReader();
  const { patterns, fill } = useParts();
  return (
    <ul className="lz-parts" aria-label={label}>
      {shares.map(({ id, name, value, share }, place) => (
        <li key={id} {...over(id)}>
          <svg width="12" height="12" aria-hidden="true">{place ? null : patterns}<rect width="12" height="12" rx="2" fill={fill(place)} /></svg>
          {/* The box keeps an English name at the side of the page. */}
          <span><bdi>{name}</bdi></span>
          <bdi className="lz-num">{format(value)}</bdi>
          <bdi className="lz-num lz-muted">{formatPercent(share, reader)}</bdi>
        </li>
      ))}
    </ul>
  );
}

const useWhole = ({ parts, format }: WholeProps) => {
  const reader = useReader();
  const shares = sharesOf(parts);
  return { shares, format: format ?? ((value: number) => formatNumber(value, reader)), total: parts.reduce((sum, part) => sum + part.value, 0), isRtl: reader.language === 'ar' };
};

const RING = { size: 160, outer: 78, inner: 54 };

/** Parts of a whole as a ring. For more than a few parts, or parts of almost one size, use `RankedList`. */
export function DonutChart(props: WholeProps) {
  const words = useWords();
  const { shares, format, total } = useWhole(props);
  const { patterns, fill } = useParts();
  const over = useOver();
  const { size, outer, inner } = RING;
  if (!total) return <p className="lz-chart-none lz-muted">{words.none}</p>;
  return (
    <div className="lz-whole">
      <div className="lz-ring">
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} aria-hidden="true">
          {patterns}
          {shares.map(({ id, share, from }, place) => (share ? <path key={id} d={ringPath(from, from + share, size / 2, outer, inner)} fill={fill(place)} {...over(id)} /> : null))}
        </svg>
        <p><span className="lz-muted">{words.total}</span> <strong><bdi className="lz-num">{format(total)}</bdi></strong></p>
      </div>
      <PartList label={props.label} shares={shares} format={format} over={over} />
    </div>
  );
}

/** Parts of a whole in one bar, where a ring would take too much room. */
export function ShareBar(props: WholeProps) {
  const words = useWords();
  const { shares, format, total, isRtl } = useWhole(props);
  const { patterns, fill } = useParts();
  const over = useOver();
  if (!total) return <p className="lz-chart-none lz-muted">{words.none}</p>;
  return (
    <div className="lz-shares">
      <svg width="100%" height="16" aria-hidden="true">
        {patterns}
        {shares.map(({ id, share, from }, place) => (share ? <rect key={id} x={`${(isRtl ? 1 - from - share : from) * 100}%`} width={`${share * 100}%`} height="16" fill={fill(place)} {...over(id)} /> : null))}
      </svg>
      <PartList label={props.label} shares={shares} format={format} over={over} />
    </div>
  );
}
