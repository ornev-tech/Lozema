import { expect, test } from 'vitest';
import { NO_FILTERS, productFields, readFilters, toRequest, writeFilters } from './productFilters.ts';
import { inParts, nameIn, undoOf } from './products.ts';
import { readTyped } from '../../Shared/words.ts';

const known = { Statuses: { active: '' }, StockStates: { low: '' } };

test('filters come back from the address, and unknown values are none', () => {
  const all = { ...NO_FILTERS, q: 'كرسي', category: '3', status: 'active', stock: 'low', groups: ['CategoryId'] };
  expect(readFilters(writeFilters(all), known)).toEqual(all);
  expect(readFilters('?category=x&status=toString&stock=none&groups=Note', known)).toEqual(NO_FILTERS);
  expect(toRequest({ ...all, asked: { text: 'كرسي', filters: [] } }, 'UTC')).toEqual({ ContainsText: 'كرسي', EqualityFilter: { CategoryId: 3, Status: 'active', StockState: 'low' } });
});

test('a category is typed by its name and asked for by its number', () => {
  const fields = productFields(field => field, known, [{ CategoryId: 3, ArabicName: 'أثاث مكتبي', EnglishName: 'Furniture' }, { CategoryId: 4, ArabicName: 'ورق' }], 'ar');
  const { asked } = readTyped('كرسي CategoryId:اثاث مكتبي، ورق Price<200', fields);
  expect(toRequest({ ...NO_FILTERS, asked }, 'UTC')).toEqual({ ContainsText: 'كرسي', EqualityFilter: {}, Criteria: [[['CategoryId'], 'in', [[3, 4]]], 'and', [['Price'], '<', 200]] });
});

test('a long selection goes in parts, and nothing is lost', () => {
  const ids = Array.from({ length: 201 }, (_, i) => i);
  expect(inParts(ids).map(part => part.length)).toEqual([100, 100, 1]);
  expect(inParts(ids).flat()).toEqual(ids);
  expect(inParts([])).toEqual([]);
});

test('undo asks for the status before, and only if nobody changed it since', () => {
  expect(undoOf([{ ProductId: 1, Status: 'active', WasStatus: 'draft' }])).toEqual([{ ProductId: 1, Status: 'draft', WasStatus: 'active' }]);
});

test('a missing English name shows the Arabic one', () => {
  expect([nameIn('en', { ArabicName: 'أ' }), nameIn('en', { ArabicName: 'أ', EnglishName: 'A' }), nameIn('ar', { ArabicName: 'أ', EnglishName: 'A' })]).toEqual(['أ', 'A', 'أ']);
});
