import { normalize } from '@lozema/core';

export interface ImportField {
  id: string;
  title: string;
  /** The title in the other language, and other names that files use for it. */
  also?: readonly string[] | undefined;
  required?: boolean | undefined;
}
/** The place of the column in the file for each field, `null` when it is not imported. */
export type ImportMapping = Readonly<Record<string, number | null>>;

const plain = (name: string) => normalize(name).replace(/[\s_\-.:*()]+/g, '');

/** Finds the column of each field by its name. A column fills one field only. */
export const guessMapping = (fields: readonly ImportField[], columns: readonly string[]): ImportMapping => {
  const names = columns.map(plain);
  const used = new Set<number>();
  return Object.fromEntries(fields.map(({ id, title, also = [] }) => {
    const wanted = [title, id, ...also].map(plain).filter(Boolean);
    const at = names.findIndex((name, index) => !used.has(index) && wanted.includes(name));
    if (at < 0) return [id, null];
    used.add(at);
    return [id, at];
  }));
};

/** The fields that must be corrected before the rows are checked. */
export const mappingProblems = (fields: readonly ImportField[], mapping: ImportMapping): Record<string, 'needColumn' | 'twice'> => {
  const problems: Record<string, 'needColumn' | 'twice'> = {};
  const used = new Set<number>();
  for (const { id, required } of fields) {
    const at = mapping[id] ?? null;
    if (at === null) {
      if (required) problems[id] = 'needColumn';
    } else if (used.has(at)) problems[id] = 'twice';
    else used.add(at);
  }
  return problems;
};
