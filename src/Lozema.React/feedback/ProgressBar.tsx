/** @jsxImportSource react */
import { formatPercent } from '@lozema/core';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';

export interface ProgressBarProps {
  label: string;
  value: number;
  max?: number | undefined;
  state?: 'running' | 'paused' | 'failed' | undefined;
}
/** Read out at every quarter, not at every percent. */
const SPOKEN_STEPS = 4;

export function ProgressBar({ label, value, max = 1, state = 'running' }: ProgressBarProps) {
  const reader = useReader();
  const texts = useTexts();
  const part = max > 0 ? Math.max(0, Math.min(1, value / max)) : 0;
  /* Rounded down, so that 100% appears only at the end. */
  const shown = formatPercent(Math.floor(part * 100) / 100, reader);
  const step = Math.floor(part * SPOKEN_STEPS) / SPOKEN_STEPS;
  const stateText = state === 'running' ? null : texts[state];
  return (
    <div className="lz-progress">
      <div className="lz-progress-head">
        <span>{label}</span>
        <span className="lz-muted">
          {stateText ? `${stateText} · ` : null}
          <bdi className="lz-num">{shown}</bdi>
        </span>
      </div>
      <div className={classes('lz-bar', part === 1 && 'lz-bar-ok', state === 'paused' && 'lz-bar-warn', state === 'failed' && 'lz-bar-bad')} style={{ '--lz-value': `${part * 100}%` }} aria-hidden="true" />
      <progress className="lz-sr" aria-label={label} max={100} value={Math.floor(part * 100)} aria-valuetext={classes(shown, stateText)} />
      <output className="lz-sr">{stateText ? `${label}: ${stateText}` : step > 0 ? `${label}: ${formatPercent(step, reader)}` : ''}</output>
    </div>
  );
}
