import { describe, expect, test } from 'vitest';
import cases from '../../../tests/formula/cases.json';
import { askedAt, callAt, caretIn, fieldBeside, labelsOf, toShown, toStored, visible } from './display';
import { Failure, readFormula, type FormulaField, type FormulaValue } from './language';

const fields = cases.fields as Pick<FormulaField, 'id' | 'type'>[];
const values: Record<string, FormulaValue> = cases.values;
/* The server counts in tens and the page in twos, so numbers are compared to ten digits after the point. */
const plain = (value: FormulaValue) => (typeof value === 'number' ? Number(value.toFixed(10)) : value);

describe('formulas, with the cases that the server reads too', () => {
  test.each(cases.results)('$formula', ({ formula, result }) => {
    const { formula: ready, problem } = readFormula(formula, fields);
    expect(problem).toBeUndefined();
    expect(plain(ready!.run(values, cases.today))).toBe(plain(result));
  });
  test.each(cases.failures)('no result: $formula', ({ formula, code }) => {
    const run = () => readFormula(formula, fields).formula!.run(values, cases.today);
    expect(run).toThrow(Failure);
    expect(run).toThrow(code);
  });
  test.each(cases.problems)('refused: $code $from', ({ formula, code, from, to }) => {
    expect(readFormula(formula, fields).problem).toMatchObject({ code, from, to });
  });
});

describe('the words of a formula in the field', () => {
  const labels = labelsOf([{ id: 'price', name: 'السعر', type: 'number' }, { id: 'count', name: 'العدد [قطع]', type: 'number' }, { id: 'a', name: 'اسم', type: 'text' }, { id: 'b', name: 'اسم', type: 'text' }]);
  test('names are shown and ids are stored, also where names repeat or have brackets', () => {
    for (const stored of ['[price] * [count] + 2', 'IF([a] = "[price] ٥", [b], "")', '[lost] + [', '[price']) {
      expect(toStored(toShown(stored, labels), labels)).toBe(stored);
    }
    expect(visible(toShown('[price] * [count]', labels))).toBe('[السعر] * [العدد (قطع)]');
    expect(visible(toShown('[a]', labels))).toBe('[اسم (a)]');
  });
  test('the digits and signs of an Arabic keyboard are taken, but not inside text', () => {
    expect(toStored('ROUND([السعر] × ١٢٫٥، ٢) & "١،٢"', labels)).toBe('ROUND([price] * 12.5, 2) & "١،٢"');
  });
  test('the caret stays where it was when a name is finished', () => {
    const typed = '[السعر] + 1';
    const after = toShown(toStored(typed, labels), labels);
    expect(after.slice(caretIn(typed, 7, after, labels))).toBe(' + 1');
    expect(after.slice(0, caretIn(typed, 3, after, labels))).toBe('\u2068[ال');
  });
  test('one press takes a whole field', () => {
    const shown = toShown('1 + [price]', labels);
    expect(fieldBeside(shown, shown.length, 'Backspace')).toEqual([4, shown.length]);
    expect(fieldBeside(shown, 4, 'Delete')).toEqual([4, shown.length]);
    expect(fieldBeside(shown, 2, 'Backspace')).toBeNull();
  });
  test('it knows what is being written', () => {
    expect(askedAt('1 + [ال', 7)).toMatchObject({ query: 'ال', isField: true, from: 4 });
    expect(askedAt('1 + السع', 8)).toMatchObject({ query: 'السع', isField: false, from: 4 });
    expect(askedAt('"السع', 5)).toBeNull();
    expect(callAt('IF(SUM(1, 2), 3, ', 17)).toEqual({ name: 'IF', at: 2 });
    expect(callAt('IF(SUM(1, 2', 11)).toEqual({ name: 'SUM', at: 1 });
  });
});
