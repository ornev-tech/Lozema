/** @jsxImportSource react */
import { useCallback, useId, useState } from 'react';
import { Button } from '../index';
import { classes } from '../shared/styles';
import { useWords } from './words';

export interface ShortTextProps {
  /** Plain text. Its line breaks are kept. */
  text: string;
  /** How many lines show while it is closed. */
  lines?: 1 | 2 | 3 | 4 | 5 | 6 | undefined;
  defaultOpen?: boolean | undefined;
  onOpenChange?: ((open: boolean) => void) | undefined;
}

/* Measured closed, also while it is open: in a wider place the whole text may fit, and then nothing is left to close. */
const isCut = (element: HTMLElement, isOpen: boolean) => {
  element.classList.add('lz-short');
  const isLonger = element.scrollHeight > element.clientHeight + 1;
  element.classList.toggle('lz-short', !isOpen);
  return isLonger;
};

/** Long text, cut after some lines and opened in place. The button is only there when something is cut. */
export function ShortText({ text, lines = 3, defaultOpen = false, onOpenChange }: ShortTextProps) {
  const words = useWords();
  const id = useId();
  const [isOpen, setOpen] = useState(defaultOpen);
  const [isLong, setLong] = useState(defaultOpen);
  const watch = useCallback((element: HTMLParagraphElement) => {
    let frame = 0;
    let width = -1;
    const measure = () => setLong(isCut(element, isOpen));
    const observer = new ResizeObserver(() => {
      if (element.clientWidth === width) return;
      width = element.clientWidth;
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(measure);
    });
    observer.observe(element);
    document.fonts.addEventListener('loadingdone', measure);
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      document.fonts.removeEventListener('loadingdone', measure);
    };
  }, [isOpen]);
  return (
    <div className="lz-short-text">
      {/* Another text is another paragraph, which is measured anew. */}
      <p key={`${lines} ${text}`} ref={watch} id={id} dir="auto" className={classes(`lz-short-${lines}`, !isOpen && 'lz-short')}>{text}</p>
      {isLong ? (
        <Button variant="quiet" size="sm" aria-expanded={isOpen} aria-controls={id} onClick={() => {
          setOpen(!isOpen);
          onOpenChange?.(!isOpen);
        }}>{isOpen ? words.less : words.more}</Button>
      ) : null}
    </div>
  );
}
