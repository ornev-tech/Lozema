import { arrowStep, formatNumber, isRtl } from '@lozema/core';
import { useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import { useReader } from '../index';
import { moved, sized, type DialogSize, type Place } from './place';
import { useWords } from './words';

const STEP = 16;
const LARGE_STEP = 64;

const roomOf = () => ({ width: document.documentElement.clientWidth, height: document.documentElement.clientHeight });

/** Moves and resizes the dialog around an element, with the pointer and with the keyboard. */
export function usePlace(least: DialogSize | undefined, most: DialogSize | undefined) {
  const words = useWords();
  const reader = useReader();
  const [place, setPlace] = useState<Place | null>(null);
  const [said, setSaid] = useState('');
  const pulled = useRef<{ pointer: number; x: number; y: number; from: Place; before: Place | null } | null>(null);

  /* Always from what is seen: the window may be smaller than it was at the last move. */
  const measure = (element: Element): Place => {
    const { left, right, top, width, height } = element.closest('dialog')!.getBoundingClientRect();
    return { x: isRtl(element) ? roomOf().width - right : left, y: top, width, height, isSized: place?.isSized ?? false };
  };
  const change = (kind: 'move' | 'size', from: Place, by: { x: number; y: number }) => {
    const next = kind === 'move' ? moved(from, by, roomOf()) : sized(from, by, roomOf(), least, most);
    setPlace(next);
    return next;
  };
  const end = (isKept: boolean) => {
    if (pulled.current && !isKept) setPlace(pulled.current.before);
    pulled.current = null;
  };

  const handle = (kind: 'move' | 'size') => ({
    onPointerDown: (event: PointerEvent<HTMLElement>) => {
      if (event.button !== 0 || pulled.current) return;
      /* Safari gives a button no focus when it is pressed. */
      event.currentTarget.focus();
      event.currentTarget.setPointerCapture(event.pointerId);
      pulled.current = { pointer: event.pointerId, x: event.clientX, y: event.clientY, from: measure(event.currentTarget), before: place };
    },
    onPointerMove: (event: PointerEvent<HTMLElement>) => {
      const start = pulled.current;
      if (start?.pointer !== event.pointerId) return;
      const x = event.clientX - start.x;
      const y = event.clientY - start.y;
      if (x || y) change(kind, start.from, { x: isRtl(event.currentTarget) ? -x : x, y });
    },
    onPointerUp: () => end(true),
    onPointerCancel: () => end(false),
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const { currentTarget: element, key } = event;
      if (key === 'Escape' && pulled.current) {
        /* Only the pull ends, and the dialog stays open. */
        event.preventDefault();
        end(false);
        return;
      }
      if (event.altKey || event.ctrlKey || event.metaKey || pulled.current) return;
      if (key === 'Home' && kind === 'move') {
        event.preventDefault();
        setPlace(null);
        setSaid('');
        return;
      }
      const down = { ArrowUp: -1, ArrowDown: 1 }[key] ?? 0;
      const along = down ? 0 : arrowStep(key, isRtl(element) ? 'rtl' : 'ltr');
      if (!down && !along) return;
      event.preventDefault();
      const step = event.shiftKey ? LARGE_STEP : STEP;
      const next = change(kind, measure(element), { x: along * step, y: down * step });
      const [text, ...figures] = kind === 'move' ? [isRtl(element) ? words.isAtRight : words.isAtLeft, next.x, next.y] as const : [words.isSized, next.width, next.height] as const;
      setSaid(figures.reduce<string>((sum, figure) => sum.replace('#', formatNumber(Math.round(figure), reader)), text));
    },
  });

  const style = place ? {
    '--lz-x': `${place.x}px`, '--lz-y': `${place.y}px`, '--lz-wide': `${place.width}px`, '--lz-tall': `${place.height}px`,
    '--lz-high': place.isSized ? `${place.height}px` : undefined,
  } as CSSProperties : undefined;
  return { style, said, handle };
}
