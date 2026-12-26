import { normalize } from '@lozema/core';

/** So many codes are asked for at once, so that no single request is too long for a server. */
export const CODES_AT_ONCE = 500;

/** The codes of a pasted text, such as a column of a spreadsheet: one on each line, or apart by tabs, commas and semicolons, also the Arabic ones. Digits become Latin, zeros at the start stay, and a code that comes again is told once. */
export const readCodes = (text: string): { codes: string[]; twice: string[] } => {
  const codes = new Map<string, string>();
  const twice = new Map<string, string>();
  for (const part of text.split(/[\n\r\t,;،؛]/)) {
    const code = part
      .replaceAll(/[\u200B-\u200F\u202A-\u202E\u2066-\u2069\uFEFF]/g, '')
      .replaceAll(/[٠-٩۰-۹]/g, digit => String(digit.charCodeAt(0) % 16))
      .trim();
    if (!code) continue;
    const key = normalize(code);
    if (codes.has(key)) twice.set(key, codes.get(key)!);
    else codes.set(key, code);
  }
  return { codes: [...codes.values()], twice: [...twice.values()] };
};

/** The parts of a long list, one request for each. */
export const inParts = <One>(all: readonly One[], size = CODES_AT_ONCE): One[][] => Array.from({ length: Math.ceil(all.length / size) }, (_, at) => all.slice(at * size, (at + 1) * size));

/** What was asked and is not in the answer, whatever the case of its letters. */
export const missingOf = (codes: readonly string[], found: readonly { code: string }[]): string[] => {
  const known = new Set(found.map(one => normalize(one.code)));
  return codes.filter(code => !known.has(normalize(code)));
};
