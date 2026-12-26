/* What people see in the field, and what is stored. Stored are the ids of the fields; seen are their names, each one kept apart from what
   stands around it, so that an Arabic name does not turn the order of the formula around. */
import { tokensOf, type FormulaField } from './language';

/** They cannot be seen. What stands between them keeps its own direction. */
const APART = '\u2068';
const END = '\u2069';
const HIDDEN = /[\u2066-\u2069\u200E\u200F]/gu;
export const visible = (text: string): string => text.replaceAll(HIDDEN, '');

/** The name of each field as it stands in the formula: without brackets, and with the id where two have the same name. */
export const labelsOf = (fields: readonly FormulaField[]): Map<string, string> => {
  const plain = fields.map(field => field.name.replaceAll('[', '(').replaceAll(']', ')').trim());
  return new Map(fields.map((field, at) => [field.id, plain.filter(name => name === plain[at]).length > 1 ? `${plain[at]} (${field.id})` : plain[at]!]));
};

export const toShown = (stored: string, labels: ReadonlyMap<string, string>): string =>
  tokensOf(stored).map(({ kind, text }) => {
    if (kind !== 'field' || !text.endsWith(']')) return text;
    const id = text.slice(1, -1);
    return `${APART}[${labels.get(id) ?? id}]${END}`;
  }).join('');

const LATIN: Record<string, string> = { '٫': '.', '،': ',', '؛': ';', '×': '*', '÷': '/', '−': '-' };
/** Takes names, Arabic digits and the signs of an Arabic keyboard, outside of text in quotes. */
export const toStored = (shown: string, labels: ReadonlyMap<string, string>): string => {
  const ids = new Map([...labels].map(([id, label]) => [label, id]));
  const plain = tokensOf(visible(shown)).map(({ kind, text }) => (kind === 'text' || kind === 'field' ? text : text.replaceAll(/[٠-٩۰-۹]/gu, digit => `${digit.codePointAt(0)! % 16}`).replaceAll(/[٫،؛×÷−]/gu, sign => LATIN[sign]!))).join('');
  /* A second look, because digits that were changed may now belong together. */
  return tokensOf(plain).map(({ kind, text }) => {
    if (kind !== 'field' || !text.endsWith(']')) return text;
    const name = text.slice(1, -1).trim();
    return `[${ids.get(name) ?? name}]`;
  }).join('');
};

/** Where the caret goes when the text was written anew. */
export const caretIn = (before: string, caret: number, after: string, labels: ReadonlyMap<string, string>): number => {
  if (visible(before).length !== visible(after).length) return toShown(toStored(before.slice(0, caret), labels), labels).length;
  let left = visible(before.slice(0, caret)).length;
  let at = 0;
  while (at < after.length && (left > 0 || after[at] === END)) {
    if (visible(after[at]!)) left -= 1;
    at += 1;
  }
  return at;
};

/** The field that ends or begins at the caret, so that one press of Backspace or Delete takes all of it. */
export const fieldBeside = (shown: string, caret: number, key: string): [from: number, to: number] | null => {
  if (key === 'Backspace' && shown[caret - 1] === END) return [shown.lastIndexOf(APART, caret), caret];
  if (key === 'Delete' && shown[caret] === APART) return [caret, shown.indexOf(END, caret) + 1];
  return null;
};

export interface Asked {
  /** What was typed so far. */
  query: string;
  /** The place that a choice takes. */
  from: number;
  /** After an open bracket only fields fit. */
  isField: boolean;
}
/** What is being written before the caret, when a list can help. */
export const askedAt = (shown: string, caret: number): Asked | null => {
  const last = tokensOf(shown.slice(0, caret)).at(-1);
  if (!last || last.kind === 'text' || last.kind === 'number') return null;
  if (last.kind === 'field') return last.text.endsWith(']') ? null : { query: visible(last.text.slice(1)), from: last.from - (shown[last.from - 1] === APART ? 1 : 0), isField: true };
  const word = /[\p{L}\p{M}][\p{L}\p{M}\p{N}_]*$/u.exec(shown.slice(0, caret));
  return word ? { query: word[0], from: word.index, isField: false } : null;
};

/** The function around the caret, and which of its values is being written, from 0. */
export const callAt = (shown: string, caret: number): { name: string; at: number } | null => {
  const open: { name: string; at: number }[] = [];
  let before = '';
  for (const { kind, text } of tokensOf(shown.slice(0, caret))) {
    if (kind === 'space') continue;
    if (text === '(') open.push({ name: before, at: 0 });
    else if (text === ')') open.pop();
    else if ((text === ',' || text === ';') && open.length) open.at(-1)!.at += 1;
    before = kind === 'name' ? text.toUpperCase() : '';
  }
  return open.findLast(({ name }) => name) ?? null;
};
