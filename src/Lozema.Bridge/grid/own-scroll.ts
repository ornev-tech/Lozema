import type { Grid } from './grid.ts';

/**
 * Each time that its rows move sideways, the grid writes the place where they already are back to them. In Safari's engine that ends the movement of the
 * browser, so a press of an arrow key moved the list a few pixels only. A place that is the same is not written any more.
 */
export function keepScrolling(grid: Grid): () => void {
  const parts = grid.getContainerNode().querySelectorAll('.slick-viewport');
  const { get, set } = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft') as Required<PropertyDescriptor>;
  for (const part of parts) Object.defineProperty(part, 'scrollLeft', { configurable: true, get, set(left: number) { if (left !== get.call(this)) set.call(this, left); } });
  return () => { for (const part of parts) delete (part as { scrollLeft?: number }).scrollLeft; };
}
