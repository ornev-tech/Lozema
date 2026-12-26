import type { Sheet } from './model';
import { MAX_COLUMNS, MAX_ROWS } from './excel';

/** Text without a word about its letters: Unicode where that is possible, or else the letters of an Arabic Windows. */
export const readLetters = (bytes: Uint8Array): string => {
  const mark = bytes[0] === 0xff && bytes[1] === 0xfe ? 'utf-16le' : bytes[0] === 0xfe && bytes[1] === 0xff ? 'utf-16be' : null;
  if (mark) return new TextDecoder(mark).decode(bytes);
  try {
    /* A piece that was cut may end inside a letter, so the end is not looked at. */
    return new TextDecoder('utf-8', { fatal: true }).decode(bytes, { stream: true });
  } catch {
    return new TextDecoder('windows-1256').decode(bytes);
  }
};

/** A table of a text file. It is separated by whatever its first line has most of. */
export const readCsv = (text: string, name: string, isCutBefore: boolean): Sheet => {
  const first = text.slice(0, text.search(/[\r\n]|$/u)).replaceAll(/"[^"]*"/gu, '');
  const by = [',', ';', '\t'].toSorted((a, b) => first.split(b).length - first.split(a).length)[0]!;
  const rows: string[][] = [[]];
  let [word, isQuoted, isCut] = ['', false, isCutBefore];
  const endWord = () => {
    rows.at(-1)!.push(word);
    word = '';
  };
  for (let at = 0; at < text.length; at++) {
    const sign = text[at]!;
    if (isQuoted) {
      if (sign !== '"') word += sign;
      else if (text[at + 1] === '"') {
        word += '"';
        at++;
      } else isQuoted = false;
    } else if (sign === '"' && word === '') isQuoted = true;
    else if (sign === by) endWord();
    else if (sign === '\n' || sign === '\r') {
      if (sign === '\r' && text[at + 1] === '\n') at++;
      endWord();
      if (rows.length === MAX_ROWS) {
        isCut ||= at + 1 < text.length;
        break;
      }
      rows.push([]);
    } else word += sign;
  }
  if (word || rows.at(-1)!.length && rows.length < MAX_ROWS) endWord();
  const full = rows.filter(row => row.some(Boolean));
  const width = Math.max(0, ...full.map(row => row.length));
  return { name, isRtl: /[\u0590-\u08ff]/u.test(full[0]?.[0] ?? ''), isCut: isCut || width > MAX_COLUMNS, rows: full.map((row, at) => Array.from({ length: Math.min(width, MAX_COLUMNS) }, (_, column) => ({ value: row[column] ? { text: row[column] } : null, columns: 1, rows: 1, isBold: at === 0 }))) };
};
