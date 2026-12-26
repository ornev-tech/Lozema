import { useMemo, useState, useSyncExternalStore } from 'react';
import { CHANGED, subscribe } from '../overlays/useAddress';

export type FilterValues = Record<string, string | readonly string[]>;
type Loose<Values> = { [Name in keyof Values]: Values[Name] extends string ? string : readonly string[] };

export interface Filters<Values extends FilterValues> {
  values: Loose<Values>;
  /** Filters that differ from the start, without those named in `uncounted`. */
  count: number;
  set: (change: Partial<Loose<Values>>) => void;
  /** Back to the start, in one step. */
  clear: () => void;
}
export interface FilterOptions {
  /** Parts of the address that mean nothing once the list changes, such as the number of the page. */
  resets?: readonly string[] | undefined;
  /** Such as the search, which shows by itself. */
  uncounted?: readonly string[] | undefined;
}

const isSame = (a: string | readonly string[], b: string | readonly string[]) => String(a) === String(b) && a.length === b.length;

/**
 * Keeps the filters of a list in the address, so that they survive a reload, Back from a record, and sending the
 * link to somebody. `start` gives the names and the values that apply when nothing is chosen; these stay out of the address.
 */
export const useFilters = <Values extends FilterValues>(start: Values, { resets = ['page'], uncounted = ['q'] }: FilterOptions = {}): Filters<Values> => {
  /* The first one counts, because pages write it in place and it would be new at each drawing. */
  const [base] = useState(start);
  const search = useSyncExternalStore(subscribe, () => window.location.search, () => '');
  const values = useMemo(() => {
    const address = new URLSearchParams(search);
    return Object.fromEntries(Object.entries(base).map(([name, value]) => [name, address.has(name) ? (typeof value === 'string' ? (address.get(name) ?? '') : address.getAll(name).filter(Boolean)) : value])) as Loose<Values>;
  }, [search, base]);
  const write = (change: FilterValues) => {
    const url = new URL(window.location.href);
    for (const [name, value] of Object.entries(change)) {
      url.searchParams.delete(name);
      if (isSame(value, base[name] ?? '')) continue;
      /* An empty value is written too when the start is something else. */
      for (const part of typeof value === 'string' ? [value] : value.length ? value : ['']) url.searchParams.append(name, part);
    }
    for (const name of resets) url.searchParams.delete(name);
    if (url.href === window.location.href) return;
    /* Back leads to the page before the list, not through every letter that was typed. */
    window.history.replaceState(window.history.state, '', url);
    window.dispatchEvent(new Event(CHANGED));
  };
  return {
    values,
    count: Object.entries(base).filter(([name, value]) => !uncounted.includes(name) && !isSame(values[name] ?? '', value)).length,
    set: change => write(change as FilterValues),
    clear: () => write(base),
  };
};
