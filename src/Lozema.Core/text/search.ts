import { normalize, plainText } from './normalize';

/** One thing that can be found. `title` counts most, `also` least. */
export type Findable = {
  title: string;
  /** The same title in the other language. */
  other?: string;
  /** A code or a short detail. */
  detail?: string;
  /** Other words people use for it, in both languages. */
  also?: string;
};

/** A piece of a text. The pieces of one text, joined, are that text. */
export type Piece = { text: string; found: boolean };

/** A match inside a word counts this much less. Such matches are shown only when no word starts with the term. */
const INSIDE = 20;

const wordsOf = (query: string) => normalize(query).split(' ').filter(Boolean);

/** Where a word starts with `term`. The article and what is joined to it do not hide the start: "منتجات" is found in "المنتجات" and "والمنتجات". */
const wordStart = (text: string, term: string): number => {
  for (let i = text.indexOf(term); i >= 0; i = text.indexOf(term, i + 1)) if (/(^|[^\p{L}\p{N}])([وفبكل]?ال|لل)?$/u.test(text.slice(0, i))) return i;
  return -1;
};

/** Lower is better, `null` when a word of the query is missing. */
const rank = (item: Findable, words: string[]): number | null => {
  const texts = [item.title, item.other, item.detail, item.also];
  let sum = 0;
  for (const word of words) {
    let best: number | null = null;
    texts.forEach((original, place) => {
      if (!original) return;
      const { text } = plainText(original);
      const at = wordStart(text, word);
      let value: number | null = null;
      if (at === 0) value = place;
      else if (at > 0) value = place + 0.5;
      else if (word.length > 2 && text.includes(word)) value = place + INSIDE;
      if (value !== null && (best === null || value < best)) best = value;
    });
    if (best === null) return null;
    sum += best;
  }
  return sum;
};

/**
 * Finds items in both languages, whatever the language of the page. Every word of the query must match.
 * The best come first; between equals the one whose whole text was typed, then the ones written exactly as typed, then the given order.
 */
export const search = <T extends Findable>(items: readonly T[], query: string): T[] => {
  const words = wordsOf(query);
  if (!words.length) return [];
  const typed = query.trim();
  const exactness = (x: T) => {
    const texts = [x.title, x.other, x.detail, x.also];
    return texts.includes(typed) ? 0 : texts.some(t => t?.includes(typed)) ? 1 : 2;
  };
  const all = items.flatMap(item => {
    const value = rank(item, words);
    return value === null ? [] : [{ item, value, exact: exactness(item) }];
  });
  const starts = all.filter(x => x.value < INSIDE);
  return (starts.length ? starts : all).toSorted((a, b) => a.value - b.value || a.exact - b.exact).map(x => x.item);
};

/** The rule for the search box of a list: every word of the query is somewhere in the texts of the row. An empty query matches. */
export const matches = (query: string, ...texts: (string | null | undefined)[]): boolean => {
  const all = plainText(texts.filter(Boolean).join(' ')).text;
  return wordsOf(query).every(word => all.includes(word));
};

/** Splits a text where the query matches, to be shown inside `<mark>`. It returns text and not markup, so nothing needs escaping. */
export const pieces = (original: string, query: string): Piece[] => {
  const { text, from } = plainText(original);
  const marked = new Set<number>();
  for (const word of wordsOf(query)) {
    const start = wordStart(text, word);
    const at = start < 0 ? text.indexOf(word) : start;
    if (at >= 0) for (let i = at; i < at + word.length; i++) marked.add(from[i]!);
  }
  const out: Piece[] = [];
  let i = 0;
  for (const letter of original) {
    const last = out.at(-1);
    /* a vowel mark stays with the letter before it */
    const found = marked.has(i) || (last?.found === true && plainText(letter).text === '');
    if (last?.found === found) last.text += letter;
    else out.push({ text: letter, found });
    i++;
  }
  return out;
};
