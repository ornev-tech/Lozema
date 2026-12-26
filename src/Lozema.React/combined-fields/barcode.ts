import { withPlainDigits } from './digits';

/** `any` takes every text, such as the codes that a shop prints itself. */
export type BarcodeKind = 'ean-13' | 'ean-8' | 'upc-a' | 'itf-14' | 'any';
export type BarcodeProblem = 'notDigits' | 'wrongLength' | 'wrongCheck';

export const lengths = { 'ean-13': 13, 'ean-8': 8, 'upc-a': 12, 'itf-14': 14 } as const;

/** Counted from the right, every second digit weighs three. */
export const isChecked = (digits: string): boolean => [...digits].toReversed().reduce((sum, digit, index) => sum + Number(digit) * (index % 2 ? 3 : 1), 0) % 10 === 0;

/** What was typed or scanned, without spaces and hyphens and with the digits 0-9. */
export const checkBarcode = (typed: string, kinds: readonly BarcodeKind[]): { value: string | null; problem: BarcodeProblem | null } => {
  const plain = withPlainDigits(typed);
  const digits = plain.replace(/[\s-]/g, '');
  if (!digits) return { value: null, problem: null };
  const fits = kinds.some(kind => kind !== 'any' && lengths[kind] === digits.length);
  const problem = !/^\d+$/.test(digits) ? 'notDigits' : !fits ? 'wrongLength' : isChecked(digits) ? null : 'wrongCheck';
  if (problem === null) return { value: digits, problem };
  return kinds.includes('any') ? { value: plain, problem: null } : { value: digits, problem };
};

/* The widths of the four stripes of each digit, seven modules together. On the right half they are the same with dark and light exchanged. */
const WIDTHS = ['3211', '2221', '2122', '1411', '1132', '1231', '1114', '1312', '1213', '3112'].map(widths => [...widths].map(Number));
/* The first of thirteen digits is not drawn: the other six on the left say it by which of them are turned around. */
const FIRST = ['000000', '001011', '001101', '001110', '010011', '011001', '011100', '010101', '010110', '011010'];

/* The digit whose stripes these four are, and whether they are turned around. */
const digitOf = (stripes: readonly number[]): { digit: number; turned: boolean } | null => {
  const module = stripes.reduce((sum, one) => sum + one, 0) / 7;
  let best = { digit: -1, turned: false, off: 1.6 };
  for (const [digit, widths] of WIDTHS.entries())
    for (const turned of [false, true]) {
      const off = stripes.reduce((sum, one, index) => sum + Math.abs(one / module - widths[turned ? 3 - index : index]!), 0);
      if (off < best.off) best = { digit, turned, off };
    }
  return best.digit < 0 ? null : best;
};
const isEven = (stripes: readonly number[], module: number) => stripes.every(one => one > module * 0.4 && one < module * 1.9);

const readFrom = (stripes: readonly number[], half: 4 | 6): string | null => {
  const total = stripes.reduce((sum, one) => sum + one, 0);
  const module = total / (half * 14 + 11);
  const right = 3 + half * 4 + 5;
  if (!isEven(stripes.slice(0, 3), module) || !isEven(stripes.slice(3 + half * 4, right), module) || !isEven(stripes.slice(-3), module)) return null;
  const digits = [];
  let turns = '';
  for (let index = 0; index < half * 2; index++) {
    const start = index < half ? 3 + index * 4 : right + (index - half) * 4;
    const found = digitOf(stripes.slice(start, start + 4));
    if (!found) return null;
    digits.push(found.digit);
    if (index < half) turns += found.turned ? '1' : '0';
    else if (found.turned) return null;
  }
  const first = half === 4 ? (turns === '0000' ? '' : null) : FIRST.indexOf(turns);
  if (first === null || first === -1) return null;
  const code = `${first}${digits.join('')}`;
  return isChecked(code) ? code : null;
};

/** One line through a picture, as brightness from 0 to 255. Finds EAN-13, EAN-8 and UPC-A (as thirteen digits that start with 0), from either side. */
export const readLine = (line: readonly number[] | Uint8ClampedArray): string | null => {
  /* What is dark is judged by the surroundings, so that a shadow over one half does no harm. */
  const reach = Math.max(8, Math.round(line.length / 12));
  const sums = [0];
  for (const one of line) sums.push(sums.at(-1)! + one);
  const stripes: number[] = [];
  let wasDark = false;
  for (let index = 0; index < line.length; index++) {
    const [from, to] = [Math.max(0, index - reach), Math.min(line.length, index + reach)];
    const isDark = line[index]! < (sums[to]! - sums[from]!) / (to - from) - 12;
    if (index && isDark === wasDark) stripes[stripes.length - 1]!++;
    else {
      /* The first stripe is always a light one, so the dark ones have odd places. */
      if (!index && isDark) stripes.push(0);
      stripes.push(1);
    }
    wasDark = isDark;
  }
  for (const half of [6, 4] as const) {
    const count = half * 8 + 11;
    for (let start = 1; start + count <= stripes.length; start += 2) {
      const part = stripes.slice(start, start + count);
      /* Light on both sides, wider than any stripe inside. */
      const quiet = (part.reduce((sum, one) => sum + one, 0) / (half * 14 + 11)) * 4;
      if (stripes[start - 1]! < quiet || (stripes[start + count] ?? 0) < quiet) continue;
      const code = readFrom(part, half) ?? readFrom(part.toReversed(), half);
      if (code) return code;
    }
  }
  return null;
};

/** Looks along fifteen lines across the picture and fifteen down. */
export const readPicture = ({ data, width, height }: Pick<ImageData, 'data' | 'width' | 'height'>): string | null => {
  const brightness = (x: number, y: number) => {
    const at = (y * width + x) * 4;
    return data[at]! * 0.3 + data[at + 1]! * 0.59 + data[at + 2]! * 0.11;
  };
  for (let index = 0; index < 15; index++) {
    /* From the middle outwards. */
    const share = 0.5 + (index % 2 ? 1 : -1) * Math.ceil(index / 2) * 0.06;
    const [row, column] = [Math.floor(height * share), Math.floor(width * share)];
    const found = readLine(Array.from({ length: width }, (_, x) => brightness(x, row))) ?? readLine(Array.from({ length: height }, (_, y) => brightness(column, y)));
    if (found) return found;
  }
  return null;
};
