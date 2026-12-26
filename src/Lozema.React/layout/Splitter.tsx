/** @jsxImportSource react */
import { arrowStep, formatPercent, isRtl } from '@lozema/core';
import { Fragment, useId, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { IconButton, useReader } from '../index';
import { classes } from '../shared/styles';
import { rangeOf } from './sizes';
import { useSplit, type SplitLayout, type SplitRules } from './useSplit';
import { useWords } from './words';

export interface SplitPanel extends SplitRules {
  /** Its own name in this splitter. A kept layout finds the panel by it. */
  id: string;
  /** What stands in it: "Orders". The bar beside it and its button are named after it. */
  label: string;
  content: ReactNode;
  /** Its share at first, in percent. Panels without one share what is left. */
  size?: number | undefined;
  /** In pixels. */
  min?: number | undefined;
  /** In pixels. */
  max?: number | undefined;
  /** Gives its bar a button that closes the panel. What stands in it is kept. */
  collapsible?: boolean | undefined;
  /** Closed at first. */
  collapsed?: boolean | undefined;
}
export interface SplitterProps {
  /** Two or more, in the order of reading. */
  panels: readonly SplitPanel[];
  /** One panel above the other. Without it they stand side by side. */
  vertical?: boolean | undefined;
  /** In pixels. Without it the splitter fills the height of its place. */
  height?: number | undefined;
  /** The bars stand still, and their buttons are gone. The layout stays as it is. */
  disabled?: boolean | undefined;
  /** Keeps the layout in this browser under this name. */
  saveAs?: string | undefined;
  /** The layout at first, such as one that the server keeps. */
  layout?: SplitLayout | undefined;
  /** After each change that is complete: not while a bar is still moving. */
  onLayout?: ((layout: SplitLayout) => void) | undefined;
}
const STEP = 16;
const LARGE_STEP = 64;

/** Panels with bars between them that people move. A panel can hold another splitter. */
export function Splitter({ panels, vertical = false, height, disabled = false, saveAs, layout: given, onLayout }: SplitterProps) {
  const words = useWords();
  const reader = useReader();
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const { shares, limits, room, setRoom, layout, pullTo, show, keepLatest, setShare, toggle, reset } = useSplit(panels, { saveAs, layout: given, onLayout });
  const pulled = useRef<{ pointer: number; bar: number; at: number; hasMoved: boolean; shares: readonly number[]; layout: SplitLayout } | null>(null);
  const [moving, setMoving] = useState<number | null>(null);
  /* Panels that scroll must be reached by the keyboard. */
  const [scrolling, setScrolling] = useState('');
  /* Side by side, they need the room for their least sizes. Without it they stand one below the other, as on a phone. */
  const isStacked = !vertical && room > 0 && limits.reduce((sum, { min, isClosed }) => sum + (isClosed ? 0 : min), 0) > room;

  /* Panels below each other hide the bars. Their size still counts, or a place just wide enough without them would change back and forth for ever. */
  const barSize = useRef(0);

  useLayoutEffect(() => {
    const element = root.current!;
    const count = panels.length;
    const own = (kind: string) => [...element.children].filter((one): one is HTMLElement => one.classList.contains(kind));
    const measure = () => {
      barSize.current = own('lz-split-bar').reduce((sum, bar) => sum + (vertical ? bar.offsetHeight : bar.offsetWidth), 0) || barSize.current;
      setRoom((vertical ? element.clientHeight : element.clientWidth) - barSize.current);
      setScrolling(own('lz-split-panel').flatMap((panel, at) => (panel.scrollHeight > panel.clientHeight + 1 || panel.scrollWidth > panel.clientWidth + 1 ? [at] : [])).join(' '));
    };
    measure();
    const watch = new ResizeObserver(measure);
    for (const one of [element, ...own('lz-split-panel').slice(0, count)]) watch.observe(one);
    return () => watch.disconnect();
  }, [vertical, panels.length, setRoom]);

  const placeOf = (event: PointerEvent) => (vertical ? event.clientY : isRtl(root.current!) ? -event.clientX : event.clientX);
  const down = (event: PointerEvent<HTMLElement>, bar: number) => {
    if (disabled || event.button !== 0 || pulled.current) return;
    event.preventDefault();
    event.currentTarget.focus();
    event.currentTarget.setPointerCapture(event.pointerId);
    pulled.current = { pointer: event.pointerId, bar, at: placeOf(event), hasMoved: false, shares, layout };
    setMoving(bar);
  };
  const move = (event: PointerEvent<HTMLElement>) => {
    const from = pulled.current;
    if (!from || from.pointer !== event.pointerId) return;
    const by = placeOf(event) - from.at;
    if (!by && !from.hasMoved) return;
    from.hasMoved = true;
    pullTo(from, from.bar, from.shares[from.bar]! + (by / room) * 100);
  };
  const end = (isKept: boolean) => {
    const from = pulled.current;
    pulled.current = null;
    setMoving(null);
    if (!from?.hasMoved) return;
    if (isKept) keepLatest();
    else show(from.layout);
  };
  const keys = (event: KeyboardEvent<HTMLElement>, bar: number) => {
    if (event.key === 'Escape' && pulled.current) {
      event.stopPropagation();
      end(false);
      return;
    }
    if (disabled || event.altKey || event.ctrlKey || event.metaKey) return;
    const step = vertical ? { ArrowUp: -1, ArrowDown: 1 }[event.key] : arrowStep(event.key, isRtl(event.currentTarget) ? 'rtl' : 'ltr');
    const { low, high } = rangeOf(shares, limits, bar, room);
    const closable = [bar, bar + 1].find(at => panels[at]?.collapsible && barOf(at, panels.length) === bar);
    if (step) setShare(bar, shares[bar]! + ((step * (event.shiftKey ? LARGE_STEP : STEP)) / room) * 100);
    else if (event.key === 'Home') setShare(bar, low);
    else if (event.key === 'End') setShare(bar, high);
    else if (event.key === 'Enter' && closable !== undefined) toggle(closable);
    else return;
    event.preventDefault();
  };

  const barBetween = (bar: number) => {
    const { label } = panels[bar]!;
    const { low, high } = rangeOf(shares, limits, bar, Math.max(room, 1));
    const isClosed = limits[bar]!.isClosed;
    return (
      <div className={classes('lz-split-bar', moving === bar && 'lz-split-moving')}>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role -- a separator that moves takes the focus, and an hr cannot */}
        <div role="separator" tabIndex={disabled ? -1 : 0} aria-disabled={disabled || undefined}
          aria-orientation={vertical ? 'horizontal' : 'vertical'}
          aria-label={(vertical ? words.height : words.width).replace('#', label)}
          aria-controls={`${id}-${bar}`}
          aria-valuenow={Math.round(shares[bar]!)}
          aria-valuemin={isClosed ? 0 : Math.round(low)}
          aria-valuemax={Math.round(high)}
          aria-valuetext={isClosed ? words.isClosed : formatPercent(Math.round(shares[bar]!) / 100, reader)}
          onPointerDown={event => down(event, bar)}
          onPointerMove={move}
          onPointerUp={() => end(true)}
          onPointerCancel={() => end(false)}
          onDoubleClick={disabled ? undefined : reset}
          onKeyDown={event => keys(event, bar)}
        />
        {(disabled ? [] : [bar, bar + 1]).filter(at => panels[at]?.collapsible && barOf(at, panels.length) === bar).map(at => {
          const isShut = limits[at]!.isClosed;
          /* The arrow points where the bar will go. */
          const isBack = (at === bar) !== isShut;
          return <IconButton key={at} size="sm" icon={vertical ? (isBack ? 'up' : 'down') : isBack ? 'back' : 'next'} label={(isShut ? words.open : words.close).replace('#', panels[at]!.label)} aria-expanded={!isShut} aria-controls={`${id}-${at}`} onClick={() => toggle(at)} />;
        })}
      </div>
    );
  };
  return (
    <div ref={root} className={classes('lz-split', vertical && 'lz-split-vertical', isStacked && 'lz-split-stacked', moving !== null && 'lz-split-pulled')} style={height === undefined ? undefined : { '--lz-height': `${height}px` }}>
      {panels.map(({ id: key, label, content }, at) => {
        const isShut = limits[at]!.isClosed && !isStacked;
        return (
          <Fragment key={key}>
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex, jsx-a11y/prefer-tag-over-role -- a part that scrolls must be reached without a pointer, and a fieldset is for fields */}
            <div id={`${id}-${at}`} role="group" aria-label={label} className="lz-split-panel" hidden={isShut} tabIndex={scrolling.split(' ').includes(String(at)) ? 0 : undefined} style={{ '--lz-value': shares[at] || 1 }}><div>{content}</div></div>
            {at < panels.length - 1 ? barBetween(at) : null}
          </Fragment>
        );
      })}
    </div>
  );
}
/** The bar that closes a panel: the one after it, and for the last panel the one before. */
const barOf = (at: number, count: number) => Math.min(at, count - 2);
