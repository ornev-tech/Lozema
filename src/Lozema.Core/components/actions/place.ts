/** Which side of its button something opens on. Start and end follow the direction, so in Arabic the end is on the left. */
export type Side = 'block-end' | 'block-start' | 'inline-end' | 'inline-start';

interface Box {
  left: number;
  right: number;
  top: number;
  bottom: number;
}
interface Size {
  width: number;
  height: number;
}

/** The smallest distance to the edge of the window. */
const EDGE = 8;
const GAP = 4;
const within = (value: number, size: number, room: number) => Math.max(EDGE, Math.min(value, room - size - EDGE));

/** Where something of this size goes beside its button: on the wished side, on the other one when there is no room, and always inside the window. */
export const position = (anchor: Box, size: Size, view: Size, side: Side, rtl: boolean): { left: number; top: number } => {
  const { width, height } = size;
  if (side === 'inline-end' || side === 'inline-start') {
    const toRight = (side === 'inline-end') !== rtl;
    const [onRight, onLeft] = [anchor.right, anchor.left - width];
    const fitsRight = onRight + width <= view.width - EDGE;
    const fitsLeft = onLeft >= EDGE;
    const left = toRight ? (fitsRight || !fitsLeft ? onRight : onLeft) : fitsLeft || !fitsRight ? onLeft : onRight;
    return { left: within(left, width, view.width), top: within(anchor.top - GAP, height, view.height) };
  }
  const [atLeft, atRight] = [anchor.left, anchor.right - width];
  const wished = rtl ? atRight : atLeft;
  const other = rtl ? atLeft : atRight;
  const fits = wished >= EDGE && wished + width <= view.width - EDGE;
  const [below, above] = [anchor.bottom + GAP, anchor.top - height - GAP];
  const fitsBelow = below + height <= view.height - EDGE;
  const fitsAbove = above >= EDGE;
  const top = side === 'block-end' ? (fitsBelow || !fitsAbove ? below : above) : fitsAbove || !fitsBelow ? above : below;
  return { left: within(fits ? wished : other, width, view.width), top: within(top, height, view.height) };
};

/** Puts an open popover beside its button. Call it again when the page scrolls. */
export const place = (popover: HTMLElement, anchor: Element, side: Side = 'block-end'): void => {
  const view = { width: document.documentElement.clientWidth, height: window.innerHeight };
  const size = { width: popover.offsetWidth, height: popover.offsetHeight };
  const { left, top } = position(anchor.getBoundingClientRect(), size, view, side, getComputedStyle(anchor).direction === 'rtl');
  popover.style.setProperty('left', `${left}px`);
  popover.style.setProperty('top', `${top}px`);
};
