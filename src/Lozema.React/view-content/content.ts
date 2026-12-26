import { readConditions, type FilterCondition, type FilterField } from '../conditions/read';
import { readDateRule, type DateRule } from '../dynamic-dates/read';

/** A column as a view keeps it. The order of the list is the order on the page. */
export interface ViewColumn {
  id: string;
  isShown: boolean;
  /** In pixels. */
  width?: number | undefined;
  /** In place at the start of the row, or at its end, while the others scroll. */
  isPinned?: 'start' | 'end' | undefined;
}
/** What a list shows under a name. Everything is optional: what is missing stays as the page usually has it. */
export interface ViewContent {
  /** What stands in the search field, with its conditions. It is read as it is: QueryBar says which column it does not know. */
  query?: string | undefined;
  /** The conditions of `FilterSet` or `FilterBuilder`. */
  filters?: readonly FilterCondition[] | undefined;
  /** Periods as rules, by the id of their filter. "Last 30 days" gives new dates each day. */
  dates?: Readonly<Record<string, DateRule>> | undefined;
  /** Other filters of the page, by their id, as they stand in its address. */
  values?: Readonly<Record<string, string>> | undefined;
  /** The filters that stand above the list, in their order. */
  shown?: readonly string[] | undefined;
  /** Such as `Total desc`. */
  sort?: readonly string[] | undefined;
  groups?: readonly string[] | undefined;
  columns?: readonly ViewColumn[] | undefined;
}
export interface ReadViewOptions {
  /** The ids of all columns that this person may see. Order, groups and columns with another one are left out. Without it they are taken as they are. */
  columns?: readonly string[] | undefined;
  /** The fields that this person may put conditions on. Without it no conditions are read. */
  fields?: readonly FilterField[] | undefined;
  /** The ids of the filters above the list, for `dates`, `values` and `shown`. */
  filters?: readonly string[] | undefined;
  /** Reads what was saved before the content had a version, such as the end of an address. Without it such a view opens as the usual list. */
  old?: ((saved: string) => ViewContent) | undefined;
}
export interface ReadView {
  content: ViewContent;
  /** Something was left out, because this person may not see it or it is no longer there. The list then shows other records than its maker saw, so say it. */
  isPartial: boolean;
}

const VERSION = 1;
const WIDEST = 2000;
type Saved = Partial<Record<keyof ViewContent | 'version', unknown>>;
const isRecord = (value: unknown): value is Record<string, unknown> => typeof value === 'object' && value !== null && !Array.isArray(value);
const isText = (value: unknown): value is string => typeof value === 'string';

/** The content as a text, to be kept by the server. The same content always gives the same text, so two of them can be compared. */
export const writeViewContent = ({ query, filters, dates, values, shown, sort, groups, columns }: ViewContent): string => {
  const inOrder = <Value>(all: Readonly<Record<string, Value>> | undefined) => all && Object.fromEntries(Object.entries(all).toSorted(([one], [other]) => (one < other ? -1 : 1)));
  /* `shown` and `columns` say something when they are empty or missing. The rest does not. */
  const some = <Value extends object>(value: Value | undefined) => (value && Object.keys(value).length ? value : undefined);
  return JSON.stringify({
    version: VERSION, query: query || undefined, filters: some(filters?.map(({ field, operator, value }) => ({ field, operator, value }))), dates: some(inOrder(dates)), values: some(inOrder(values)), shown, sort: some(sort), groups: some(groups),
    columns: columns?.map(({ id, isShown, width, isPinned }) => ({ id, isShown, width, isPinned })),
  });
};

/**
 * Reads a view as it was saved. Whoever made a shared view may see more than the one who opens it, and a list changes over time, so only what is known is taken.
 * The server checks every request for itself: this only keeps the list from being refused.
 */
export const readViewContent = (saved: string, { columns: known, fields = [], filters: ids, old }: ReadViewOptions = {}): ReadView => {
  let all: Saved | null = null;
  try {
    const read: unknown = JSON.parse(saved);
    if (isRecord(read) && read['version'] === VERSION) all = read;
  } catch { /* It is older than the versions. */ }
  const given: ViewContent | Saved = all ?? old?.(saved) ?? {};
  let isPartial = false;
  const only = <Value>(list: unknown, isKnown: (one: unknown) => one is Value): Value[] | undefined => {
    if (!Array.isArray(list)) return undefined;
    const kept = list.filter(isKnown);
    if (kept.length < list.length) isPartial = true;
    return kept;
  };
  const byId = <Value>(record: unknown, read: (value: unknown) => Value | null): Record<string, Value> | undefined => {
    if (!isRecord(record)) return undefined;
    const kept = Object.entries(record).flatMap(([id, value]) => {
      const right = !ids || ids.includes(id) ? read(value) : null;
      if (right === null) isPartial = true;
      return right === null ? [] : [[id, right] as const];
    });
    return Object.fromEntries(kept);
  };
  const isColumn = (value: unknown): value is string => isText(value) && (!known || known.includes(value));
  const conditions = Array.isArray(given.filters) ? readConditions(given.filters, fields) : undefined;
  if (conditions && conditions.length < (given.filters as unknown[]).length) isPartial = true;
  const content: ViewContent = {
    query: isText(given.query) ? given.query : undefined,
    filters: conditions,
    dates: byId(given.dates, readDateRule),
    values: byId(given.values, value => (isText(value) ? value : null)),
    shown: only(given.shown, (one): one is string => isText(one) && (!ids || ids.includes(one))),
    sort: only(given.sort, (one): one is string => isText(one) && /^\S+( desc)?$/i.test(one) && isColumn(one.replace(/ desc$/i, ''))),
    groups: only(given.groups, isColumn),
  };
  /* A column that is gone changes no record, so it is not worth a word. */
  if (Array.isArray(given.columns)) content.columns = (given.columns as unknown[]).flatMap((one): ViewColumn[] => {
    if (!isRecord(one) || !isColumn(one['id'])) return [];
    const { id, isShown, width, isPinned } = one;
    return [{ id, isShown: isShown !== false, width: typeof width === 'number' && width > 0 && width <= WIDEST ? width : undefined, isPinned: isPinned === 'start' || isPinned === 'end' ? isPinned : undefined }];
  });
  return { content: Object.fromEntries(Object.entries(content).filter(([, value]) => value !== undefined)), isPartial };
};
