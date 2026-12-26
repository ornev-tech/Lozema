import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { fit, pull, toggle, type Limits } from './sizes';

/** How the panels stand. Keep it as JSON, for example with the settings of the person. */
export interface SplitLayout {
  /** The share of each panel in percent, by its id. A closed one has 0. */
  sizes: Record<string, number>;
  /** The closed panels, with the share that each one opens with. */
  closed: Record<string, number>;
}
export interface SplitRules {
  id: string;
  size?: number | undefined;
  min?: number | undefined;
  max?: number | undefined;
  collapsible?: boolean | undefined;
  collapsed?: boolean | undefined;
}

const LEAST = 96;
const isShare = (value: unknown): value is number => typeof value === 'number' && value >= 0 && value <= 100;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null;

/** Kept layouts can be old: a panel may be new, gone or no longer closable. Then the page starts as it was planned. */
const isFor = (panels: readonly SplitRules[], value: unknown): value is SplitLayout => {
  if (!isRecord(value) || !isRecord(value['sizes']) || !isRecord(value['closed'])) return false;
  const { sizes, closed } = value;
  return Object.keys(sizes).length === panels.length
    && panels.every(({ id, collapsible }) => isShare(sizes[id]) && (sizes[id] > 0 || (collapsible && isShare(closed[id]))))
    && panels.some(({ id }) => sizes[id] !== 0);
};
const read = (name: string): unknown => {
  try {
    return JSON.parse(localStorage.getItem(name) ?? 'null');
  } catch {
    return null;
  }
};
const planned = (panels: readonly SplitRules[]): SplitLayout => {
  const given = panels.reduce((sum, { size }) => sum + (size ?? 0), 0);
  const open = Math.max(0, 100 - given) / Math.max(1, panels.filter(({ size }) => size === undefined).length) || 1;
  const wanted = panels.map(({ size }) => size ?? open);
  const all = wanted.reduce((sum, one) => sum + one, 0);
  let shares = wanted.map(one => (one / all) * 100);
  const closed: Record<string, number> = {};
  for (const [at, { id, collapsed }] of panels.entries()) {
    if (!collapsed) continue;
    closed[id] = shares[at]!;
    shares = toggle(shares, at, neighbour(at, panels.length), 0);
  }
  return { sizes: Object.fromEntries(panels.map(({ id }, at) => [id, shares[at]!])), closed };
};
/** The panel across the bar that closes this one. */
const neighbour = (at: number, count: number) => (at < count - 1 ? at + 1 : at - 1);

export const useSplit = (panels: readonly SplitRules[], { saveAs, layout, onLayout }: { saveAs: string | undefined; layout: SplitLayout | undefined; onLayout: ((layout: SplitLayout) => void) | undefined }) => {
  const [kept, setKept] = useState<SplitLayout>(() => (isFor(panels, layout) ? layout : planned(panels)));
  /* The room for all panels together, in pixels, without the bars. 0 before it was measured. */
  const [room, setRoom] = useState(0);
  const name = saveAs && `lozema-split-${saveAs}`;
  const now = isFor(panels, kept) ? kept : planned(panels);

  /* Only in the browser, before the first picture: the server does not know what this browser keeps. */
  const first = useRef(panels);
  useLayoutEffect(() => {
    const saved = name ? read(name) : null;
    if (isFor(first.current, saved)) setKept(saved);
  }, [name]);
  /* What happened last, for the end of a pull. */
  const latest = useRef(now);
  useEffect(() => {
    latest.current = now;
  });

  const limits = panels.map(({ id, min = LEAST, max = Number.POSITIVE_INFINITY }): Limits => ({ min, max: Math.max(min, max), isClosed: now.sizes[id] === 0 }));
  const canClose = panels.map(one => one.collapsible === true);
  const shares = fit(panels.map(({ id }) => now.sizes[id]!), limits, room);

  const layoutOf = (next: readonly number[], from: SplitLayout): SplitLayout => ({
    sizes: Object.fromEntries(panels.map(({ id }, at) => [id, next[at]!])),
    closed: Object.fromEntries(panels.flatMap(({ id }, at) => (next[at] === 0 ? [[id, from.sizes[id] || from.closed[id] || 100 / panels.length]] : []))),
  });
  /** Keeps the layout beyond this page. During a pull that waits for its end. */
  const keep = (next: SplitLayout) => {
    try {
      if (name) localStorage.setItem(name, JSON.stringify(next));
    } catch { /* a full or closed store: the layout holds until the page is left */ }
    onLayout?.(next);
  };
  const show = (next: SplitLayout) => {
    latest.current = next;
    setKept(next);
  };
  const change = (next: SplitLayout) => {
    show(next);
    keep(next);
  };
  return {
    shares,
    limits,
    room,
    setRoom,
    layout: now,
    /** From this start to that share of the panel before the bar. */
    pullTo: (start: { shares: readonly number[]; layout: SplitLayout }, bar: number, to: number) => show(layoutOf(pull(start.shares, limits, canClose, bar, to, room), start.layout)),
    show,
    keepLatest: () => keep(latest.current),
    setShare: (bar: number, to: number) => change(layoutOf(pull(shares, limits, canClose.map(() => false), bar, to, room), now)),
    toggle: (at: number) => {
      const next = toggle(shares, at, neighbour(at, panels.length), now.closed[panels[at]!.id] ?? 0);
      /* The last panel that is open stays. */
      if (next.some(share => share > 0)) change(layoutOf(next, now));
    },
    reset: () => change(planned(panels)),
  };
};
