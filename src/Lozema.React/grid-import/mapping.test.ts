import { expect, test } from 'vitest';
import { guessMapping, mappingProblems } from './mapping';

const fields = [{ id: 'name', title: 'اسم المنتج', also: ['Product name'], required: true }, { id: 'sku', title: 'رمز المنتج', required: true }, { id: 'price', title: 'السعر', also: ['Price'] }];

test('columns are found by any of their names, each one once', () => {
  expect(guessMapping(fields, ['PRICE', 'إسم  المنتج', 'SKU', 'Product_Name'])).toEqual({ name: 1, sku: 2, price: 0 });
  expect(guessMapping(fields, ['color', ''])).toEqual({ name: null, sku: null, price: null });
});

test('a required field needs a column, and no column is used twice', () => {
  expect(mappingProblems(fields, { name: 0, sku: null, price: 0 })).toEqual({ sku: 'needColumn', price: 'twice' });
  expect(mappingProblems(fields, { name: 0, sku: 1, price: null })).toEqual({});
});
