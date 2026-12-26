/* The searching copy of a text. The original is never changed. The database uses the same steps, and both run cases.json. */

/** Vowel marks, tatweel, and marks that only steer direction or joining. */
const DROPPED = /[\u064B-\u065F\u0670]|[\u061C\u0640\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g;
const FROM = 'أإآٱىةؤئ٠١٢٣٤٥٦٧٨٩۰۱۲۳۴۵۶۷۸۹٫';
const TO = 'اااايهوي01234567890123456789.';
const joined = new Map([...FROM].map((letter, i) => [letter, TO[i]!]));

/* Each letter is worked out once. */
const letters = new Map<string, string>();
const plainLetter = (letter: string): string => {
  let plain = letters.get(letter);
  if (plain === undefined) {
    plain = /\s/.test(letter) ? ' ' : [...letter.normalize('NFKC').replace(DROPPED, '')].map(x => joined.get(x) ?? x).join('').toLowerCase();
    letters.set(letter, plain);
  }
  return plain;
};

export type PlainText = {
  text: string;
  /** For each position in `text`, the letter of the original it came from, counted in whole characters. */
  from: number[];
};

/* Every key press reads the same titles again, so the last texts are kept. The oldest leaves first. */
const KEPT = 3000;
const kept = new Map<string, PlainText>();

/** The searching copy, with the way back to the original. */
export const plainText = (original: string): PlainText => {
  const known = kept.get(original);
  if (known) return known;
  let text = '';
  const from: number[] = [];
  let i = 0;
  for (const letter of original) {
    const plain = plainLetter(letter);
    text += plain;
    for (let k = 0; k < plain.length; k++) from.push(i);
    i++;
  }
  if (kept.size >= KEPT) kept.delete(kept.keys().next().value!);
  const result = { text, from };
  kept.set(original, result);
  return result;
};

/** `أحمد` and `احمد`, `مُحَمَّد` and `محمد`, `١٢٣` and `123` become equal. */
export const normalize = (original: string): string => {
  /* A list calls this for each of its rows, so it neither notes the way back nor keeps the text: with 100,000 rows that was most of the time of a search. */
  let text = '';
  for (const letter of original) text += plainLetter(letter);
  return text.trim();
};

/** A typed number, in Arabic or Latin digits and with the separators of either. `null` when it is not a number. */
export const parseNumber = (typed: string): number | null => {
  const plain = normalize(typed).replace(/[٬,\s]/g, '').replace(/^\u2212/, '-');
  return /^-?(\d+(\.\d*)?|\.\d+)$/.test(plain) ? Number(plain) : null;
};

/** Removes hidden direction marks that arrive with pasted text. Use it before a value is stored. */
export const withoutDirectionMarks = (text: string): string => text.replace(/[\u061C\u200E\u200F\u202A-\u202E\u2066-\u2069]/g, '');
