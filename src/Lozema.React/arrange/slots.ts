export interface Box {
  x: number;
  y: number;
}

/** The ids with one of them at another place. */
export const moved = (ids: readonly string[], id: string, to: number): string[] => {
  const rest = ids.filter(other => other !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
};

/** The place whose middle is nearest. The places are measured once, before anything moves: otherwise things of different sizes would jump to and fro under the pointer. */
export const nearest = (slots: readonly Box[], at: Box): number => {
  let best = 0;
  const far = ({ x, y }: Box) => (x - at.x) ** 2 + (y - at.y) ** 2;
  for (const [index, slot] of slots.entries()) if (far(slot) < far(slots[best]!)) best = index;
  return best;
};

/** Where an item goes that wants to stand at `to`: things that stay in place are passed over. Null when there is no such place. */
export const freePlace = (isFixed: readonly boolean[], from: number, to: number): number | null => {
  if (to === from || to < 0) return null;
  const at = to > from ? isFixed.indexOf(false, to) : isFixed.lastIndexOf(false, to);
  return at < 0 ? null : at;
};

/** The new order with everything that is fixed in its old place. */
export const arranged = <Item extends { id: string; fixed?: boolean | undefined }>(items: readonly Item[], id: string, to: number): string[] => {
  const free = items.filter(item => !item.fixed).map(item => item.id);
  const wanted = items.slice(0, to + 1).filter(item => !item.fixed).length - 1;
  const order = moved(free, id, Math.max(0, wanted));
  return items.map(item => (item.fixed ? item.id : order.shift()!));
};
