import { readQuery, writeQuery, type GridField } from '@lozema/react/grid-tools';
import type { Asked } from './conditions.ts';

/** The same columns, named by their keys and not in the language of a reader. */
export const withoutLanguage = (fields: readonly GridField[]): GridField[] =>
  fields.map(({ id, kind, options }) => ({ id, kind, title: id, ...(options ? { options: options.map(({ value }) => ({ value, text: value })) } : {}) }));

/** Writes a query again with the names of other fields. One that cannot be read stays as it was typed. */
export function inWordsOf(target: readonly GridField[], typed: string, fields: readonly GridField[]): string {
  const query = readQuery(typed, fields);
  return query.problems.length || !query.filters.length ? typed : writeQuery(query, target);
}

/** An address may hold a condition that nobody can read. Then the whole of it is searched for, so that the list never shows more than was asked. */
export function askedFor(q: string, fields: readonly GridField[]): Asked {
  const { problems, text, filters } = readQuery(q, fields);
  return problems.length ? { text: q.trim(), filters: [] } : { text, filters };
}

/** What stands in the search field and what it means. A saved view names the columns by their keys, and the reader sees their names. */
export function readTyped(typed: string, fields: readonly GridField[]): { q: string; asked: Asked } {
  const q = inWordsOf(fields, typed, fields);
  return { q, asked: askedFor(q, fields) };
}

/** An address as a view keeps it: a shared view is read in both languages. */
export function toStored(address: string, fields: readonly GridField[]): string {
  const given = new URLSearchParams(address);
  const q = given.get('q');
  if (q) given.set('q', inWordsOf(withoutLanguage(fields), q, fields));
  return given.size ? `?${given}` : '';
}
