/** @jsxImportSource react */
import { announce } from '../index';
import { colorOf, dashes, useFills } from './marks';
import { useWords } from './words';

export interface LegendItem {
  id: string;
  name: string;
  hidden?: boolean | undefined;
  /** Where a chart has both. Without it that of the legend. */
  kind?: 'line' | 'column' | undefined;
}
export interface ChartLegendProps {
  /** In the order of the chart: the place decides the color and the pattern. */
  items: readonly LegendItem[];
  kind: 'line' | 'column';
  onToggle: (id: string) => void;
}

/** Names the series. A press hides one or brings it back; the last one stays. */
export function ChartLegend({ items, kind, onToggle }: ChartLegendProps) {
  const words = useWords();
  const { patternOf, fillOf } = useFills();
  const shown = items.filter(item => !item.hidden).length;
  return (
    <ul className="lz-legend" aria-label={words.series}>
      {items.map(({ id, name, hidden = false, kind: own = kind }, place) => {
        const isLast = !hidden && shown === 1;
        return (
          <li key={id}>
            <button type="button" aria-pressed={!hidden} aria-disabled={isLast || undefined} onClick={() => (isLast ? announce(words.last) : onToggle(id))}>
              <svg width="24" height="12" aria-hidden="true">
                {own === 'line' ? <path d="M1 6H23" className="lz-chart-line" stroke={colorOf(place)} strokeDasharray={dashes[place]} /> : <><defs>{patternOf(place)}</defs><rect x="6" width="12" height="12" rx="2" fill={fillOf(place)} /></>}
              </svg>
              <bdi>{name}</bdi>
            </button>
          </li>
        );
      })}
    </ul>
  );
}
