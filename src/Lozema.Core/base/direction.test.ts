import { expect, test } from 'vitest';
import { arrowStep, defaultLanguage, directionOf, isLanguage } from './direction';

test('Arabic is the default and reads from right to left', () => {
  expect([defaultLanguage, directionOf('ar'), directionOf('en')]).toEqual(['ar', 'rtl', 'ltr']);
  expect(['ar', 'en', 'AR', 'fr', '', null].filter(isLanguage)).toEqual(['ar', 'en']);
});

test('arrow keys follow the eye', () => {
  expect([arrowStep('ArrowLeft', 'rtl'), arrowStep('ArrowRight', 'rtl')]).toEqual([1, -1]);
  expect([arrowStep('ArrowLeft', 'ltr'), arrowStep('ArrowRight', 'ltr')]).toEqual([-1, 1]);
  expect([arrowStep('ArrowDown', 'rtl'), arrowStep('Enter', 'ltr')]).toEqual([0, 0]);
});
