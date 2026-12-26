/* The sums of a splitter. Shares are percent of the room for all panels; limits are pixels. */
export interface Limits {
  min: number;
  max: number;
  /** Its share is 0, whatever its limits say. */
  isClosed: boolean;
}

const sumOf = (list: readonly number[]) => list.reduce((sum, one) => sum + one, 0);
const between = (value: number, min: number, max: number) => Math.max(min, Math.min(max, value));

/** The shares inside their limits, at this width. What one panel cannot take goes to the others, in their proportion. */
export const fit = (shares: readonly number[], limits: readonly Limits[], room: number): number[] => {
  const wanted = shares.map((share, at) => (limits[at]!.isClosed ? 0 : Math.max(share, 0.01)));
  const open = wanted.filter(Boolean).length;
  if (!open || room <= 0) return [...wanted];
  const fixed = new Map<number, number>(limits.flatMap((one, at) => (one.isClosed ? [[at, 0] as const] : [])));
  for (let round = 0; round < shares.length; round++) {
    const free = wanted.map((_, at) => at).filter(at => !fixed.has(at));
    const [left, all] = [room - sumOf([...fixed.values()]), sumOf(free.map(at => wanted[at]!))];
    const sized = free.map(at => ({ at, size: (wanted[at]! / all) * left }));
    const off = sized.map(({ at, size }) => ({ at, size, inside: between(size, limits[at]!.min, limits[at]!.max) })).filter(one => Math.abs(one.inside - one.size) > 0.01);
    if (!off.length || off.length === free.length) {
      for (const { at, size } of sized) fixed.set(at, size);
      break;
    }
    /* First the ones that are wrong in the direction that weighs more, or two limits could push against each other. */
    const isShort = sumOf(off.map(one => one.inside - one.size)) > 0;
    for (const one of off) if ((one.inside > one.size) === isShort) fixed.set(one.at, one.inside);
  }
  return wanted.map((_, at) => (Math.max(0, fixed.get(at) ?? 0) / room) * 100);
};

/** How small and how large the panel before a bar can get, as shares, while the one after it stays inside its own limits. */
export const rangeOf = (shares: readonly number[], limits: readonly Limits[], bar: number, room: number) => {
  const both = ((shares[bar]! + shares[bar + 1]!) / 100) * room;
  const [before, after] = [limits[bar]!, limits[bar + 1]!];
  const low = Math.min(both, Math.max(before.min, both - after.max));
  const high = Math.max(low, Math.min(both, before.max, both - after.min));
  return { low: (low / room) * 100, high: (high / room) * 100 };
};

/** Moves the bar after the panel `bar`. Only its two neighbours change. */
export const move = (shares: readonly number[], limits: readonly Limits[], bar: number, to: number, room: number): number[] => {
  const { low, high } = rangeOf(shares, limits, bar, room);
  const both = shares[bar]! + shares[bar + 1]!;
  const before = between(to, low, high);
  return shares.map((share, at) => (at === bar ? before : at === bar + 1 ? both - before : share));
};

/** Closes a panel, or opens it again. Its room goes to the neighbour, or comes from there. */
export const toggle = (shares: readonly number[], panel: number, neighbour: number, size: number): number[] => {
  const [own, other] = [shares[panel]!, shares[neighbour]!];
  const next = own > 0 ? 0 : Math.min(size, own + other);
  return shares.map((share, at) => (at === panel ? next : at === neighbour ? own + other - next : share));
};

/** Where a bar that is pulled comes to rest. A panel that may close does so once it is pulled under half of its least size, and a closed one opens the same way. */
export const pull = (shares: readonly number[], limits: readonly Limits[], canClose: readonly boolean[], bar: number, to: number, room: number): number[] => {
  const both = shares[bar]! + shares[bar + 1]!;
  const edge = (at: number) => (canClose[at] ? (Math.max(limits[at]!.min, 32) / 2 / room) * 100 : Number.NEGATIVE_INFINITY);
  const ended = (before: number) => shares.map((share, at) => (at === bar ? before : at === bar + 1 ? both - before : share));
  if (to < edge(bar)) return ended(0);
  if (both - to < edge(bar + 1)) return ended(both);
  return move(shares, limits, bar, to, room);
};
