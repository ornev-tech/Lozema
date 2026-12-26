import { useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';

/* What fits on A4 and Letter, upright, with room for a card around it. */
const PAPER_WIDTH = 640;

/** The width of the box around a picture, which is drawn for exactly that. */
export const useWidth = () => {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(600);
  useLayoutEffect(() => {
    const element = box.current;
    if (!element) return undefined;
    let isOnPaper = false;
    const measure = () => { if (!isOnPaper) setWidth(Math.max(200, element.clientWidth)); };
    /* The size of the paper is not known here. The picture is drawn narrow, so that its words stay readable, and the styles fit it to its place. */
    const toPaper = () => {
      isOnPaper = true;
      flushSync(() => setWidth(now => Math.min(Math.max(now, PAPER_WIDTH * 0.75), PAPER_WIDTH)));
    };
    const fromPaper = () => {
      isOnPaper = false;
      measure();
    };
    measure();
    const watcher = new ResizeObserver(measure);
    watcher.observe(element);
    window.addEventListener('beforeprint', toPaper);
    window.addEventListener('afterprint', fromPaper);
    return () => {
      watcher.disconnect();
      window.removeEventListener('beforeprint', toPaper);
      window.removeEventListener('afterprint', fromPaper);
    };
  }, []);
  return { box, width };
};
