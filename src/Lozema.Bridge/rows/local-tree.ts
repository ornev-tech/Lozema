import { TreeGridMixin } from '@serenity-is/corelib';
import { viewOf, type Item } from './framework.ts';
import { answersOf, childrenOf, hold, type Held, type HeldRows, type LocalList } from './local.ts';
import { adaptTree } from './tree.ts';

export interface HeldTree<Row> extends HeldRows<Row> {
  /** The key of the row above, or nothing for the first level. */
  parentOf: (row: Row) => unknown;
  /** The field of the column that opens and closes the branches. */
  toggle: string;
  /** Branches are closed when the page opens. Later each one stays as the person left it. */
  isClosed?: boolean | undefined;
}
export interface HeldBranches<Row> extends Held<Row> {
  openAll(): void;
  closeAll(): void;
}
/**
 * A tree with all its rows in the page. A search shows what fits with the rows above and below it, all open; afterwards each branch is as it was before.
 * Sorting keeps every row below its parent. The arrows open and close, and screen readers hear the level. Call it in `afterInit` of a list whose `usePager()` answers false.
 */
export function holdTree<Row extends object>(list: LocalList, { parentOf, toggle, isClosed = false, ...options }: HeldTree<Row>): HeldBranches<Row> {
  const view = viewOf(list);
  const keyOf = (row: Item) => row[view.getIdPropertyName()];
  const parent = (row: Item) => parentOf(row as Row);
  /* The closed branches. */
  let closed: Set<unknown> | null = null;
  let wasSearching = false;

  const held = hold<Row>(list, options, {
    widen(all, fits) {
      const tree = childrenOf(all, keyOf, parent);
      const shown = new Set<Item>();
      const look = (row: Item, isBelow: boolean): boolean => {
        const isIn = isBelow || fits(row);
        let has = isIn;
        for (const child of tree.below(row)) has = look(child, isIn) || has;
        if (has) shown.add(row);
        return has;
      };
      for (const row of tree.first) look(row, false);
      return all.filter(row => shown.has(row));
    },
    arrange(rows) {
      const tree = childrenOf(rows, keyOf, parent);
      const next: Item[] = [];
      const add = (row: Item) => { next.push(row); tree.below(row).forEach(add); };
      tree.first.forEach(add);
      return next;
    },
  });
  /* The framework opens every branch, or closes every one, each time that rows arrive. */
  const process = answersOf(list);
  process.subscribe(() => {
    if (closed && !wasSearching) closed = new Set(view.getItems().filter(row => row['_collapsed']).map(keyOf));
  });
  // oxlint-disable-next-line no-new -- the framework's way to join a tree to a list
  new TreeGridMixin<Row>({ grid: list as never, getParentId: parentOf, toggleField: toggle });
  adaptTree(list);
  process.subscribe(({ response: { Entities: rows = [] } }) => {
    closed ??= new Set(isClosed && rows.length ? rows.map(keyOf) : []);
    wasSearching = held.isSearching;
    for (const row of rows) row['_collapsed'] = !wasSearching && closed.has(keyOf(row));
  });
  const all = (isShut: boolean) => {
    /* Also those that a search hides now. */
    closed = new Set(isShut ? held.rows.map(row => keyOf(row as Item)) : []);
    for (const row of view.getItems()) row['_collapsed'] = isShut;
    view.setItems(view.getItems(), true);
  };
  return { show: held.show, give: held.give, get rows() { return held.rows; }, openAll: () => all(false), closeAll: () => all(true) };
}
