import type { FilterField } from '@lozema/react/conditions';

/** SavedView and SavedViewsResponse of the server. */
export interface StoredView { Id: number; Name: string; Shared?: boolean; ReadOnly?: boolean; Favorite?: boolean; Owner?: string; Content: string }
export interface ViewsData { Views: StoredView[]; First?: number; CanShare?: boolean; Layout?: string }

/** What a list shows: its filters and groups as they stand in the address, and its order. An empty order is the usual one. */
export interface Shown {
  address: string;
  sort: readonly string[];
  /** The filters above the list, for a page where people choose them. Missing for the usual ones. */
  filters?: readonly string[] | undefined;
}
export interface Opening extends Shown { view: number | null }
/** What this person may see of a list. Whoever made a shared view may see more. */
export interface Known { columns: readonly string[]; fields?: readonly FilterField[] }

/** The address with the open view in it, so that a reload shows the same. What stands beside the list under the name `record` stays open. */
export function withView(address: string, view: number | null, record?: string): string {
  const given = new URLSearchParams(address);
  if (view) given.set('view', String(view));
  const open = record && new URLSearchParams(location.search).get(record);
  if (open) given.set(record, open);
  return given.size ? `?${given}` : '';
}

/** What the list begins with. Filters in the address come first: they are from a link. Without any, it is the chosen view of the person. */
export async function openingOf(address: string, views: ViewsData, record?: string, known?: Known): Promise<Opening> {
  const given = new URLSearchParams(address);
  if (record) given.delete(record);
  /* Most pages open without a view, so they do not load what reads one. */
  if (given.has('view') || views.First) return (await import('./viewStore.ts')).viewIn(given, views, known);
  return { view: null, address: given.size ? `?${given}` : '', sort: [] };
}
