export interface Pulled {
  /** How far, in pixels, with what was scrolled meanwhile. */
  dx: number;
  dy: number;
  x: number;
  y: number;
}
export interface PullListener<T> {
  /** What is taken at this element, or null when nothing there can be moved. */
  take: (target: Element) => T | null;
  onPull: (taken: T, by: Pulled) => void;
  onEnd: (taken: T, isDropped: boolean) => void;
}

/** As on the Kanban board: a mouse that shakes still presses, and a finger has to rest, because one that moves at once scrolls. */
const MOUSE_PX = 4;
const FINGER_PX = 10;
const REST_MS = 350;
const EDGE_PX = 40;
const FASTEST_PX = 14;

/** Lets something in a box that scrolls sideways be pulled with a mouse, a pen or a finger. What was taken must stay in the page until the end. Returns what ends it. */
export function pullIn<T>(box: HTMLElement, { take, onPull, onEnd }: PullListener<T>): () => void {
  let held: { taken: T; pointer: number; isTouch: boolean; isMoving: boolean; from: { x: number; y: number }; left: number; top: number } | null = null;
  let at = { x: 0, y: 0 };
  let rest: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;

  const tell = () => {
    const { taken, from, left, top } = held!;
    onPull(taken, { ...at, dx: at.x - from.x + box.scrollLeft - left, dy: at.y - from.y + box.scrollTop - top });
  };
  const scroll = () => {
    if (!held?.isMoving) return;
    const { left, right } = box.getBoundingClientRect();
    const share = (depth: number) => Math.max(0, Math.min(1, depth / EDGE_PX));
    const by = Math.round((share(at.x - (right - EDGE_PX)) - share(left + EDGE_PX - at.x)) * FASTEST_PX);
    if (by) {
      const before = box.scrollLeft;
      box.scrollLeft += by;
      if (box.scrollLeft !== before) tell();
    }
    frame = requestAnimationFrame(scroll);
  };
  const start = () => {
    held!.isMoving = true;
    getSelection()?.removeAllRanges();
    tell();
    frame = requestAnimationFrame(scroll);
  };
  const stop = (isDropped: boolean) => {
    clearTimeout(rest);
    cancelAnimationFrame(frame);
    const was = held;
    held = null;
    if (!was?.isMoving) return;
    /* The press that ends it opens nothing. */
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 0);
    onEnd(was.taken, isDropped);
  };

  const all = new AbortController();
  const { signal } = all;
  box.addEventListener('pointerdown', event => {
    if (held || event.button !== 0 || !event.isPrimary || !(event.target instanceof Element)) return;
    const taken = take(event.target);
    if (!taken) return;
    const isTouch = event.pointerType === 'touch';
    at = { x: event.clientX, y: event.clientY };
    held = { taken, pointer: event.pointerId, isTouch, isMoving: false, from: at, left: box.scrollLeft, top: box.scrollTop };
    if (isTouch) rest = setTimeout(start, REST_MS);
  }, { signal });
  addEventListener('pointermove', event => {
    if (!held || event.pointerId !== held.pointer) return;
    at = { x: event.clientX, y: event.clientY };
    if (held.isMoving) {
      tell();
      return;
    }
    const far = Math.hypot(at.x - held.from.x, at.y - held.from.y);
    if (!held.isTouch && far > MOUSE_PX) start();
    else if (held.isTouch && far > FINGER_PX) stop(false);
  }, { signal });
  addEventListener('pointerup', event => {
    if (event.pointerId === held?.pointer) stop(true);
  }, { signal });
  addEventListener('pointercancel', event => {
    if (event.pointerId === held?.pointer) stop(false);
  }, { signal });
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !held?.isMoving) return;
    event.preventDefault();
    event.stopPropagation();
    stop(false);
  }, { signal, capture: true });
  /* While the page still glides the browser keeps every touch for itself. */
  box.addEventListener('touchstart', event => {
    if (!event.cancelable) stop(false);
  }, { signal, passive: false });
  box.addEventListener('touchmove', event => {
    if (held?.isMoving) event.preventDefault();
  }, { signal, passive: false });
  for (const kind of ['dragstart', 'contextmenu', 'selectstart']) box.addEventListener(kind, event => {
    if (held) event.preventDefault();
  }, { signal });
  return () => {
    stop(false);
    all.abort();
  };
}
