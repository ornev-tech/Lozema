import { normalize, parseDate, parseNumber, search } from '@lozema/core';

export interface GridField {
  id: string;
  /** The title of the column. */
  title: string;
  /** The title in the other language. It can be typed too. */
  other?: string | undefined;
  kind: 'text' | 'number' | 'date' | 'choice';
  /** The values of a `choice`. */
  options?: readonly GridOption[] | undefined;
}
export interface GridOption {
  value: string;
  text: string;
  other?: string | undefined;
  /** How many rows have it. */
  count?: number | undefined;
}
export type GridOperator = 'has' | 'is' | 'above' | 'from' | 'below' | 'to' | 'between' | 'oneOf';
/** One condition of a list. Numbers are written as `1200.5` and dates as `2026-12-22`, in every language. `between` includes both ends. */
export interface GridFilter {
  field: string;
  is: GridOperator;
  values: readonly string[];
}
/** A part of the query that cannot be understood: a name that is no column, a value that does not fit it, or no value at all. */
export interface QueryProblem {
  kind: 'field' | 'value' | 'missing';
  part: string;
  field?: GridField;
}
export interface GridQuery {
  /** What is searched for in all columns. */
  text: string;
  filters: GridFilter[];
}

const SIGN = '>=|<=|[:=<>]';
const signs: Record<string, GridOperator> = { '>': 'above', '>=': 'from', '<': 'below', '<=': 'to' };
const written = { has: ':', is: '=', above: '>', from: '>=', below: '<', to: '<=', between: ':', oneOf: ':' } as const;
const QUOTED = /^["“”«»]([^"“”«»]*)(?:["“”«»]|$)/;
const COMMA = /^\s*[,،]\s*/;

export const fieldNamed = (fields: readonly GridField[], name: string): GridField | undefined => {
  const wanted = normalize(name);
  return wanted ? fields.find(({ id, title, other }) => [title, other ?? '', id].some(one => normalize(one) === wanted)) : undefined;
};
const namesOf = ({ value, text, other }: GridOption) => [text, other ?? '', value].map(normalize).filter(Boolean);

/** The option that is written at the start, however many words it has. */
const optionAt = (options: readonly GridOption[], rest: string): { option: GridOption; length: number } | null => {
  const words = [...(/^[^,،"“”«»]*/.exec(rest)?.[0] ?? '').matchAll(/\S+/g)];
  for (const word of words.toReversed()) {
    const length = word.index + word[0].length;
    const typed = normalize(rest.slice(0, length));
    const option = options.find(one => namesOf(one).includes(typed));
    if (option) return { option, length };
  }
  return null;
};

type Value = { values: string[]; length: number } | { problem: QueryProblem['kind']; part: string; length: number };

const readOptions = (field: GridField, rest: string): Value => {
  const options = field.options ?? [];
  const values: string[] = [];
  let at = 0;
  for (;;) {
    const left = rest.slice(at);
    const quoted = QUOTED.exec(left);
    const typed = quoted?.[1] ?? /^[^\s,،]*/.exec(left)?.[0] ?? '';
    const found = quoted ? options.find(one => namesOf(one).includes(normalize(typed))) : optionAt(options, left);
    if (!found) return { problem: typed ? 'value' : 'missing', part: typed, length: at + (quoted?.[0].length ?? typed.length) };
    const option = 'option' in found ? found.option : found;
    if (!values.includes(option.value)) values.push(option.value);
    at += quoted ? quoted[0].length : 'length' in found ? found.length : 0;
    const comma = COMMA.exec(rest.slice(at));
    if (!comma) return { values, length: at };
    at += comma[0].length;
  }
};

const readValue = (field: GridField, rest: string): Value => {
  if (field.kind === 'choice') return readOptions(field, rest);
  const quoted = QUOTED.exec(rest);
  const typed = quoted?.[1] ?? /^\S*/.exec(rest)?.[0] ?? '';
  const length = quoted?.[0].length ?? typed.length;
  if (!typed.trim()) return { problem: 'missing', part: '', length };
  if (field.kind === 'text') return { values: [typed.trim()], length };
  const read = (one: string) => (field.kind === 'date' ? parseDate(one) : parseNumber(one)?.toString() ?? null);
  const ends = typed.split('..');
  const values = ends.map(read);
  if (ends.length > 2 || values.includes(null)) return { problem: 'value', part: typed, length };
  return { values: values as string[], length };
};

/** Reads what a person typed: conditions such as `total>100`, and all other words as a plain search. */
export const readQuery = (query: string, fields: readonly GridField[]): GridQuery & { problems: QueryProblem[] } => {
  const words: string[] = [];
  const filters: GridFilter[] = [];
  const problems: QueryProblem[] = [];
  const condition = new RegExp(`^([^:=<>"“”«»]+?)\\s*(${SIGN})\\s*`);
  let rest = query.trim();
  while (rest) {
    const start = condition.exec(rest);
    const field = start ? fieldNamed(fields, start[1]!) : undefined;
    let length = 0;
    if (start && field) {
      const value = readValue(field, rest.slice(start[0].length));
      length = start[0].length + value.length;
      const is = signs[start[2]!];
      const isOrdered = field.kind === 'number' || field.kind === 'date';
      if ('problem' in value) problems.push({ kind: value.problem, part: value.part, field });
      else if (is && (!isOrdered || value.values.length > 1)) problems.push({ kind: 'value', part: start[2]!, field });
      else filters.push({ field: field.id, is: is ?? (field.kind === 'choice' ? 'oneOf' : value.values.length > 1 ? 'between' : field.kind === 'text' && start[2] === ':' ? 'has' : 'is'), values: value.values });
    } else {
      const quoted = QUOTED.exec(rest);
      const word = quoted?.[0] ?? /^\S+/.exec(rest)![0];
      const name = new RegExp(`^([^:=<>\\d]+)(?:${SIGN})`).exec(word)?.[1];
      length = word.length;
      if (!quoted && name) problems.push({ kind: 'field', part: name });
      else if (quoted?.[1] ?? word) words.push(quoted?.[1] ?? word);
    }
    rest = rest.slice(length).trimStart();
  }
  return { text: words.join(' ').trim(), filters, problems };
};

/* Between Arabic words a date keeps its order with slashes, not with dashes. */
const dayFirst = (date: string) => date.split('-').toReversed().join('/');
const quote = (text: string) => `"${text.replace(/["“”«»]/g, ' ').trim()}"`;

/** Writes the query that `readQuery` reads as these conditions. */
export const writeQuery = ({ text, filters }: GridQuery, fields: readonly GridField[]): string => {
  const parts = filters.flatMap(({ field: id, is, values }) => {
    const field = fields.find(one => one.id === id);
    if (!field || !values.length) return [];
    const shown = field.kind === 'choice' ? values.map(value => field.options?.find(one => one.value === value)?.text ?? value).join(/\p{Script=Arabic}/u.test(field.title) ? '، ' : ', ') : field.kind === 'text' ? quote(values[0]!) : (field.kind === 'date' ? values.map(dayFirst) : values).join('..');
    return [`${field.title}${written[is]}${shown}`];
  });
  const plain = text.trim();
  /* A word that looks like a condition stays a word. */
  if (plain) parts.push(new RegExp(SIGN).test(plain) ? quote(plain) : plain);
  return parts.join(' ');
};

export interface Suggestion {
  /** Replaces the text from here to the caret. */
  from: number;
  insert: string;
  text: string;
  detail?: string | undefined;
}
/** What can come next at the caret: the values of a choice after its name, otherwise the names of the columns. */
export const suggest = (before: string, fields: readonly GridField[]): Suggestion[] => {
  /* Inside quotes everything is a plain word. */
  if ((before.match(/["“”«»]/g)?.length ?? 0) % 2) return [];
  const last = new RegExp(`(${SIGN})(?!.*(?:${SIGN}))`).exec(before);
  if (last) {
    const names = [...before.slice(0, last.index).matchAll(/\S+/g)];
    const field = names.map(({ index }) => fieldNamed(fields, before.slice(index, last.index))).find(Boolean);
    const from = last.index + last[0].length;
    const value = before.slice(from);
    if (field?.kind === 'choice') {
      const options = field.options ?? [];
      const comma = Math.max(value.lastIndexOf(','), value.lastIndexOf('،')) + 1;
      const typed = value.slice(comma);
      const known = optionAt(options, typed.trimStart());
      const isDone = known !== null && /\s/.test(typed.trimStart().slice(known.length));
      const start = from + comma + (typed.length - typed.trimStart().length);
      if (!isDone) {
        const items = options.map(option => ({ option, title: option.text, ...(option.other ? { other: option.other } : {}) }));
        return (typed.trim() ? search(items, typed) : items).map(({ option }) => ({ from: start, insert: `${option.text} `, text: option.text }));
      }
    } else if (field && !/\S\s/.test(value)) return [];
  }
  const word = /\S*$/.exec(before)![0];
  const items = fields.map(field => ({ field, title: field.title, ...(field.other ? { other: field.other } : {}) }));
  return (word ? search(items, word) : items).map(({ field }) => ({ from: before.length - word.length, insert: `${field.title}:`, text: field.title }));
};
