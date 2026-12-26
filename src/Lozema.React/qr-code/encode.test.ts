import { createHash } from 'node:crypto';
import jsQR from 'jsqr';
import { expect, test } from 'vitest';
import { corrections, dataBytes, encode, type QrCorrection } from './encode';

/* A decoder that knows nothing of this code reads what it made, as the camera of a phone would. */
const readAt = (grid: boolean[][], scale: number) => {
  const quiet = 4;
  const side = (grid.length + quiet * 2) * scale;
  const pixels = new Uint8ClampedArray(side * side * 4).fill(255);
  grid.forEach((row, y) => row.forEach((isDark, x) => {
    if (!isDark) return;
    for (let dy = 0; dy < scale; dy++) for (let dx = 0; dx < scale; dx++) pixels.fill(0, ((y + quiet) * scale + dy) * side * 4 + ((x + quiet) * scale + dx) * 4, ((y + quiet) * scale + dy) * side * 4 + ((x + quiet) * scale + dx) * 4 + 3);
  }));
  return jsQR(pixels, side, side);
};
const read = (grid: boolean[][]) => readAt(grid, 4);

test('an address, digits, capital letters and Arabic are read back', () => {
  for (const text of ['https://example.com/orders/10760', '966500000000', '7', '42', 'LZ-10760 A/B', 'فاتورة رقم 10760 من شركة النور', '', 'é🙂'])
    for (const correction of corrections) expect(text === '' ? read(encode(text, correction)!)?.binaryData.length : read(encode(text, correction)!)?.data, `${text} ${correction}`).toBe(text === '' ? 0 : text);
});

/** As many letters as a code of this size holds. */
const fill = (version: number, correction: QrCorrection) => Array.from({ length: dataBytes(version, correction) - (version < 10 ? 2 : 3) }, (_, at) => String.fromCharCode(97 + ((at * 7) % 26))).join('');

test('full codes of the sizes 1 to 15 are read back', () => {
  for (let version = 1; version <= 15; version++) for (const correction of corrections) {
    const text = fill(version, correction);
    const grid = encode(text, correction)!;
    expect(grid.length).toBe(version * 4 + 17);
    expect(read(grid)?.data, `${version} ${correction}`).toBe(text);
  }
}, 60_000);

/* The decoder does not find every large code in a picture. All 160 were compared module by module with those of another generator (qrcode 1.5.4) on 2026-12-24, and were the same. */
test('the codes of all 40 sizes are those that were compared with another generator', () => {
  const sum = createHash('sha256');
  for (const correction of corrections) for (let version = 1; version <= 40; version++) sum.update(encode(fill(version, correction), correction)!.flat().map(Number).join(''));
  expect(sum.digest('hex')).toBe('08214c981a8ff149ff8692b9ff06c2ede8a56310ef0a6e64d8866bd1cbbf9ee8');
}, 60_000);

test('what is too long gives nothing', () => {
  expect(encode('a'.repeat(2953), 'low')!.length).toBe(177);
  expect(encode('a'.repeat(2954), 'low')).toBeNull();
  expect(encode('1'.repeat(7089), 'low')!.length).toBe(177);
  expect(encode('1'.repeat(7090), 'low')).toBeNull();
});

test('a damaged code is still read when the correction is high', () => {
  const grid = encode('https://example.com/orders/10760', 'high')!;
  const middle = Math.floor(grid.length / 2);
  for (let y = middle - 3; y <= middle + 3; y++) for (let x = middle - 3; x <= middle + 3; x++) grid[y]![x] = true;
  expect(read(grid)?.data).toBe('https://example.com/orders/10760');
});
