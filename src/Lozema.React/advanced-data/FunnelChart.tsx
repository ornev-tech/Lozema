/** @jsxImportSource react */
import { formatNumber, formatPercent } from '@lozema/core';
import { useReader } from '../index';
import type { Part } from './shares';
import { useWords } from './words';

export interface FunnelChartProps {
  /** What goes through the steps: "From visit to order". */
  label: string;
  /** In their order. Each step has those of the step before it that went on. */
  steps: readonly Part[];
  format?: ((value: number) => string) | undefined;
  /** What to call those that did not go on. The usual word says that they are lost, which is wrong for work that can still go on. */
  behind?: string | undefined;
}

/** How many go on from one step to the next, and how many are lost between them. */
export function FunnelChart({ label, steps, format, behind }: FunnelChartProps) {
  const reader = useReader();
  const words = useWords();
  const full = format ?? ((value: number) => formatNumber(value, reader));
  const first = steps[0]?.value ?? 0;
  if (!first) return <p className="lz-chart-none lz-muted">{words.none}</p>;
  return (
    <ol className="lz-funnel" aria-label={label}>
      {steps.map(({ id, name, value }, at) => {
        const before = steps[at - 1]?.value;
        const lost = before === undefined ? 0 : before - value;
        return (
          <li key={id}>
            {before && lost > 0 ? <p className="lz-funnel-lost">{behind ?? words.lost} <bdi className="lz-num">{full(lost)}</bdi> (<bdi className="lz-num">{formatPercent(lost / before, reader)}</bdi>)</p> : null}
            <p className="lz-funnel-name">
              <bdi>{name}</bdi>
              <span><strong><bdi className="lz-num">{full(value)}</bdi></strong>{at ? <span className="lz-muted"> · <bdi className="lz-num">{formatPercent(value / first, reader)}</bdi> {words.ofFirst}</span> : null}</span>
            </p>
            <div className="lz-funnel-bar" style={{ '--lz-value': `${Math.max(0, Math.min(1, value / first)) * 100}%` }} aria-hidden="true" />
          </li>
        );
      })}
    </ol>
  );
}
