/** @jsxImportSource react */
import { arrowStep, formatNumber, isRtl, place, type Side } from '@lozema/core';
import { useEffectEvent, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { announce, Button, useReader } from '../index';
import { Modal } from '../overlays/Modal';
import { useWords } from './words';

export interface TourStep {
  id: string;
  /** A selector of what is explained, such as `#search`. Without it, or when nothing is there, the words stand in the middle. */
  target?: string | undefined;
  title: string;
  text: ReactNode;
  /** Where the words stand beside it. Another side when there is no room. */
  side?: Side | undefined;
}
export interface ProductTourProps {
  open: boolean;
  /** In their order. Three to five are read, more are skipped. */
  steps: readonly TourStep[];
  /** Runs before a step is shown, for example to open the tab where it stands. */
  onStep?: ((id: string) => void) | undefined;
  /** `isDone` tells whether all was seen or it was skipped. Set `open` to false. */
  onClose: (isDone: boolean) => void;
}
/** The room between what is explained and the edge of the light on it. */
const AROUND = 6;
/** Below this width the words take the whole width at the bottom or the top. */
const PHONE = 600;

/** Shows people around in a page: one thing after the other in the light, with a few words beside it. */
export function ProductTour({ open, ...props }: ProductTourProps) {
  return open && props.steps.length ? <OpenTour {...props} /> : null;
}

interface Light {
  start: number;
  top: number;
  width: number;
  height: number;
}
function OpenTour({ steps, onStep, onClose }: Omit<ProductTourProps, 'open'>) {
  const reader = useReader();
  const words = useWords();
  const id = useId();
  const [at, setAt] = useState(0);
  const [light, setLight] = useState<Light | null>(null);
  const hole = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const text = useRef<HTMLDivElement>(null);
  const next = useRef<HTMLButtonElement>(null);
  const step = steps[at] ?? steps.at(-1)!;
  const isLast = at >= steps.length - 1;
  const targetOf = () => (step.target ? document.querySelector(step.target) : null);

  const measure = useEffectEvent(() => {
    const box = targetOf()?.getBoundingClientRect();
    const isSeen = box !== undefined && box.width > 0 && box.height > 0;
    const wide = document.documentElement.clientWidth;
    const now = isSeen ? { start: (isRtl(document.documentElement) ? wide - box.right : box.left) - AROUND, top: box.top - AROUND, width: box.width + 2 * AROUND, height: box.height + 2 * AROUND } : null;
    setLight(before => (JSON.stringify(before) === JSON.stringify(now) ? before : now));
  });
  const tell = useEffectEvent((index: number) => {
    onStep?.(step.id);
    /* The dialog reads its first step by itself. */
    if (index > 0 || panel.current?.dataset.told) announce(`${step.title}. ${text.current?.textContent ?? ''}`);
    if (panel.current) panel.current.dataset.told = 'yes';
    targetOf()?.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
  });
  useLayoutEffect(() => {
    tell(at);
    const again = () => measure();
    /* What is explained may come a moment later, or move while the page still loads. */
    const changes = new MutationObserver(again);
    changes.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'hidden', 'open'] });
    /* It also answers once at the start, before anything is painted. */
    const sizes = new ResizeObserver(again);
    sizes.observe(document.body);
    window.addEventListener('scroll', again, true);
    window.addEventListener('resize', again);
    return () => {
      changes.disconnect();
      sizes.disconnect();
      window.removeEventListener('scroll', again, true);
      window.removeEventListener('resize', again);
    };
  }, [at]);
  useLayoutEffect(() => {
    const [lit, card] = [hole.current, panel.current];
    if (!card) return;
    card.classList.remove('lz-tour-above');
    if (light && lit && window.innerWidth >= PHONE) {
      place(card, lit, step.side);
      return;
    }
    card.style.removeProperty('left');
    card.style.removeProperty('top');
    if (lit) card.classList.toggle('lz-tour-above', lit.getBoundingClientRect().bottom > card.getBoundingClientRect().top);
  }, [light, step]);

  const go = (to: number) => {
    if (to >= steps.length) {
      onClose(true);
      return;
    }
    setAt(Math.max(0, to));
    /* The button that leads back is gone at the first step. */
    next.current?.focus();
  };
  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    const by = arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    if (!by || at + by < 0 || at + by >= steps.length) return;
    event.preventDefault();
    go(at + by);
  };
  return (
    <Modal className={light ? 'lz-tour' : 'lz-tour lz-tour-dark'} titleId={`${id}title`} onAsk={() => onClose(false)}>
      {light ? <div ref={hole} className="lz-tour-light" style={{ '--lz-min': `${light.start}px`, '--lz-row': `${light.top}px`, '--lz-width': `${light.width}px`, '--lz-height': `${light.height}px` }} /> : null}
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- the arrow keys are a shorter way to what the buttons do */}
      <div ref={panel} className={light ? 'lz-tour-words' : 'lz-tour-words lz-tour-middle'} onKeyDown={onKeyDown}>
        <h2 id={`${id}title`}>{step.title}</h2>
        <div ref={text}>{step.text}</div>
        <div className="lz-tour-foot">
          <span className="lz-muted lz-num">{words.place.replace('#', formatNumber(Math.min(at, steps.length - 1) + 1, reader)).replace('*', formatNumber(steps.length, reader))}</span>
          {isLast ? null : <Button size="sm" variant="quiet" onClick={() => onClose(false)}>{words.skip}</Button>}
          {at > 0 ? <Button size="sm" onClick={() => go(at - 1)}>{words.back}</Button> : null}
          <Button ref={next} data-first="" size="sm" variant="main" onClick={() => go(at + 1)}>{isLast ? words.done : words.next}</Button>
        </div>
      </div>
    </Modal>
  );
}
