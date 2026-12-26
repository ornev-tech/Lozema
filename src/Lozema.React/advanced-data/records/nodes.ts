import { normalize, type AnyIcon } from '@lozema/core';

export interface TreeNode {
  id: string;
  text: string;
  icon?: AnyIcon | undefined;
  /** At the end, such as how many records it holds. */
  note?: string | undefined;
  nodes?: readonly TreeNode[] | undefined;
  /** It has others below it that `onLoad` brings when it is opened. */
  more?: boolean | undefined;
}
export interface NodeRow {
  node: TreeNode;
  level: number;
  parent: string | null;
  position: number;
  size: number;
}
export type Loaded = Readonly<Record<string, readonly TreeNode[]>>;

export const below = (node: TreeNode, loaded: Loaded): readonly TreeNode[] => node.nodes ?? loaded[node.id] ?? [];
/** `more` is a promise, and what was loaded is the truth: nothing below means that it cannot be opened. */
export const canOpen = (node: TreeNode, loaded: Loaded): boolean => below(node, loaded).length > 0 || (node.more === true && !node.nodes && !loaded[node.id]);

/** The rows that can be seen, from top to bottom. */
export const nodeRows = (nodes: readonly TreeNode[], open: ReadonlySet<string>, loaded: Loaded, level = 1, parent: string | null = null): NodeRow[] =>
  nodes.flatMap((node, index) => [
    { node, level, parent, position: index + 1, size: nodes.length },
    ...(open.has(node.id) ? nodeRows(below(node, loaded), open, loaded, level + 1, node.id) : []),
  ]);

/** The next row that begins with what was typed, after the present one and then from the top. */
export const rowByLetters = (rows: readonly NodeRow[], at: number, typed: string): NodeRow | undefined => {
  const letters = normalize(typed);
  /* A second letter looks again at the row that the first one found. */
  const from = at + (typed.length > 1 ? 0 : 1);
  return [...rows.slice(from), ...rows.slice(0, from)].find(row => normalize(row.node.text).startsWith(letters));
};
/** The ids above one, the highest first, or null when it is not there. */
export const above = (nodes: readonly TreeNode[], id: string): string[] | null => {
  for (const node of nodes) {
    if (node.id === id) return [];
    const path = above(node.nodes ?? [], id);
    if (path) return [node.id, ...path];
  }
  return null;
};
