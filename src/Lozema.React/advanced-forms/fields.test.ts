import { describe, expect, test } from 'vitest';
import { readColor, textOn } from './color';
import { callingCodes, readPhone, splitPhone } from './countries';
import { caretAfter, readMask, showMask } from './mask';

describe('phone numbers', () => {
  test('every country has a name in both languages and a code that leads back to it', () => {
    expect(callingCodes.size).toBeGreaterThan(235);
    for (const [country, code] of callingCodes) {
      for (const language of ['ar', 'en']) expect(new Intl.DisplayNames(language, { type: 'region', fallback: 'none' }).of(country), country).toBeTruthy();
      expect(splitPhone(`+${code}5551234`, country)?.country, country).toBe(country);
    }
  });
  test('a national and an international number become the same', () => {
    const riyadh = { value: '+966112345678', country: 'SA', problem: null };
    for (const typed of ['0112345678', '112345678', '011 234-5678', '+966 11 234 5678', '00966112345678', '+9660112345678']) expect(readPhone(typed, 'SA'), typed).toEqual(riyadh);
    /* The code wins over the country that was chosen. */
    expect(readPhone('+20 2 2345 6789', 'SA')).toEqual({ value: '+20223456789', country: 'EG', problem: null });
    /* In Italy the zero belongs to the number. */
    expect(readPhone('06 1234 5678', 'IT').value).toBe('+390612345678');
  });
  test('countries with the same code: the chosen one stays', () => {
    expect([splitPhone('+16135551234', 'CA')?.country, splitPhone('+16135551234', 'SA')?.country, splitPhone('+77012345678', 'KZ')?.country]).toEqual(['CA', 'US', 'KZ']);
    expect(splitPhone('+18765551234', 'US')).toEqual({ country: 'JM', code: '1876', rest: '5551234' });
  });
  test('what is wrong is said', () => {
    expect(['abc', '+999123456', '12', '1'.repeat(14), ''].map(typed => readPhone(typed, 'SA').problem)).toEqual(['notPhone', 'noCode', 'shortPhone', 'longPhone', null]);
  });
});

describe('masks', () => {
  const mask = 'AA ## (####)';
  test('signs come and go by themselves, digits of both scripts are taken', () => {
    expect(readMask(mask, 'sa٠٣ (8000)')).toEqual({ value: 'SA038000', more: false });
    expect(['', 'S', 'SA', 'SA0', 'SA038', 'SA038000'].map(value => showMask(mask, value))).toEqual(['', 'S', 'SA', 'SA 0', 'SA 03 (8', 'SA 03 (8000']);
    expect(readMask(mask, '1SA!0')).toEqual({ value: 'SA0', more: false });
    expect(readMask(mask, 'SA0380001')).toEqual({ value: 'SA038000', more: true });
  });
  test('the caret stands behind the letter that was typed', () => {
    expect([0, 2, 3, 5].map(count => caretAfter(mask, count))).toEqual([0, 2, 4, 8]);
  });
});

test('colors: the ways to write one, and the text that can be read on it', () => {
  expect(['#138296', '138296', '#FFF', '١٣٨٢٩٦', 'red', '#12', '#1234567'].map(readColor)).toEqual(['#138296', '#138296', '#ffffff', '#138296', null, null, null]);
  expect(textOn('#ffffff')).toEqual({ white: false, contrast: 21 });
  expect(textOn('#000000')).toEqual({ white: true, contrast: 21 });
  expect(textOn('#138296')).toMatchObject({ white: false });
});
