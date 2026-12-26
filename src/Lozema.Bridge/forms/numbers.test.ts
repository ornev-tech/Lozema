import { expect, test } from 'vitest';
import { latin } from './numbers.ts';

test.each([
  ['١٬٢٥٠٫٥', '.', '1250.5'],
  ['١٬٢٥٠٫٥', ',', '1250,5'],
  ['۱۲', '.', '12'],
  ['1,250.5', '.', '1,250.5'],
  ['abc', '.', 'abc'],
])('%s with "%s" is written as %s', (typed, separator, written) => expect(latin(typed, separator)).toBe(written));
