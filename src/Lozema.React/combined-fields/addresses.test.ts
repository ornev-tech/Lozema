import { expect, test } from 'vitest';
import { addressCountries, addressLines, checkAddress, type Address } from './addresses';
import { inUnit } from './QuantityInput';
import { rangeLength } from './TimeRangePicker';

const riyadh: Address = { country: 'SA', building: '2929', street: 'شارع العليا', district: 'العليا', city: 'الرياض', region: 'SA-01', postalCode: '12211', secondary: '7411', short: 'RRRD2929' };

test('a Saudi address has its own parts and lines', () => {
  expect(checkAddress(riyadh)).toEqual({});
  expect(addressLines(riyadh, 'ar')).toEqual(['2929 شارع العليا', 'العليا', 'الرياض 12211 7411', 'الرياض', 'RRRD2929', 'المملكة العربية السعودية']);
  expect(checkAddress({ country: 'SA', building: '29', postalCode: '1221a', short: 'RRR2929' })).toEqual({ building: 'wrong', postalCode: 'wrong', short: 'wrong', street: 'missing', district: 'missing', city: 'missing' });
  expect(checkAddress({ ...riyadh, building: '٢٩٢٩' })).toEqual({});
});

test('an Egyptian postal code has five or seven digits', () => {
  const cairo: Address = { country: 'EG', region: 'EG-C', city: 'Nasr City', street: 'Makram Ebeid Street', building: '14', floor: '3', unit: '12' };
  for (const [postalCode, wrong] of [['11765', undefined], ['4450113', undefined], ['117650', 'wrong']] as const) expect(checkAddress({ ...cairo, postalCode }).postalCode).toBe(wrong);
  expect(addressLines(cairo, 'en')).toEqual(['14 Makram Ebeid Street', 'Floor 3, Apartment 12', 'Nasr City', 'Cairo', 'Egypt']);
});

test('a region belongs to its country, and an unknown country gets the general form', () => {
  expect(checkAddress({ ...riyadh, region: 'EG-C' }).region).toBe('wrong');
  expect(checkAddress({ country: 'FR', street: '1 rue de Rivoli', city: 'Paris' })).toEqual({});
  expect(addressLines({ country: 'FR' }, 'en')).toEqual([]);
});

test('every part of a country stands on its label once', () => {
  for (const [country, { parts, lines }] of Object.entries(addressCountries)) expect(lines.flat().toSorted(), country).toEqual(parts.map(({ name }) => name).toSorted());
});

test('units convert without the errors of a computer', () => {
  expect(inUnit(1.1, 1000, 1, 6)).toBe(1100);
  expect(inUnit(0.3, 1000, 1, 6)).toBe(300);
  expect(inUnit(1, 1, 3, 6)).toBe(0.333333);
  expect(inUnit(2, 453.59237, 1000, 3)).toBe(0.907);
});

test('a range may cross midnight', () => {
  expect(rangeLength({ from: '09:00', to: '17:30' })).toBe(510);
  expect(rangeLength({ from: '22:00', to: '07:00' })).toBe(-900);
  expect(rangeLength({ from: '22:00', to: '07:00' }, true)).toBe(540);
  expect(rangeLength({ from: '08:00', to: '08:00' }, true)).toBe(1440);
  expect(rangeLength({ from: '08:00', to: null })).toBeNull();
});
