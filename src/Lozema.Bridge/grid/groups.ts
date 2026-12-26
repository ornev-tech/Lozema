import type { Grid, GroupView } from './grid.ts';

/** One level of groups. */
export interface RowGroup<Row> {
  field: string;
  /** What stands in the line above the rows of a group. The rows are those that the page has loaded. */
  title: (value: unknown, rows: readonly Row[]) => Node | string;
}

const opening = new WeakSet<object>();

/** Groups the rows of a list, the outer level first. The view then asks the server for the rows in the order of the groups, so that a group is not torn apart. */
export function groupRows<Row>(grid: Pick<Grid, 'getData' | 'registerPlugin'>, groups: readonly RowGroup<Row>[]): void {
  const view = grid.getData() as GroupView<Row>;
  const rowsOf = (group: { rows?: Row[]; groups?: unknown[] | null }): Row[] => (group.groups?.length ? (group.groups as (typeof group)[]).flatMap(rowsOf) : group.rows ?? []);
  view.setGrouping(groups.map(({ field, title }) => ({ getter: field, format: ({ item }) => title(item.value, rowsOf(item)) })));
  /* The view draws the arrow of a group, but only a grid that knows this part hears a press on it. */
  if (opening.has(grid)) return;
  opening.add(grid);
  grid.registerPlugin(view.getGroupItemMetadataProvider());
}
