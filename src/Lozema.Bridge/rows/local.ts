import { compareTexts, normalize } from '@lozema/core';
import { isArabic, viewOf, type Item, type List } from './framework.ts';

/* A list that has all its rows in the page: it searches and sorts them there, and asks the server only for the rows themselves. */

interface Answer { Entities?: Item[]; TotalCount?: number; Skip?: number; Take?: number }
interface LocalView {
  sortBy?: string[];
  addData(answer: Answer): unknown;
  setLocalSort(isLocal: boolean): void;
  /* Private in the framework. It puts its rows in order with what this returns, each time that they or the order change. */
  getSortComparer(): (a: Item, b: Item) => number;
  readonly onDataLoaded: { notify(args: unknown): void };
}
export interface LocalList extends List {
  readonly onProcessData: unknown;
}
export const answersOf = (list: LocalList) => list.onProcessData as { subscribe(handler: (event: { response: Answer }) => void): void };
export interface HeldRows<Row> {
  /** What a search reads of a row, in one text. */
  text: (row: Row) => string;
  /** Whether a row passes the filters of the page. Read again with each `show`. */
  fits?: ((row: Row) => boolean) | undefined;
  /** What a column sorts by, by its field, when that is not the value of the field itself. */
  sortValue?: Readonly<Record<string, (row: Row) => unknown>> | undefined;
  /** Told after each search, filter and answer of the server. */
  onShown?: ((counts: { shown: number; all: number }) => void) | undefined;
}
export interface Held<Row> {
  /** Shows what fits the search and the filters. Every word must be there, in any order, by the Arabic rules. */
  show(search?: string): void;
  /** Rows that do not come from the list service. */
  give(rows: readonly Row[]): void;
  /** All of them, whatever is searched. */
  readonly rows: readonly Row[];
}
/** For the tree, which adds the rows above and below those that fit, and keeps each row below its parent. */
export interface TreeParts {
  widen(all: readonly Item[], fits: (row: Item) => boolean): Item[];
  arrange(rows: Item[]): Item[];
}

/** One number for each row. In their order the rows are sorted, and empty ones come last in both directions. */
function keysOf(rows: readonly Item[], read: (row: Item) => unknown, compare: (a: string, b: string) => number, isDown: boolean): Float64Array {
  const values = rows.map(read);
  const texts = [...new Set(values.filter(value => typeof value === 'string' && value !== '') as string[])].toSorted(compare);
  /* Texts that the language counts as equal get the same number. */
  const places = new Map<unknown, number>();
  let place = 0;
  texts.forEach((text, at) => { if (at && compare(texts[at - 1]!, text)) place += 1; places.set(text, place); });
  return Float64Array.from(values, value => {
    if (value === null || value === undefined || value === '') return Infinity;
    const key = places.get(value) ?? Number(value);
    if (Number.isNaN(key)) return Infinity;
    return isDown ? -key : key;
  });
}

/** Rows in the order of a list such as `['total desc', 'name']`. Equal ones stay as they were. */
export function sorted(rows: readonly Item[], sort: readonly string[], language: 'ar' | 'en', sortValue: Readonly<Record<string, (row: Item) => unknown>> = {}): Item[] {
  const compare = compareTexts(language);
  const keys = sort.map(one => {
    const field = one.replace(/ desc$/i, '');
    return keysOf(rows, sortValue[field] ?? (row => row[field]), compare, field !== one);
  });
  if (!keys.length) return [...rows];
  const order = Uint32Array.from(rows, (_, at) => at).toSorted((a, b) => {
    for (const key of keys) if (key[a] !== key[b]) return key[a]! < key[b]! ? -1 : 1;
    return a - b;
  });
  return Array.from(order, at => rows[at]!);
}

/** Each row and what is below it, in the order they come. A row whose parent is not there stands on the first level. */
export function childrenOf<Row>(rows: readonly Row[], keyOf: (row: Row) => unknown, parentOf: (row: Row) => unknown): { first: Row[]; below: (row: Row) => readonly Row[] } {
  const keys = new Set(rows.map(keyOf));
  const [first, all] = [[] as Row[], new Map<unknown, Row[]>()];
  for (const row of rows) {
    const parent = parentOf(row);
    if (parent === null || parent === undefined || !keys.has(parent)) first.push(row);
    else if (all.has(parent)) all.get(parent)!.push(row);
    else all.set(parent, [row]);
  }
  return { first, below: row => all.get(keyOf(row)) ?? [] };
}

/** Without the public names of a page: `holdRows` and `holdTree` are what pages call. */
export function hold<Row extends object>(list: LocalList, { text, fits = () => true, sortValue, onShown }: HeldRows<Row>, tree?: TreeParts): Held<Row> & { readonly isSearching: boolean } {
  const [view, paging] = [list.view as LocalView, viewOf(list)];
  const language = isArabic(list.domNode) ? 'ar' : 'en';
  let all: Item[] = [];
  let texts: string[] | null = null;
  let words: string[] = [];
  let isOwn = false;

  const fitting = (): Item[] => {
    const passes = (row: Item) => fits(row as Row);
    if (!words.length) return tree ? tree.widen(all, passes) : all.filter(passes);
    /* Made once for these rows, so that each letter after the first is quick. */
    texts ??= all.map(row => normalize(text(row as Row)));
    const found = new Set(all.filter((row, at) => words.every(word => texts![at]!.includes(word)) && passes(row)));
    return tree ? tree.widen(all, row => found.has(row)) : [...found];
  };
  answersOf(list).subscribe(({ response }) => {
    if (!isOwn) {
      all = response.Entities ?? [];
      texts = null;
    }
    response.Entities = fitting();
    response.TotalCount = response.Entities.length;
    onShown?.({ shown: response.TotalCount, all: all.length });
  });
  /* The rows are put in order in their place, so nothing is left for the comparison. The one of the framework knows neither the letters of a language nor a tree. */
  view.getSortComparer = () => {
    const rows = paging.getItems();
    const next = sorted(rows, view.sortBy ?? [], language, sortValue as Record<string, (row: Item) => unknown> | undefined);
    (tree ? tree.arrange(next) : next).forEach((row, at) => { rows[at] = row; });
    return () => 0;
  };
  view.setLocalSort(true);

  /* A cell can be drawn by React, which then also runs what else waits, such as a search of the page. Rows that come in the middle of a drawing would leave
     one of the old ones in the page for ever, so they wait for its end. */
  const { addData } = view;
  let isDrawing = false;
  let isAsked = false;
  view.addData = answer => {
    isDrawing = true;
    try { return addData.call(view, answer); } finally {
      isDrawing = false;
      if (isAsked) draw();
    }
  };
  const draw = () => {
    isAsked = isDrawing;
    if (isDrawing) return;
    isOwn = true;
    try { view.addData({ Entities: all, TotalCount: all.length, Skip: 0, Take: 0 }); } finally { isOwn = false; }
    view.onDataLoaded.notify({ dataView: view });
  };
  return {
    show(search = '') {
      words = normalize(search).split(' ').filter(Boolean);
      /* Rows that are on their way are searched when they arrive. */
      if (!paging.getPagingInfo().loading) draw();
    },
    give(rows) {
      all = [...rows] as Item[];
      texts = null;
      draw();
    },
    get rows() { return all as Row[]; },
    get isSearching() { return words.length > 0; },
  };
}

/**
 * Keeps all rows of a list in the page: searching, filtering and sorting ask no server. Call it in `afterInit` of a list whose `usePager()` answers false.
 * For lists that are read whole, up to some ten thousand rows. A person sees the same rows as with a server: words in any order, by the Arabic rules, and names in the order of the language.
 */
export const holdRows = <Row extends object>(list: LocalList, options: HeldRows<Row>): Held<Row> => hold(list, options);
