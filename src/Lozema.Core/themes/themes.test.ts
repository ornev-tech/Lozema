import fs from 'node:fs';
import { expect, test } from 'vitest';
import { defaultTheme, isThemeId, shownTheme, themes } from './themes';

test('the six ids never change, and Haly Blue is the default', () => {
  expect(themes.map(t => t.id)).toEqual(['azure-accessible', 'haly', 'haly-red', 'lozema-white', 'azure-classic', 'azure-dark']);
  expect(defaultTheme).toBe('azure-accessible');
  expect([isThemeId('contrast'), isThemeId('haly'), isThemeId(undefined)]).toEqual([false, true, false]);
});

test('high contrast wins over the device, and the device over the named theme', () => {
  expect(shownTheme({ theme: 'haly-red' }, true)).toBe('haly-red');
  expect(shownTheme({ theme: 'haly-red', device: true }, true)).toBe('azure-dark');
  expect(shownTheme({ theme: 'haly-red', device: true }, false)).toBe('haly-red');
  expect(shownTheme({ theme: 'haly-red', device: true, contrast: true }, true)).toBe('contrast');
});

test('a page that names no theme shows the default', () => {
  const folder = new URL('./', import.meta.url);
  const styled = fs.globSync('*/*.css', { cwd: folder })
    .map(file => fs.readFileSync(new URL(file, folder), 'utf8'))
    .filter(css => css.includes(':root:not([data-lz-theme])'))
    .map(css => /\[data-lz-theme=["']?([\w-]+)/.exec(css)?.[1]);
  expect(styled).toEqual([defaultTheme]);
});
