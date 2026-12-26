import { expect, test } from 'vitest';
import { modulesOf } from '../../../docs/library/site/groups/combined-fields/barcode-picture';
import { checkBarcode, isChecked, readLine, readPicture } from './barcode';

/* EAN-8: the left four digits as the first of thirteen, never turned. */
const EIGHT = '1010001011010111101111010110111010101001110111001010001001011100101';
/** One line across a code, as a camera sees it: `scale` pixels for each module, with light on both sides. */
const line = (modules: string, scale: number, { dark = 20, light = 230, quiet = 10 } = {}) => {
  const all = `${'0'.repeat(quiet)}${modules}${'0'.repeat(quiet)}`;
  return Array.from({ length: Math.round(all.length * scale) }, (_, at) => (all[Math.floor(at / scale)] === '1' ? dark : light));
};
const withCheck = (twelve: string) => `${twelve}${Array.from({ length: 10 }, (_, digit) => digit).find(digit => isChecked(`${twelve}${digit}`))}`;

test('the last digit is checked for each length', () => {
  for (const right of ['2001234567893', '96385074', '036000291452', '10614141000415']) expect(isChecked(right), right).toBe(true);
  expect(isChecked('2001234567890')).toBe(false);
});

test('what is typed is cleaned and judged', () => {
  expect(checkBarcode(' ٢٠٠-1234 567893 ', ['ean-13'])).toEqual({ value: '2001234567893', problem: null });
  expect(checkBarcode('96385074', ['ean-13'])).toEqual({ value: '96385074', problem: 'wrongLength' });
  expect(checkBarcode('2001234567890', ['ean-13']).problem).toBe('wrongCheck');
  expect(checkBarcode('LZ-7', ['ean-13']).problem).toBe('notDigits');
  expect(checkBarcode('LZ-7', ['any'])).toEqual({ value: 'LZ-7', problem: null });
  expect(checkBarcode('  ', ['ean-13'])).toEqual({ value: null, problem: null });
});

test('codes with every first digit are read from both sides and at many sizes', () => {
  for (let first = 0; first < 10; first++) {
    const code = withCheck(`${first}98765432${first}10`.slice(0, 12));
    for (const scale of [1.5, 2, 3.3, 7]) {
      expect(readLine(line(modulesOf(code), scale)), `${code} ${scale}`).toBe(code);
      expect(readLine(line(modulesOf(code), scale).toReversed()), `${code} ${scale} turned`).toBe(code);
    }
  }
});

test('eight digits are read too', () => {
  expect(readLine(line(EIGHT, 3))).toBe('96385074');
});

test('a shadow, weak ink and noise do no harm', () => {
  const code = '2001234567893';
  const clean = line(modulesOf(code), 4, { dark: 70, light: 170 });
  expect(readLine(clean.map((one, at) => one * (1 - (at / clean.length) * 0.5)))).toBe(code);
  expect(readLine(clean.map((one, at) => one + ((at * 7919) % 17) - 8))).toBe(code);
});

test('what is no barcode gives nothing', () => {
  expect(readLine(line('', 4))).toBeNull();
  expect(readLine(line(modulesOf('2001234567890'), 3))).toBeNull();
  /* Without light at its sides it may be a part of something longer. */
  expect(readLine(line(modulesOf('2001234567893'), 3, { quiet: 0 }))).toBeNull();
  /* Random stripes must not become a number. */
  let seed = 7;
  const random = () => (seed = (seed * 48271) % 2147483647) / 2147483647;
  for (let round = 0; round < 3000; round++) expect(readLine(line(Array.from({ length: 95 }, () => (random() > 0.5 ? '1' : '0')).join(''), 2))).toBeNull();
});

test('in a picture it may lie across or upright', () => {
  const row = line(modulesOf('2001234567893'), 3);
  const [width, height] = [row.length, 90];
  const across = new Uint8ClampedArray(width * height * 4);
  const upright = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) {
    across.fill(row[x]!, (y * width + x) * 4, (y * width + x) * 4 + 4);
    upright.fill(row[x]!, (x * height + y) * 4, (x * height + y) * 4 + 4);
  }
  expect(readPicture({ data: across, width, height })).toBe('2001234567893');
  expect(readPicture({ data: upright, width: height, height: width })).toBe('2001234567893');
});
