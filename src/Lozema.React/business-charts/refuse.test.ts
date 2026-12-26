import { expect, test } from 'vitest';
import { ComboChart, type ComboChartProps } from './ComboChart';

const base: ComboChartProps = { title: 'Sales', summary: '', categoryName: 'Month', categories: ['Jan'], first: { title: 'SAR', format: String }, series: [] };
const one = { id: 'a', name: 'Sales', values: [1] };

/* A picture that would mislead is refused with words that say what to do. */
test.each([
  ['a second axis without a name', { series: [{ ...one, axis: 'second' }] }, 'uses the second axis'],
  ['columns that do not start at zero', { first: { ...base.first, cut: true }, series: [one] }, 'has to start at zero'],
  ['columns of two axes on each other', { stacked: true, second: base.first, series: [one, { ...one, id: 'b', axis: 'second' }] }, 'need the same axis'],
  ['six series', { series: ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ ...one, id })) }, 'at most 5 series'],
] satisfies readonly (readonly [string, Partial<ComboChartProps>, string])[])('%s', (_, props, words) => {
  expect(() => ComboChart({ ...base, ...props })).toThrow(words);
});
