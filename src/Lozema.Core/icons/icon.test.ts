import fs from 'node:fs';
import { expect, test } from 'vitest';
import { iconClass, iconMarkup, iconNames } from './icon';
import { iconGroups } from './library/all';
import * as library from './library/icons';
import { findIcon, registerIcons } from './names';
import { iconPaths } from './paths';

const preview = fs.readFileSync(new URL('../../../study/v1/pilot-product-page/base-app/assets/ui.js', import.meta.url), 'utf8');

test('the drawings are those of the approved preview', () => {
  const block = /const P = \{\n([\s\S]*?)\n\};/.exec(preview)![1]!;
  expect(Object.fromEntries([...block.matchAll(/(\w+): '([^']*)'/g)].map(([, name, path]) => [name, path]))).toEqual(iconPaths);
  expect(iconNames).toHaveLength(57);
});

test('only icons that point along the line of reading turn around', () => {
  expect(iconNames.filter(n => iconClass(n).includes('lz-flip')).toSorted()).toEqual(['arrow', 'back', 'first', 'last', 'list', 'next', 'out', 'panel', 'send']);
  for (const still of ['clock', 'check', 'search', 'refresh', 'history'] as const) expect(iconClass(still)).toBe('lz-icon');
});

test('an icon is decoration for a screen reader', () => expect(iconMarkup('more')).toMatch(/^<svg class="lz-icon lz-icon-dots" viewBox="0 0 24 24" aria-hidden="true"><path d="[^"]+"\/><\/svg>$/));


test('every further icon stands in one group, with a new name, words in both languages and a drawing on the grid', () => {
  const all = iconGroups.flatMap(group => group.icons);
  expect(all).toHaveLength(283);
  expect(new Set(all.map(icon => icon.name)).size).toBe(283);
  expect(all.map(icon => icon.name).toSorted()).toEqual(Object.keys(library).toSorted());
  expect(all.filter(icon => icon.name in iconPaths)).toEqual([]);
  expect(all.filter(({ words: [ar, en] }) => !/^[\u0600-\u06FF ,A-Z]+$/.test(ar) || !/^[A-Za-z ,-]+$/.test(en))).toEqual([]);
  expect(all.filter(icon => !/^M[\d\s.,+\-MmLlHhVvCcSsQqTtAaZz]+$/.test(icon.path))).toEqual([]);
});

test('vehicles and arrows turn around, clocks, checks and numbers do not', () => {
  for (const icon of [library.truck, library.login, library.undo, library.growth]) expect(iconClass(icon)).toBe('lz-icon lz-flip');
  for (const icon of [library.alarm, library.checks, library.tasks, library.numbered, library.play]) expect(iconClass(icon)).toBe('lz-icon');
});

test('a name from data finds an icon once it was registered, and never replaces one of Lozema', () => {
  const gate = { name: 'farm.gate', path: 'M4 6v12M20 6v12M4 9h16M4 15h16' };
  expect(findIcon('farm.gate')).toBeUndefined();
  registerIcons([gate, library.truck]);
  expect(iconMarkup(findIcon('farm.gate')!)).toContain(gate.path);
  expect(findIcon('truck')).toBe(library.truck);
  expect(findIcon('menu')).toBe('menu');
  expect(findIcon('toString')).toBeUndefined();
  registerIcons([{ name: 'menu', path: 'M0 0' }]);
  expect(findIcon('menu')).toBe('menu');
});
