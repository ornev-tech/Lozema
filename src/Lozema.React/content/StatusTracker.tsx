/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import type { ReactNode } from 'react';
import { Icon, useReader, useTexts } from '../index';

export interface TrackerStep {
  id: string;
  label: string;
  /** When it happened, or when it is expected. */
  date?: ReactNode;
  state: 'done' | 'current' | 'late' | 'todo';
}
export interface StatusTrackerProps {
  /** Such as "Progress of order 11077". */
  label: string;
  steps: readonly TrackerStep[];
}

/** The steps that a record passes, such as an order. Beside each other where there is room, else under each other. */
export function StatusTracker({ label, steps }: StatusTrackerProps) {
  const texts = useTexts();
  const reader = useReader();
  const words = { done: texts.stepDone, current: texts.stepCurrent, late: texts.stepLate, todo: '' };
  return (
    <div className="lz-track-box">
      <ol className="lz-track" aria-label={label}>
        {steps.map((step, index) => (
          <li key={step.id} className={`lz-track-${step.state}`} aria-current={step.state === 'current' || step.state === 'late' ? 'step' : undefined}>
            <span className="lz-track-mark" aria-hidden="true">
              {step.state === 'done' ? <Icon name="check" /> : step.state === 'late' ? <Icon name="alert" /> : <bdi className="lz-num">{formatNumber(index + 1, reader)}</bdi>}
            </span>
            <span>
              {step.label}
              {/* Late is a fault, so everybody reads it. */}
              {step.state === 'late' ? <span className="lz-track-word"> ({words.late})</span> : words[step.state] ? <span className="lz-sr"> ({words[step.state]})</span> : null}
              {step.date ? <span className="lz-muted">{step.date}</span> : null}
            </span>
          </li>
        ))}
      </ol>
    </div>
  );
}
