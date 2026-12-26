import { toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import { fieldsOf, NOTHING, type Asked } from '../../Shared/conditions.ts';
import { toAddress } from '../../Shared/days.ts';
import { nameIn, type Category, type PageData } from './products.ts';

/* What the list can be asked for. Apart, so that the page of one product does not load it. */
const KINDS: Record<string, FieldKind> = { Code: 'text', ArabicName: 'text', EnglishName: 'text', CategoryId: 'key', Price: 'number', Available: 'number', Reserved: 'number', Stock: 'number', StockState: 'choice', Status: 'choice', LastChanged: 'moment' };
export const productFields = (title: (field: string) => string, { Statuses, StockStates }: Pick<PageData, 'Statuses' | 'StockStates'>, categories: readonly Category[], language: string) =>
  fieldsOf(KINDS, title, { Status: Statuses, StockState: StockStates, CategoryId: Object.fromEntries(categories.map(one => [one.CategoryId, nameIn(language, one)])) });
/** Named by the key of the column, because a shared view is read in both languages. */
export const GROUPS = ['CategoryId', 'Status', 'StockState'];

/** `q` is what stands in the search field, and `asked` is what it means. */
export interface Filters { q: string; asked: Asked; category: string | null; status: string | null; stock: string | null; marks: string | null; groups: string[] }
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, category: null, status: null, stock: null, marks: null, groups: [] };
/** Without `asked`, which needs the reader of conditions. */
export function readFilters(address: string, { Statuses, StockStates }: Pick<PageData, 'Statuses' | 'StockStates'>): Filters {
  const given = new URLSearchParams(address);
  const one = (name: string, known: Record<string, string>) => { const value = given.get(name); return value && Object.hasOwn(known, value) ? value : null; };
  const category = given.get('category');
  return { q: given.get('q') ?? '', asked: NOTHING, category: category && /^\d{1,9}$/.test(category) ? category : null, status: one('status', Statuses), stock: one('stock', StockStates), marks: one('marks', { flag: '', favorite: '' }), groups: [...new Set(given.get('groups')?.split(','))].filter(group => GROUPS.includes(group)) };
}
export const writeFilters = ({ q, category, status, stock, marks, groups }: Filters): string => toAddress({ q, category, status, stock, marks, groups: groups.join(',') });

export function toRequest({ asked, category, status, stock, marks }: Filters, zone: string): { ContainsText: string; EqualityFilter: Record<string, string | number>; Criteria?: ListCriteria } {
  const criteria = toCriteria(asked.filters, KINDS, zone);
  return { ContainsText: asked.text, ...(criteria ? { Criteria: criteria } : {}), EqualityFilter: { ...(category ? { CategoryId: Number(category) } : {}), ...(status ? { Status: status } : {}), ...(stock ? { StockState: stock } : {}), ...(marks ? { Marks: marks } : {}) } };
}
