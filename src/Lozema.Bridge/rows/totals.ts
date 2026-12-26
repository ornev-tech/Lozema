import { DETAIL, viewOf, type Item, type List } from './framework.ts';

/* The parts of the framework that this file uses. */
interface Column { id?: string; field?: string; groupTotalsFormat?: () => Node | string }
interface TotalsGrid {
  getColumns(): Column[];
  getFooterRowColumn(id: string): HTMLElement | null;
  readonly onFooterRowCellRendered: { subscribe(handler: () => void): void };
}
export interface Totals {
  /** What the numbers cover, because a reader cannot see it: "Total of this page" or "Total of all results". */
  label: string;
  /** The columns with a total, by their field, and how the number is written. */
  columns: Readonly<Record<string, (sum: number) => Node | string>>;
  /** The sums of all results, from the server. Without it the rows that the page has loaded are added up. */
  read?: (() => Promise<Readonly<Record<string, number>>>) | undefined;
}

/** Adds up as with a pencil: 0.1 and 0.2 are 0.3. The browser alone answers 0.30000000000000004, and over many rows that reaches the last digit in sight. */
export function exactSum(values: readonly number[]): number {
  let [decimals, plain] = [0, 0];
  for (const value of values) {
    const text = String(value);
    plain += value;
    /* A number like 1e-7 has more decimals than can be counted in whole numbers. */
    decimals = Math.max(decimals, text.includes('e') ? 99 : text.split('.')[1]?.length ?? 0);
  }
  const by = 10 ** decimals;
  const whole = values.reduce((sum, value) => sum + Math.round(value * by), 0);
  return Number.isSafeInteger(whole) ? whole / by : plain;
}

/** The rows that the page has loaded, without what is open below them. */
export const withoutDetails = <Row extends object>(rows: readonly Row[]): Row[] => rows.filter(row => !(DETAIL in row));
export const ownRows = (list: List): Item[] => withoutDetails(viewOf(list).getItems());

/** Draws something below each column and adds up again with each search, filter and page. `fields` have a total, and `cell` draws it once `load` has its numbers. */
export function drawTotals<Numbers>(list: List, { label, fields, load, cell }: { label: string; fields: readonly string[]; load: () => Numbers | Promise<Numbers>; cell: (field: string, numbers: Numbers) => Node | string }): () => void {
  const [grid, view] = [list.slickGrid as TotalsGrid, viewOf(list)];
  let numbers: Numbers | null = null;
  let turn = 0;

  const cellOf = (id: string): DocumentFragment => {
    const place = document.createDocumentFragment();
    const shown = grid.getColumns().filter(column => column.field);
    const at = shown.find(column => column.id === id);
    if (!numbers || !at) return place;
    const hasTotal = ({ field }: Column) => fields.includes(field!);
    /* On a phone the one column is a card, and has them all. */
    const own = shown.length === 1 ? fields : fields.filter(field => field === at.field);
    if (at === (shown.find(column => !hasTotal(column)) ?? shown[0]) && (own.length || shown.some(hasTotal))) {
      /* A list of cards looks for this name, see cards.ts. */
      const name = document.createElement('span');
      name.className = 'lz-total-name';
      name.append(label);
      place.append(name, ' ');
    }
    for (const field of own) place.append(cell(field, numbers), ' ');
    return place;
  };
  const draw = () => {
    /* An answer can arrive after the list is gone. */
    if (!grid.getColumns()) return;
    for (const column of grid.getColumns()) {
      /* The grid empties its footer whenever its rows change, and asks this for the content. */
      column.groupTotalsFormat = () => cellOf(column.id!);
      grid.getFooterRowColumn(column.id!)?.replaceChildren(cellOf(column.id!));
    }
  };
  const add = async () => {
    let next: typeof numbers = null;
    turn += 1;
    const mine = turn;
    /* Without the totals the list still works. An old number under a new search would be wrong. */
    try { next = await load(); } catch { /* It stays empty. */ }
    if (mine === turn) { numbers = next; draw(); }
  };
  let isWaiting = false;
  grid.onFooterRowCellRendered.subscribe(() => {
    if (isWaiting) return;
    isWaiting = true;
    queueMicrotask(() => { isWaiting = false; draw(); });
  });
  view.onDataLoaded.subscribe(() => { void add(); });
  void add();
  return () => { void add(); };
}

/** Writes sums below a list whose options have `showFooterRow: true`. They follow each search, filter and page, and the columns wherever they are moved. Returns a function that adds up again, after a row was changed in place. For averages, counts and formulas there is `showSummaries` in `@lozema/bridge/list-summaries`. */
export function showTotals(list: List, { label, columns, read }: Totals): () => void {
  const fields = Object.keys(columns);
  return drawTotals<Readonly<Record<string, number>>>(list, {
    label, fields,
    load: read ?? (() => {
      const rows = ownRows(list);
      return Object.fromEntries(fields.map(field => [field, exactSum(rows.map(row => Number(row[field] ?? 0)))]));
    }),
    cell: (field, sums) => {
      const strong = document.createElement('strong');
      strong.append(columns[field]!(sums[field] ?? 0));
      return strong;
    },
  });
}

export interface GroupTotal<Row> {
  name: string;
  of: (row: Row) => number;
  /** Without it the plain number. */
  format?: ((sum: number) => Node | string) | undefined;
}

/** For the `title` of `groupRows`: the text of a group with sums behind it. They cover the rows that the page has loaded, so the text should say so when the group goes on on the next page. */
export function withTotals<Row extends object>(text: Node | string, rows: readonly Row[], totals: readonly GroupTotal<Row>[]): DocumentFragment {
  const line = document.createDocumentFragment();
  line.append(text);
  const own = withoutDetails(rows);
  for (const { name, of, format = String } of totals) {
    const total = document.createElement('span');
    total.className = 'lz-group-total';
    total.append(`${name}: `, format(exactSum(own.map(of))));
    line.append(total);
  }
  return line;
}
