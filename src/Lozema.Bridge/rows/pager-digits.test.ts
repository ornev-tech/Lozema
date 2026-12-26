import { expect, test } from 'vitest';
import { arabicDigits } from './pager-digits.ts';

test('numbers inside a text are written in Arabic digits, and points and commas only between digits', () => {
  expect(arabicDigits('السجلات من 1 إلى 100 من 1,250')).toBe('السجلات من ١ إلى ١٠٠ من ١٬٢٥٠');
  expect(arabicDigits('1,234,567.5, 3.')).toBe('١٬٢٣٤٬٥٦٧٫٥, ٣.');
  expect(arabicDigits('/ ٢')).toBe('/ ٢');
});
