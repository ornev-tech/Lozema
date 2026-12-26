import { nearest, type Box } from './slots';

export interface DragListener {
  mayDrag: (id: string) => boolean;
  onStart: (id: string) => void;
  /** The place under the pointer, whenever it changes. */
  onOver: (at: number) => void;
  onEnd: (isDropped: boolean) => void;
}

/** A mouse that shakes a little still presses. A finger has to rest, because a finger that moves at once scrolls. As on the Kanban board. */
const MOUSE_PX = 6;
const FINGER_PX = 10;
const REST_MS = 350;
const EDGE_PX = 56;
const FASTEST_PX = 18;
const CONTROLS = 'input, textarea, select, a, button:not([data-grip]), [role="menu"], [popover]';

const scrollerOf = (element: HTMLElement): Element => {
  for (let one = element.parentElement; one; one = one.parentElement) if (/auto|scroll/.test(getComputedStyle(one).overflowY) && one.scrollHeight > one.clientHeight) return one;
  return document.scrollingElement!;
};

/** Lets the items of a list be dragged with a mouse, a pen or a finger. The elements carry `data-item`. Returns what ends it. */
export function dragItems(list: HTMLElement, { mayDrag, onStart, onOver, onEnd }: DragListener): () => void {
  let held: { id: string; item: HTMLElement; from: Box; pointer: number; isTouch: boolean; ghost?: HTMLElement; grip: Box; slots: Box[]; scroller: Element } | null = null;
  let at: Box = { x: 0, y: 0 };
  let rest: ReturnType<typeof setTimeout> | undefined;
  let frame = 0;
  let over = -1;

  const follow = () => {
    const { ghost, grip, slots } = held!;
    ghost!.style.setProperty('translate', `${at.x - grip.x}px ${at.y - grip.y}px`);
    /* The places move with the list while the page scrolls. */
    const { left, top } = list.getBoundingClientRect();
    const { width, height } = ghost!.getBoundingClientRect();
    const next = nearest(slots, { x: at.x - grip.x + width / 2 - left, y: at.y - grip.y + height / 2 - top });
    if (next !== over) {
      over = next;
      onOver(next);
    }
  };
  const scroll = () => {
    if (!held?.ghost) return;
    const { scroller } = held;
    const { top, bottom } = scroller === document.scrollingElement ? { top: 0, bottom: innerHeight } : scroller.getBoundingClientRect();
    const share = (depth: number) => Math.max(0, Math.min(1, depth / EDGE_PX));
    const by = Math.round((share(at.y - (bottom - EDGE_PX)) - share(top + EDGE_PX - at.y)) * FASTEST_PX);
    if (by) {
      scroller.scrollBy(0, by);
      follow();
    }
    frame = requestAnimationFrame(scroll);
  };
  const start = () => {
    const { item, id, from } = held!;
    const own = list.getBoundingClientRect();
    held!.slots = [...list.querySelectorAll<HTMLElement>(':scope > [data-item]')].map(one => {
      const { left, top, width, height } = one.getBoundingClientRect();
      return { x: left - own.left + width / 2, y: top - own.top + height / 2 };
    });
    const { left, top, width } = item.getBoundingClientRect();
    held!.grip = { x: from.x - left, y: from.y - top };
    const ghost = item.cloneNode(true) as HTMLElement;
    for (const one of [ghost, ...ghost.querySelectorAll('[id]')]) one.removeAttribute('id');
    ghost.removeAttribute('data-item');
    /* In the layer above everything, so that no box cuts it off. */
    ghost.popover = 'manual';
    ghost.classList.add('lz-arrange-ghost');
    ghost.setAttribute('aria-hidden', 'true');
    ghost.inert = true;
    ghost.style.setProperty('inline-size', `${width}px`);
    list.append(ghost);
    ghost.showPopover();
    held!.ghost = ghost;
    over = -1;
    getSelection()?.removeAllRanges();
    onStart(id);
    follow();
    frame = requestAnimationFrame(scroll);
  };
  const stop = (isDropped: boolean) => {
    clearTimeout(rest);
    cancelAnimationFrame(frame);
    const was = held;
    held = null;
    if (!was?.ghost) return;
    was.ghost.remove();
    /* The press that ends a drag opens nothing. */
    const swallow = (event: Event) => {
      event.preventDefault();
      event.stopPropagation();
    };
    addEventListener('click', swallow, { capture: true, once: true });
    setTimeout(() => removeEventListener('click', swallow, { capture: true }), 0);
    onEnd(isDropped);
  };

  const signal = new AbortController();
  const listen = { signal: signal.signal };
  list.addEventListener('pointerdown', event => {
    const target = event.target as Element;
    const item = target.closest<HTMLElement>('[data-item]');
    if (held || event.button !== 0 || !event.isPrimary || !item || item.parentElement !== list || target.closest(CONTROLS) || !mayDrag(item.dataset['item']!)) return;
    const isTouch = event.pointerType === 'touch';
    at = { x: event.clientX, y: event.clientY };
    held = { id: item.dataset['item']!, item, from: at, pointer: event.pointerId, isTouch, grip: at, slots: [], scroller: scrollerOf(list) };
    if (isTouch) rest = setTimeout(start, REST_MS);
  }, listen);
  addEventListener('pointermove', event => {
    if (!held || event.pointerId !== held.pointer) return;
    at = { x: event.clientX, y: event.clientY };
    if (held.ghost) {
      follow();
      return;
    }
    const far = Math.hypot(at.x - held.from.x, at.y - held.from.y);
    if (!held.isTouch && far > MOUSE_PX) start();
    else if (held.isTouch && far > FINGER_PX) stop(false);
  }, listen);
  addEventListener('pointerup', event => {
    if (event.pointerId === held?.pointer) stop(true);
  }, listen);
  addEventListener('pointercancel', event => {
    if (event.pointerId === held?.pointer) stop(false);
  }, listen);
  addEventListener('keydown', event => {
    if (event.key !== 'Escape' || !held?.ghost) return;
    event.preventDefault();
    event.stopPropagation();
    stop(false);
  }, { ...listen, capture: true });
  /* While the page still glides from the last swipe the browser keeps every touch for itself, and would take the item back at the first move. */
  list.addEventListener('touchstart', event => {
    if (!event.cancelable) stop(false);
  }, { ...listen, passive: false });
  /* Without these the browser scrolls under the item, drags a picture itself, opens its own menu or chooses text. */
  list.addEventListener('touchmove', event => {
    if (held?.ghost) event.preventDefault();
  }, { ...listen, passive: false });
  for (const kind of ['dragstart', 'contextmenu', 'selectstart']) list.addEventListener(kind, event => {
    if (held) event.preventDefault();
  }, listen);
  return () => {
    stop(false);
    signal.abort();
  };
}
