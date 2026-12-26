import { describe, expect, test } from 'vitest';
import { inParts, missingOf, readCodes } from './codes';

describe('pasted codes', () => {
  test('are read from a column, a row and a list, in both languages', () => {
    expect(readCodes('A-1\r\nA-2\tA-3, A-4; A-5،A-6؛ A-7\n\n').codes).toEqual(['A-1', 'A-2', 'A-3', 'A-4', 'A-5', 'A-6', 'A-7']);
  });
  test('keep zeros and inner spaces, and lose the rest', () => {
    expect(readCodes('  ٠٠١٢٣ \n۰۴۵\n\u200F00 7\u200E\n\uFEFFLZ 9').codes).toEqual(['00123', '045', '00 7', 'LZ 9']);
  });
  test('that come twice are told once', () => {
    expect(readCodes('LZ-1\nlz-1\n١٢\n12\n12\nLZ-2')).toEqual({ codes: ['LZ-1', '12', 'LZ-2'], twice: ['LZ-1', '12'] });
  });
  test('go to the server in parts', () => {
    const all = readCodes(Array.from({ length: 5000 }, (_, at) => `LZ-${at}`).join('\n')).codes;
    expect(inParts(all).map(part => part.length)).toEqual(Array.from({ length: 10 }, () => 500));
    expect(inParts([])).toEqual([]);
  });
  test('that the server does not name are unknown', () => {
    expect(missingOf(['LZ-1', 'lz-2', 'X'], [{ code: 'lz-1' }, { code: 'LZ-2' }])).toEqual(['X']);
  });
});
