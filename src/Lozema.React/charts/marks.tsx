/** @jsxImportSource react */
import { useId, type ReactNode } from 'react';

/** Neighboring colors are hard to tell apart for some people and on paper, so each series also has a pattern of its own. A sixth would have neither. */
export const MOST_SERIES = 5;
/** The pattern of a line, by the place of its series. */
export const dashes = [undefined, '6 4', '2 4', '10 4 2 4', '14 4'];
const colors = ['var(--lozema-chart-1)', 'var(--lozema-chart-2)', 'var(--lozema-chart-3)', 'var(--lozema-chart-4)', 'var(--lozema-chart-5)'];
export const colorOf = (place: number) => colors[place];

const cuts = [null, 'M-2 2L2 -2M0 8L8 0M6 10L10 6', 'M-2 6L2 10M0 0L8 8M6 -2L10 2', 'M0 4H8', 'M4 0V8'];

/** The fills of columns: the color of the series, with thin cuts in the color of the page. */
export const useFills = () => {
  const id = useId();
  const patternOf = (place: number): ReactNode => (cuts[place] ? (
    <pattern key={place} id={`${id}${place}`} width="8" height="8" patternUnits="userSpaceOnUse">
      <rect width="8" height="8" fill={colorOf(place)} />
      <path d={cuts[place]} className="lz-chart-cut" />
    </pattern>
  ) : null);
  return { patterns: <defs>{cuts.map((_, place) => patternOf(place))}</defs>, patternOf, fillOf: (place: number) => (cuts[place] ? `url(#${id}${place})` : colors[place]) };
};
