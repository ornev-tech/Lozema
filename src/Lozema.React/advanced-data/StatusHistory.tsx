/** @jsxImportSource react */
import { formatCount, formatNumber } from '@lozema/core';
import { useRef } from 'react';
import { Tooltip, useReader } from '../index';
import { useRoving } from '../shared/useRoving';
import { runCount, useWords } from './words';

export interface StatusRun {
  id: string;
  tone: 'success' | 'warning' | 'danger';
  /** When it ran and what came of it: "22/12/2026 03:00, 2 files missing". */
  text: string;
}
export interface StatusHistoryProps {
  /** What ran: "Nightly backup". */
  label: string;
  /** The oldest first. */
  runs: readonly StatusRun[];
}
const TONES = ['success', 'warning', 'danger'] as const;

/** Recent runs at a glance. The height of a block says the same as its color. */
export function StatusHistory({ label, runs }: StatusHistoryProps) {
  const reader = useReader();
  const words = useWords();
  const blocks = useRef<HTMLDivElement>(null);
  const roving = useRoving(blocks);
  return (
    <div className="lz-runs">
      <div ref={blocks} {...roving} role="toolbar" aria-label={`${label}: ${formatCount(runs.length, runCount, reader)}`} className="lz-runs-blocks">
        {runs.map(({ id, tone, text }) => (
          <Tooltip key={id} text={`${words[tone]}: ${text}`}>
            <button type="button" className={`lz-run lz-run-${tone}`} aria-label={`${words[tone]}: ${text}`} />
          </Tooltip>
        ))}
      </div>
      {/* A few blocks are too narrow for both words, and need none. */}
      {runs.length < 10 ? null : <p className="lz-runs-ends lz-muted" aria-hidden="true"><span>{words.oldest}</span><span>{words.latest}</span></p>}
      <ul className="lz-runs-sum">
        {TONES.map(tone => {
          const count = runs.filter(run => run.tone === tone).length;
          return count ? <li key={tone}><span className={`lz-run lz-run-${tone}`} aria-hidden="true" />{words[tone]} <bdi className="lz-num">{formatNumber(count, reader)}</bdi></li> : null;
        })}
      </ul>
    </div>
  );
}
