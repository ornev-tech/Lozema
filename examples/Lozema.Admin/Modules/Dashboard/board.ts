/** Each part of the dashboard, with the widths it can have, in quarters of the page. The first width is the usual one. */
export const PARTS = {
  sales: [1, 2],
  orders: [1, 2],
  average: [1, 2],
  chart: [4, 3, 2],
  latest: [2, 3, 4],
  status: [2, 3, 4],
  progress: [2, 3, 4],
  categories: [2, 3, 4],
  restock: [2, 3, 4],
  enough: [1, 2],
  activity: [2, 3, 4],
} as const satisfies Record<string, readonly number[]>;
export type PartKey = keyof typeof PARTS;
export interface Placed { Key: PartKey; Size: number }
export type Board = readonly Placed[];

const STANDARD: Board = [
  { Key: 'sales', Size: 2 }, { Key: 'orders', Size: 1 }, { Key: 'average', Size: 1 }, { Key: 'chart', Size: 4 },
  { Key: 'latest', Size: 4 }, { Key: 'categories', Size: 2 }, { Key: 'restock', Size: 2 },
];
/** What a person sees who has arranged nothing. */
export const standardOf = (allowed: readonly PartKey[]): Board => STANDARD.filter(part => allowed.includes(part.Key));

const isSame = (a: Board, b: Board) => a.length === b.length && a.every((part, at) => part.Key === b[at]!.Key && part.Size === b[at]!.Size);
export const isChanged = (a: Board, b: Board): boolean => !isSame(a, b);
/** What the server stores. Null for the standard one, so that it follows when a later version changes it. */
export const toStore = (board: Board, allowed: readonly PartKey[]): Board | null => (isSame(board, standardOf(allowed)) ? null : board);

export const added = (board: Board, key: PartKey): Board => [...board, { Key: key, Size: PARTS[key][0] }];
export const without = (board: Board, key: PartKey): Board => board.filter(part => part.Key !== key);
export const resized = (board: Board, key: PartKey, size: number): Board => board.map(part => (part.Key === key ? { ...part, Size: size } : part));
/** Puts a part at a place, counted from 0 without the part itself. */
export function moved(board: Board, key: PartKey, to: number): Board {
  const part = board.find(one => one.Key === key);
  if (!part) return board;
  const others = without(board, key);
  return [...others.slice(0, to), part, ...others.slice(to)];
}
