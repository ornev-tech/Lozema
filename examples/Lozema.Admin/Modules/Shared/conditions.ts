import type { FieldKind } from '@lozema/bridge/lists';
import type { GridField, GridQuery } from '@lozema/react/grid-tools';

/** What a list is asked for: the words and the conditions of its search field. */
export type Asked = Pick<GridQuery, 'text' | 'filters'>;
export const NOTHING: Asked = { text: '', filters: [] };

/** The columns that a typed condition can name, each with what the server keeps in it. `choices` has the names of the values. */
export const fieldsOf = (kinds: Readonly<Record<string, FieldKind>>, title: (field: string) => string, choices: Readonly<Record<string, Readonly<Record<string, string>>>>): GridField[] =>
  Object.entries(kinds).map(([id, kind]) => ({
    id, title: title(id), kind: kind === 'moment' ? 'date' : kind === 'key' ? 'choice' : kind,
    ...(choices[id] ? { options: Object.entries(choices[id]).map(([value, text]) => ({ value, text })) } : {}),
  }));
