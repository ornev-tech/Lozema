import type { Tone } from '../index';

export interface KanbanColumn {
  id: string;
  title: string;
  tone?: Tone | undefined;
  /** All cards of the column, when only some of them are loaded. */
  count?: number | undefined;
  /** The most cards that should stand here at once. The head says when it is reached or passed. */
  limit?: number | undefined;
  /** What counts for the limit, when that is not every card. */
  used?: number | undefined;
  /** At its limit the column takes no more cards. Without this it only warns. */
  isStrict?: boolean | undefined;
}
export interface KanbanLane {
  id: string;
  title: string;
  /** All cards of the lane, when only some of them are loaded. */
  count?: number | undefined;
}
/** A column, and with lanes the lane. A board without lanes has the lane "". */
export interface KanbanSpot {
  column: string;
  lane: string;
}
/** Where a card stands. `index` counts the other cards there only. */
export interface KanbanPlace extends KanbanSpot {
  index: number;
}
export interface KanbanMove {
  id: string;
  from: KanbanPlace;
  to: KanbanPlace;
  /** The card above and the one below in the new place. Null at an end. Better for a server than a number, because others move cards too. */
  after: string | null;
  before: string | null;
}
/** The folded columns and lanes by their ids. */
export interface KanbanFolded {
  columns: readonly string[];
  lanes: readonly string[];
}

export const keyOf = ({ column, lane }: KanbanSpot): string => JSON.stringify([column, lane]);
export const isSame = (one: KanbanSpot | null | undefined, other: KanbanSpot): boolean => one?.column === other.column && one.lane === other.lane;

/** The cards by their places, in the order of the list. */
export interface Spots {
  /** The ids that stand in one cell. */
  at: (spot: KanbanSpot) => readonly string[];
  of: (id: string) => KanbanPlace | null;
}
const NONE: readonly string[] = [];
export function spotsOf(cards: readonly (KanbanSpot & { id: string })[]): Spots {
  const cells = new Map<string, string[]>();
  const places = new Map<string, KanbanPlace>();
  for (const { id, column, lane } of cards) {
    const key = keyOf({ column, lane });
    const cell = cells.get(key) ?? [];
    if (!cell.length) cells.set(key, cell);
    places.set(id, { column, lane, index: cell.length });
    cell.push(id);
  }
  return { at: spot => cells.get(keyOf(spot)) ?? NONE, of: id => places.get(id) ?? null };
}

/** The whole move, or null when the card would stay where it is. */
export function moveTo(spots: Spots, id: string, to: KanbanPlace): KanbanMove | null {
  const from = spots.of(id);
  if (!from) return null;
  const others = spots.at(to).filter(one => one !== id);
  const index = Math.max(0, Math.min(to.index, others.length));
  if (isSame(from, to) && from.index === index) return null;
  return { id, from, to: { column: to.column, lane: to.lane, index }, after: others[index - 1] ?? null, before: others[index] ?? null };
}

/**
 * The list after a move, for a page that keeps its cards itself.
 * @param change What the new column and lane mean for the card: `(card, { to }) => ({ ...card, status: to.column })`.
 */
export function moveItem<Item>(items: readonly Item[], move: KanbanMove, idOf: (item: Item) => string, change: (item: Item, move: KanbanMove) => Item): Item[] {
  const item = items.find(one => idOf(one) === move.id);
  if (!item) return [...items];
  const rest = items.filter(one => one !== item);
  const at = (id: string | null) => (id === null ? -1 : rest.findIndex(one => idOf(one) === id));
  const [before, after] = [at(move.before), at(move.after)];
  return rest.toSpliced(before >= 0 ? before : after >= 0 ? after + 1 : rest.length, 0, change(item, move));
}
