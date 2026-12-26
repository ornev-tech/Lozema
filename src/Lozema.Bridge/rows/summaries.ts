import type { Item, List } from './framework.ts';
import { drawTotals, exactSum, ownRows, withoutDetails } from './totals.ts';

export type SummaryKind = 'sum' | 'average' | 'count' | 'min' | 'max';
/** Dates stand in the rows as text such as 2026-12-24, which can be the smallest or the largest too. */
export type Figure = number | string;
/** What the server says about the values of a column. Only the kinds that the list offers are needed. */
export type Figures = Readonly<Partial<Record<SummaryKind, Figure | null>>>;
/** Gives a number about a column, or null when it has no values: `get('sum', 'Total')`. */
export type GetFigure = (kind: SummaryKind, field: string) => Figure | null;
export interface Summary {
  /** What the number is, in front of it: "Average". */
  name: string;
  /** One of the five kinds, or a formula from any columns: `get => ratio(get('sum', 'Total'), get('count', 'OrderId'))`. A count takes the rows that have a value in this column. */
  of: SummaryKind | ((get: GetFigure) => Figure | null);
  /** Without it the plain number. */
  format?: ((value: Figure) => Node | string) | undefined;
}
/** For the options of a list: a row of totals with room for the name of each number above it. */
export const SUMMARY_ROW = { showFooterRow: true, footerRowHeight: 48 } as const;
export interface Summaries {
  /** What the numbers cover, because a reader cannot see it: "This page" or "All results". */
  label: string;
  /** What each column offers, by its field and a key of its own. The first one stands there until the person chooses another. */
  columns: Readonly<Record<string, Readonly<Record<string, Summary>>>>;
  /** The numbers of all results, from the server, by field. Without it the rows that the page has loaded are counted. */
  read?: (() => Promise<Readonly<Record<string, Figures>>>) | undefined;
  /** The keys that the person chose before, by field, and how to keep a new choice. */
  chosen?: Readonly<Record<string, string>> | undefined;
  onChoose?: ((chosen: Readonly<Record<string, string>>) => void) | undefined;
  /** The name of the choice for a screen reader, with the title of the column. */
  choose: (column: string) => string;
}

/** One number divided by another, and null where there is nothing to divide. For formulas. */
export const ratio = (part: Figure | null, whole: Figure | null): number | null => (part === null || !Number(whole) ? null : Number(part) / Number(whole));

const NOTHING = '–';
const hasValue = (value: unknown): value is Figure => value !== null && value !== undefined && value !== '' && !Number.isNaN(value);

/** One number about the values of a column. Empty ones do not count, so an average is that of the rows that have one. */
export function figureOf(kind: SummaryKind, values: readonly unknown[]): Figure | null {
  const own = values.filter(hasValue);
  if (kind === 'count') return own.length;
  if (kind === 'sum') return exactSum(own.map(Number));
  if (!own.length) return null;
  if (kind === 'average') return exactSum(own.map(Number)) / own.length;
  return own.reduce((best, value) => ((kind === 'min' ? value < best : value > best) ? value : best));
}
/** The same for rows, each number worked out once and only when it is asked for. */
export function figuresOf<Row extends object>(rows: readonly Row[]): GetFigure {
  const known = new Map<string, Figure | null>();
  return (kind, field) => {
    const key = `${kind} ${field}`;
    if (!known.has(key)) known.set(key, figureOf(kind, rows.map(row => (row as Item)[field])));
    return known.get(key)!;
  };
}
const draw = ({ of, format = String }: Summary, get: GetFigure, field: string): Node | string => {
  const value = typeof of === 'function' ? of(get) : get(of, field);
  return value === null || (typeof value === 'number' && !Number.isFinite(value)) ? NOTHING : format(value);
};

/**
 * Writes sums, averages, counts, the smallest, the largest or an own formula below a list whose options have `...SUMMARY_ROW`. Where a column offers
 * several, the person chooses. They follow each search, filter and page. Returns a function that counts again, after a row was changed in place.
 */
export function showSummaries(list: List, { label, columns, read, chosen = {}, onChoose, choose }: Summaries): () => void {
  let now = chosen;
  const nameOf = (field: string) => (list.slickGrid as { getColumns(): { field?: string; name?: string }[] }).getColumns().find(column => column.field === field)?.name ?? field;
  return drawTotals<GetFigure>(list, {
    label, fields: Object.keys(columns),
    load: async () => {
      if (!read) return figuresOf(ownRows(list));
      const figures = await read();
      return (kind, field) => figures[field]?.[kind] ?? null;
    },
    cell: (field, get) => {
      const offered = columns[field]!;
      const keys = Object.keys(offered);
      const key = keys.includes(now[field]!) ? now[field]! : keys[0]!;
      const cell = document.createElement('span');
      cell.className = 'lz-summary';
      const number = document.createElement('strong');
      number.append(draw(offered[key]!, get, field));
      if (keys.length > 1) {
        const choice = document.createElement('select');
        choice.ariaLabel = choose(nameOf(field));
        choice.append(...keys.map(one => new Option(offered[one]!.name, one, one === key, one === key)));
        choice.addEventListener('change', () => {
          now = { ...now, [field]: choice.value };
          onChoose?.(now);
          /* On paper stands a copy, and a copy knows only what is written in it. */
          for (const option of choice.options) option.defaultSelected = option.selected;
          number.replaceChildren(draw(offered[choice.value]!, get, field));
        });
        cell.append(choice, ' ', number);
      } else {
        const name = document.createElement('span');
        name.append(offered[key]!.name);
        cell.append(name, ' ', number);
      }
      return cell;
    },
  });
}

export interface GroupSummary<Row> extends Summary {
  /** The column that the number is about. A formula names its columns itself. */
  field?: (keyof Row & string) | undefined;
}
/** For the `title` of `groupRows`: the text of a group with such numbers behind it, about its rows that the page has loaded. */
export function withSummaries<Row extends object>(text: Node | string, rows: readonly Row[], summaries: readonly GroupSummary<Row>[]): DocumentFragment {
  const line = document.createDocumentFragment();
  line.append(text);
  const get = figuresOf(withoutDetails(rows));
  for (const summary of summaries) {
    const one = document.createElement('span');
    one.className = 'lz-group-total';
    one.append(`${summary.name}: `, draw(summary, get, summary.field ?? ''));
    line.append(one);
  }
  return line;
}
