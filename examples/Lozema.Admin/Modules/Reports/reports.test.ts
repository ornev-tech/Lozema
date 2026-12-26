import { expect, test } from 'vitest';
import { daysOf, readAsked, SHAPES, showOrders, showProducts, writeAsked, type Period, type Shown } from './reports.ts';

const say = (key: string) => key;
const textsOf = ({ fields }: Shown, id: string) => fields.find(field => field.id === id)!.options!.map(option => option.text);
const own = { from: '2026-02-01', to: null };

test.each<[Period, string | null, string | null]>([
  ['ThisMonth', '2026-01-01', '2026-01-05'], ['LastMonth', '2025-12-01', '2025-12-31'], ['Last90', '2025-10-08', '2026-01-05'],
  ['ThisYear', '2026-01-01', '2026-01-05'], ['LastYear', '2025-01-01', '2025-12-31'], ['OwnDays', '2026-02-01', null],
])('%s', (period, from, to) => expect(daysOf(period, own, '2026-01-05')).toEqual({ from, to }));

test('what is asked goes into the address and back', () => {
  for (const address of ['?report=Products&period=Last90&rows=Month%2CCategory&sum=Quantity', '?report=Orders&period=OwnDays&from=2026-02-01&cancelled=1&rows=Status&across=Payment'])
    expect(writeAsked(readAsked(address, true))).toBe(address);
});

test('an address with wrong parts opens what it can, and a report without the right stays closed', () => {
  expect(readAsked('?report=Products&rows=Day,Day,Category', false)).toMatchObject({ report: 'Orders', layout: { rows: ['Day'], column: null, measure: null } });
  expect(readAsked('?period=x&rows=x&from=x', true)).toEqual({ report: 'Orders', period: 'ThisYear', days: { from: null, to: null }, cancelled: false, layout: SHAPES.Orders.first });
  expect(readAsked('?rows=Status&across=Status&sum=Quantity', true).layout).toEqual({ rows: ['Status'], column: null, measure: null });
});

test('days become months and days of the week', () => {
  const shown = showOrders([{ Day: '2026-12-22', Status: 'new', Payment: 'card', Orders: 2, Total: 5 }, { Day: '2026-11-01', Status: 'done', Payment: 'cash', Orders: 1, Total: 7 }], { Statuses: { new: 'New', done: 'Done' }, Payments: {} }, say, { language: 'en' });
  expect(shown.records).toMatchObject([{ Month: '2026-12', WeekDay: '2', Orders: 2, Total: 5 }, { Month: '2026-11', WeekDay: '0' }]);
  expect(textsOf(shown, 'Month')).toEqual(['November 2026', 'December 2026']);
  expect(textsOf(shown, 'WeekDay')).toEqual(['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday']);
  expect(textsOf(shown, 'Day')).toEqual(['01/11/2026', '22/12/2026']);
});

test('products of the same name stay apart, and deleted ones come last', () => {
  const row = { Month: '2026-12', CategoryId: 1, CategoryArabicName: 'فئة', Lines: 1, Quantity: 1, Amount: 1 };
  const shown = showProducts([{ Month: '2026-12', Lines: 1, Quantity: 1, Amount: 1 }, { ...row, ProductId: 2, ArabicName: 'كرسي' }, { ...row, ProductId: 3, ArabicName: 'كرسي' }], say, { language: 'ar' });
  expect(shown.records.map(record => record['Product'])).toEqual(['deleted', '2', '3']);
  expect(textsOf(shown, 'Product')).toEqual(['كرسي', 'كرسي', 'Deleted']);
});
