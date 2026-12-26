/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Button } from '../actions/Button';
import { Icon } from '../shared/Icon';
import { useReader, useTexts } from '../shared/reader';
import { classes } from '../shared/styles';
import { withNumbers } from '../shared/withNumbers';

export interface WizardStep {
  id: string;
  title: string;
  /** Stays on the page while another step is open, so going back keeps what was entered. */
  content: ReactNode;
  hasError?: boolean | undefined;
  /** Shows a button that passes over this step. */
  canSkip?: boolean | undefined;
}
export interface WizardProps {
  /** Names the whole task. */
  label: string;
  steps: readonly WizardStep[];
  current: number;
  onStep: (index: number) => void;
  /** Checks the step before the next one. `false` stays. With a promise the button waits for it. */
  onNext?: ((index: number) => boolean | Promise<boolean>) | undefined;
  onFinish: () => unknown;
  finishText?: string | undefined;
  /** The steps stand below each other beside the content, for more than five of them. On a phone they look the same as before. */
  vertical?: boolean | undefined;
}

/** A long task in steps. Steps that were done can be opened again. */
export function Wizard({ label, steps, current, onStep, onNext, onFinish, finishText, vertical = false }: WizardProps) {
  const texts = useTexts();
  const reader = useReader();
  const id = useId();
  const title = useRef<HTMLHeadingElement>(null);
  const shown = useRef(current);
  const [reached, setReached] = useState(current);
  const [isWaiting, setWaiting] = useState(false);
  const furthest = Math.max(reached, current);
  useEffect(() => {
    if (shown.current === current) return;
    shown.current = current;
    title.current?.focus();
  }, [current]);
  const step = steps[current];
  if (!step) return null;
  const isLast = current === steps.length - 1;
  const position = withNumbers(reader, texts.stepOf, current + 1, steps.length);
  const go = (index: number) => {
    setReached(Math.max(furthest, index));
    onStep(index);
  };
  const forward = async () => {
    if (isWaiting) return;
    setWaiting(true);
    try {
      if ((await (onNext?.(current) ?? true)) === false) return;
      if (isLast) await onFinish();
      else go(current + 1);
    } finally {
      setWaiting(false);
    }
  };
  return (
    <form
      className={classes('lz-wizard', vertical && 'lz-wizard-side')}
      aria-label={label}
      noValidate
      onSubmit={event => {
        event.preventDefault();
        event.stopPropagation();
        void forward();
      }}
    >
      <ol className="lz-steps">
        {steps.map((item, index) => {
          const isDone = index < furthest && index !== current;
          const content = (
            <>
              <span className="lz-step-mark" aria-hidden="true">
                {item.hasError ? <Icon name="stop" /> : isDone ? <Icon name="check" /> : <bdi className="lz-num">{formatNumber(index + 1, reader)}</bdi>}
              </span>
              <span>{item.title}</span>
              {item.hasError || isDone ? <span className="lz-sr">({item.hasError ? texts.stepWrong : texts.stepDone})</span> : null}
            </>
          );
          return (
            <li key={item.id} aria-current={index === current ? 'step' : undefined} className={classes(isDone && 'lz-step-done', item.hasError && 'lz-step-wrong') || undefined}>
              {index <= furthest && index !== current ? <button type="button" onClick={() => go(index)}>{content}</button> : <span>{content}</span>}
            </li>
          );
        })}
      </ol>
      <p className="lz-soft lz-step-of">{position}</p>
      <h2 ref={title} id={id} tabIndex={-1}>
        <span className="lz-sr">{position}: </span>
        {step.title}
      </h2>
      {steps.map((item, index) => (
        <div key={item.id} hidden={index !== current}>
          {item.content}
        </div>
      ))}
      <div className="lz-wizard-foot">
        <Button variant="main" type="submit" busy={isWaiting}>
          {isLast ? (finishText ?? texts.finish) : texts.next}
        </Button>
        {step.canSkip && !isLast ? <Button onClick={() => go(current + 1)}>{texts.skip}</Button> : null}
        {current > 0 ? <Button variant="quiet" onClick={() => go(current - 1)}>{texts.back}</Button> : null}
      </div>
    </form>
  );
}
