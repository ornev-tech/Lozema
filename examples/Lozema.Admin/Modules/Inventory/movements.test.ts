import { expect, test } from 'vitest';
import { movementFields, NO_FILTERS, readFilters, toRequest, writeFilters } from './movements.ts';
import { readTyped } from '../Shared/words.ts';

const known = { Kinds: { reserve: 'حجز لطلب' }, Warehouses: { 1: 'الرئيسي' } };

test('filters come back from the address, and what is not known is left out', () => {
  const all = { ...NO_FILTERS, q: 'FU-1007', kind: 'reserve', warehouse: '1', from: '2026-12-01', to: '2026-12-22' };
  expect(readFilters(writeFilters(all), known)).toEqual(all);
  expect(readFilters('?kind=toString&warehouse=9&from=x', known)).toEqual(NO_FILTERS);
});

test('words, conditions, the lists and the days are one request', () => {
  const { asked } = readTyped('كرسي OnHandChange<0 WarehouseId:الرئيسي', movementFields(field => field, known));
  expect(toRequest({ ...NO_FILTERS, asked, kind: 'reserve', warehouse: '1', from: '2026-12-01' }, 'Asia/Riyadh')).toEqual({
    ContainsText: 'كرسي',
    EqualityFilter: { Kind: 'reserve', WarehouseId: 1 },
    Criteria: [[['Time'], '>=', '2026-11-30T21:00:00.000Z'], 'and', [[['OnHandChange'], '<', 0], 'and', [['WarehouseId'], 'in', [[1]]]]],
  });
});
