/* The dark and light modules of a QR code (ISO/IEC 18004, model 2), without a library and without a server. */

/** How much of the code may be dirty or covered and still be read: about 7, 15, 25 and 30 percent. */
export type QrCorrection = 'low' | 'medium' | 'quartile' | 'high';
export const corrections = ['low', 'medium', 'quartile', 'high'] as const;

/* For versions 1 to 40: codewords for correction in one block, and the number of blocks. */
const CORRECTION: Record<QrCorrection, { bits: number; each: readonly number[]; blocks: readonly number[] }> = {
  low: {
    bits: 1,
    each: [7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30, 30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14, 15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25],
  },
  medium: {
    bits: 0,
    each: [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28],
    blocks: [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49],
  },
  quartile: {
    bits: 3,
    each: [13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30, 30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34, 34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68],
  },
  high: {
    bits: 2,
    each: [17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30],
    blocks: [1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35, 37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81],
  },
};
const LETTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';
const MOST_VERSION = 40;

/* Everything that is not a pattern of its own holds data or correction. */
const roomOf = (version: number) => {
  const marks = version === 1 ? 0 : Math.floor(version / 7) + 2;
  const taken = version === 1 ? 0 : 25 * marks * marks - 10 * marks - 55;
  return (16 * version + 128) * version + 64 - taken - (version >= 7 ? 36 : 0);
};
/** How many bytes a code of this version holds beside its correction. */
export const dataBytes = (version: number, correction: QrCorrection) => Math.floor(roomOf(version) / 8) - CORRECTION[correction].each[version - 1]! * CORRECTION[correction].blocks[version - 1]!;

type Bits = (0 | 1)[];
const push = (bits: Bits, value: number, length: number) => {
  for (let at = length - 1; at >= 0; at--) bits.push(((value >>> at) & 1) as 0 | 1);
};

/** The text in the shortest of three ways: digits alone, digits with capital letters, or UTF-8 for everything else, Arabic included. */
const written = (text: string) => {
  const bits: Bits = [];
  if (/^\d+$/.test(text)) {
    for (let at = 0; at < text.length; at += 3) {
      const part = text.slice(at, at + 3);
      push(bits, Number(part), part.length * 3 + 1);
    }
    return { mode: 1, count: text.length, lengths: [10, 12, 14], bits };
  }
  if ([...text].every(letter => LETTERS.includes(letter))) {
    for (let at = 0; at < text.length; at += 2) {
      const [first, second] = [LETTERS.indexOf(text[at]!), at + 1 < text.length ? LETTERS.indexOf(text[at + 1]!) : -1];
      if (second < 0) push(bits, first, 6);
      else push(bits, first * 45 + second, 11);
    }
    return { mode: 2, count: text.length, lengths: [9, 11, 13], bits };
  }
  const bytes = new TextEncoder().encode(text);
  for (const byte of bytes) push(bits, byte, 8);
  return { mode: 4, count: bytes.length, lengths: [8, 16, 16], bits };
};

/* Arithmetic in the field of 256 elements that the standard uses. */
const times = (a: number, b: number) => {
  let product = 0;
  for (let at = 7; at >= 0; at--) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((b >>> at) & 1) * a;
  }
  return product;
};
const divisorOf = (degree: number) => {
  const divisor = Array.from({ length: degree }, (_, at): number => (at === degree - 1 ? 1 : 0));
  let root = 1;
  for (let round = 0; round < degree; round++) {
    for (let at = 0; at < degree; at++) divisor[at] = times(divisor[at]!, root) ^ (divisor[at + 1] ?? 0);
    root = times(root, 2);
  }
  return divisor;
};
const remainderOf = (data: readonly number[], divisor: readonly number[]) => {
  const rest = divisor.map(() => 0);
  for (const byte of data) {
    const factor = byte ^ rest.shift()!;
    rest.push(0);
    for (let at = 0; at < rest.length; at++) rest[at]! ^= times(divisor[at]!, factor);
  }
  return rest;
};

/* The blocks are written byte by byte in turn, so that one stain does not cover a whole block. */
const inTurn = (data: readonly number[], version: number, correction: QrCorrection) => {
  const { each, blocks } = CORRECTION[correction];
  const [size, count, all] = [each[version - 1]!, blocks[version - 1]!, Math.floor(roomOf(version) / 8)];
  const short = count - (all % count);
  const length = Math.floor(all / count) - size;
  const divisor = divisorOf(size);
  let from = 0;
  const parts = Array.from({ length: count }, (_, at) => {
    const part = data.slice(from, from + length + (at < short ? 0 : 1));
    from += part.length;
    return { part, rest: remainderOf(part, divisor) };
  });
  const result: number[] = [];
  for (let at = 0; at <= length; at++) for (const { part } of parts) if (at < part.length) result.push(part[at]!);
  for (let at = 0; at < size; at++) for (const { rest } of parts) result.push(rest[at]!);
  return result;
};

const MASKS: readonly ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0,
  (_, y) => y % 2 === 0,
  x => x % 3 === 0,
  (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0,
  (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0,
  (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

type Grid = boolean[][];
const gridOf = (size: number): Grid => Array.from({ length: size }, () => Array.from({ length: size }, () => false));

/* Where the small squares stand that help a camera with a bent code. */
const marksOf = (version: number) => {
  if (version === 1) return [];
  const count = Math.floor(version / 7) + 2;
  const step = version === 32 ? 26 : Math.ceil((version * 4 + 4) / (count * 2 - 2)) * 2;
  return [6, ...Array.from({ length: count - 1 }, (_, at) => version * 4 + 10 - (count - 2 - at) * step)];
};

const patterns = (version: number) => {
  const size = version * 4 + 17;
  const [dark, fixed] = [gridOf(size), gridOf(size)];
  const set = (x: number, y: number, isDark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    dark[y]![x] = isDark;
    fixed[y]![x] = true;
  };
  for (let at = 0; at < size; at++) {
    set(6, at, at % 2 === 0);
    set(at, 6, at % 2 === 0);
  }
  for (const [x, y] of [[3, 3], [size - 4, 3], [3, size - 4]] as const)
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const ring = Math.max(Math.abs(dx), Math.abs(dy));
      set(x + dx, y + dy, ring !== 2 && ring !== 4);
    }
  const marks = marksOf(version);
  const last = marks.length - 1;
  marks.forEach((x, i) => marks.forEach((y, j) => {
    if ((i === 0 && j === 0) || (i === 0 && j === last) || (i === last && j === 0)) return;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(x + dx, y + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }));
  if (version >= 7) {
    let rest = version;
    for (let at = 0; at < 12; at++) rest = (rest << 1) ^ ((rest >>> 11) * 0x1f25);
    const bits = (version << 12) | rest;
    for (let at = 0; at < 18; at++) {
      const isDark = ((bits >>> at) & 1) === 1;
      const [a, b] = [size - 11 + (at % 3), Math.floor(at / 3)];
      set(a, b, isDark);
      set(b, a, isDark);
    }
  }
  return { size, dark, fixed, set };
};

/* The level of correction and the mask, twice, beside the three large squares. */
const format = (correction: QrCorrection, mask: number, size: number, set: (x: number, y: number, isDark: boolean) => void) => {
  const data = (CORRECTION[correction].bits << 3) | mask;
  let rest = data;
  for (let at = 0; at < 10; at++) rest = (rest << 1) ^ ((rest >>> 9) * 0x537);
  const bits = ((data << 10) | rest) ^ 0x5412;
  const bit = (at: number) => ((bits >>> at) & 1) === 1;
  for (let at = 0; at <= 5; at++) set(8, at, bit(at));
  set(8, 7, bit(6));
  set(8, 8, bit(7));
  set(7, 8, bit(8));
  for (let at = 9; at < 15; at++) set(14 - at, 8, bit(at));
  for (let at = 0; at < 8; at++) set(size - 1 - at, 8, bit(at));
  for (let at = 8; at < 15; at++) set(8, size - 15 + at, bit(at));
  set(8, size - 8, true);
};

const FALSE_CORNERS = ['10111010000', '00001011101'];
/** How hard a code is to read. The mask with the lowest number is taken. */
const trouble = (dark: Grid) => {
  const size = dark.length;
  let sum = 0;
  const lines = [...dark, ...dark.map((_, x) => dark.map(row => row[x]!))].map(line => line.map(Number).join(''));
  for (const line of lines) {
    for (const [run] of line.matchAll(/0{5,}|1{5,}/g)) sum += run.length - 2;
    for (const corner of FALSE_CORNERS) for (let at = line.indexOf(corner); at >= 0; at = line.indexOf(corner, at + 1)) sum += 40;
  }
  for (let y = 0; y < size - 1; y++) for (let x = 0; x < size - 1; x++) {
    const one = dark[y]![x];
    if (one === dark[y]![x + 1] && one === dark[y + 1]![x] && one === dark[y + 1]![x + 1]) sum += 3;
  }
  const count = dark.flat().filter(Boolean).length;
  return sum + Math.floor(Math.abs(count * 20 - size * size * 10) / (size * size)) * 10;
};

/** Rows of modules, true for a dark one, without the quiet edge. Null when the text does not fit into the largest code. */
export const encode = (text: string, correction: QrCorrection): boolean[][] | null => {
  const { mode, count, lengths, bits } = written(text);
  const lengthOf = (version: number) => lengths[version < 10 ? 0 : version < 27 ? 1 : 2]!;
  let version = 1;
  while (version <= MOST_VERSION && (4 + lengthOf(version) + bits.length > dataBytes(version, correction) * 8 || count >= 2 ** lengthOf(version))) version++;
  if (version > MOST_VERSION) return null;

  const all: Bits = [];
  push(all, mode, 4);
  push(all, count, lengthOf(version));
  for (const bit of bits) all.push(bit);
  const room = dataBytes(version, correction) * 8;
  push(all, 0, Math.min(4, room - all.length));
  push(all, 0, (8 - (all.length % 8)) % 8);
  for (let filler = 0xec; all.length < room; filler ^= 0xec ^ 0x11) push(all, filler, 8);
  const data = Array.from({ length: all.length / 8 }, (_, at) => Number.parseInt(all.slice(at * 8, at * 8 + 8).join(''), 2));
  const words = inTurn(data, version, correction);

  const { size, dark, fixed, set } = patterns(version);
  format(correction, 0, size, set);
  /* In pairs of columns from the right, up and down in turn, past the column of the ruler. */
  let at = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    const isUp = ((right + 1) & 2) === 0;
    for (let row = 0; row < size; row++) for (const x of [right, right - 1]) {
      const y = isUp ? size - 1 - row : row;
      if (fixed[y]![x] || at >= words.length * 8) continue;
      dark[y]![x] = ((words[at >>> 3]! >>> (7 - (at & 7))) & 1) === 1;
      at++;
    }
  }
  const tried = MASKS.map((covers, mask) => {
    const grid = dark.map((row, y) => row.map((one, x) => (fixed[y]![x] ? one : one !== covers(x, y))));
    format(correction, mask, size, (x, y, isDark) => { grid[y]![x] = isDark; });
    return { grid, sum: trouble(grid) };
  });
  return tried.reduce((best, one) => (one.sum < best.sum ? one : best)).grid;
};
