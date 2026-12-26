import { search } from '@lozema/core';

export interface TreeItem {
  value: string;
  text: string;
  /** The text in the other language. Searched, not shown. */
  other?: string | undefined;
  items?: readonly TreeItem[] | undefined;
  disabled?: boolean | undefined;
}
export interface Row {
  item: TreeItem;
  level: number;
  parent: string | null;
  isOpen: boolean;
  position: number;
  size: number;
}

export const childrenOf = (item: TreeItem) => item.items ?? [];
/** The item and all above it, the highest first. */
export const pathOf = (items: readonly TreeItem[], value: string): TreeItem[] => {
  for (const item of items) {
    if (item.value === value) return [item];
    const below = pathOf(childrenOf(item), value);
    if (below.length) return [item, ...below];
  }
  return [];
};
/** The lowest items below one, or the item itself. Those that are turned off are left out. */
export const leavesOf = (item: TreeItem): string[] => (item.disabled ? [] : childrenOf(item).length ? childrenOf(item).flatMap(leavesOf) : [item.value]);
const everyOf = (items: readonly TreeItem[]): TreeItem[] => items.flatMap(item => [item, ...everyOf(childrenOf(item))]);

/** What a search leaves of a tree: the found items, all above them, and what is below a found one. */
export const found = (items: readonly TreeItem[], query: string): { items: TreeItem[]; open: string[] } => {
  const hits = new Set(search(everyOf(items).map(item => ({ item, title: item.text, ...(item.other ? { other: item.other } : {}) })), query).map(({ item }) => item.value));
  const open: string[] = [];
  const keep = (list: readonly TreeItem[]): TreeItem[] =>
    list.flatMap(item => {
      const below = keep(childrenOf(item));
      if (below.length) open.push(item.value);
      return below.length ? [{ ...item, items: hits.has(item.value) ? childrenOf(item) : below }] : hits.has(item.value) ? [item] : [];
    });
  return { items: keep(items), open };
};

/** The rows that can be seen, from top to bottom. */
export const rowsOf = (items: readonly TreeItem[], open: ReadonlySet<string>, level = 1, parent: string | null = null): Row[] =>
  items.flatMap((item, index) => {
    const isOpen = childrenOf(item).length > 0 && open.has(item.value);
    return [{ item, level, parent, isOpen, position: index + 1, size: items.length }, ...(isOpen ? rowsOf(childrenOf(item), open, level + 1, item.value) : [])];
  });
