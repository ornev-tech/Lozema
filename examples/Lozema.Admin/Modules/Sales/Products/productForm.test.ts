import { expect, test } from 'vitest';
import { changes, formOf, mergeOver, missingFields, NEW_PRODUCT, priceWithTax } from './productForm.ts';

const saved = formOf({ ProductId: 1, Code: 'FU-1007', ArabicName: 'كرسي', CategoryId: 3, Status: 'active', Price: 100, TaxRate: 15, Stock: 4, Reserved: 1, Available: 3, StockState: 'enough', AvailableSince: '2026-01-05T00:00:00.000', LastChanged: '' });

test('only what changed is sent, also when a value is emptied', () => {
  expect(changes(saved, saved)).toEqual({});
  expect(changes(saved, { ...saved, AvailableSince: null, Note: 'خشب' })).toEqual({ AvailableSince: null, Note: 'خشب' });
  expect(saved.AvailableSince).toBe('2026-01-05');
});

test('empty required fields are found in the order of the page, and 0 is not empty', () => {
  expect(missingFields({ ...NEW_PRODUCT, ArabicName: ' ' })).toEqual(['ArabicName', 'Code', 'CategoryId', 'Price']);
  expect(missingFields({ ...saved, Price: 0 })).toEqual([]);
});

test('the change of somebody else is taken over, and the own one stays', () => {
  const theirs = { ...saved, Price: 90, LowStockLimit: 7 };
  expect(mergeOver(saved, { ...saved, Note: 'خشب' }, theirs)).toEqual({ form: { ...theirs, Note: 'خشب' }, both: [] });
  expect(mergeOver(saved, { ...saved, Price: 80 }, theirs)).toEqual({ form: { ...theirs, Price: 80 }, both: ['Price'] });
  expect(mergeOver(saved, { ...saved, Price: 90 }, theirs).both).toEqual([]);
});

test('the price with tax is rounded as money', () => {
  expect([priceWithTax({ Price: 640.5, TaxRate: 15 }), priceWithTax({ Price: 0.1, TaxRate: 15 }), priceWithTax({ Price: 10, TaxRate: 0 }), priceWithTax({ Price: null, TaxRate: 15 })]).toEqual([736.58, 0.12, 10, null]);
});
