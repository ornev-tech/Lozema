import fs from 'node:fs';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { colorPairs, halyRedPairs, type ColorPair } from '../tokens/color-pairs';
import { MODES, readTokens } from '../tokens/read-tokens';
import { launch } from '../lib/browser.mjs';

const read = (path: string) => fs.readFileSync(new URL(path, import.meta.url), 'utf8');
const approved = JSON.parse(read('../tokens/approved-tokens.json')) as { values: number; modes: Record<string, Record<string, Record<string, string>>> };
const locked = JSON.parse(read('../tokens/locked-blue-tokens.json')) as { data: Record<string, string> };
const weak = JSON.parse(read('../tokens/known-weak-pairs.json')) as Record<string, string[]>;
/* The built file has short color forms, for example #fff. Values are compared from the sources, the way the browser resolves them. */
const sources = ['tokens/palette', 'tokens/scale', 'tokens/component-defaults', ...['haly', 'haly-red', 'white', 'blue', 'blue-classic', 'blue-dark', 'contrast'].map(t => `themes/${t}/theme`)];
const css = sources.map(f => read(`../../src/Lozema.Core/${f}.css`)).join('\n');

const flat: Record<string, string> = {};
for (const [mode, languages] of Object.entries(approved.modes)) for (const [language, tokens] of Object.entries(languages)) for (const [name, value] of Object.entries(tokens)) flat[`${mode}|${language}|${name}`] = value;
const names = Object.keys(approved.modes['haly']!['ar']!);

/* Spaces and the outer form of a value do not matter, its content does. */
const same = (a = '', b = '') => a.replace(/\s+/g, ' ').replace(/ ?([,/()]) ?/g, '$1') === b.replace(/\s+/g, ' ').replace(/ ?([,/()]) ?/g, '$1');
const differences = (before: Record<string, string>, now: Record<string, string>) => Object.keys(before).filter(k => !same(before[k], now[k]));

let browser: Browser;
let page: Page;
beforeAll(async () => {
  browser = await launch();
  page = await browser.newPage();
  await page.setContent(`<style>${css}</style>`);
});
afterAll(() => browser?.close());

describe('token values', () => {
  test('all six themes and high contrast equal the approved preview', async () => {
    expect(Object.keys(flat)).toHaveLength(approved.values);
    expect(differences(flat, await readTokens(page, names))).toEqual([]);
  });

  test('the 2,136 locked blue values did not change', async () => {
    expect(Object.keys(locked.data)).toHaveLength(2136);
    const now = await readTokens(page, [...new Set(Object.keys(locked.data).map(k => k.split('|')[2]!))]);
    expect(differences(locked.data, now)).toEqual([]);
  });

  test('the built file, which writes the raw colors into the roles, gives every role the same color as the sources', async () => {
    const built = await browser.newPage();
    await built.setContent(`<style>${read('../../src/Lozema.Core/dist/lozema-core.css').replaceAll('</', '<\\/')}</style>`);
    const raw = /^--lozema-(b|h|hr|blue|cyan|gray|green|neutral|purple|red|white)-.*/;
    const roles = names.filter(name => !raw.test(name) || name.startsWith('--lozema-neutral-') && !/\d$/.test(name));
    const colors = (where: Page) => where.evaluate(([modes, list]) => {
      const probe = document.body.appendChild(document.createElement('i'));
      const found = modes.flatMap(mode => {
        document.documentElement.dataset['lzTheme'] = mode;
        return list.filter(name => CSS.supports('color', getComputedStyle(probe).getPropertyValue(name).trim())).map(name => {
          probe.style.color = `var(${name})`;
          return `${mode} ${name} ${getComputedStyle(probe).color}`;
        });
      });
      probe.remove();
      return found;
    }, [[...MODES], roles] as const);
    const expected = await colors(page);
    expect(expected.length).toBeGreaterThan(700);
    expect(await colors(built)).toEqual(expected);
    await built.close();
  });

  test('a planted change is caught', async () => {
    const other = await browser.newPage();
    await other.setContent(`<style>${css}[data-lz-theme=azure-dark]{--lozema-bg-page:#010203}</style>`);
    const found = differences(flat, await readTokens(other, names));
    expect(found).toContain('azure-dark|ar|--lozema-bg-page');
    expect(found.every(k => k.startsWith('azure-dark'))).toBe(true);
    await other.close();
  });

  test('a page that names no theme shows the default, Haly Blue', async () => {
    const other = await browser.newPage();
    await other.setContent(`<html lang="ar" dir="rtl"><head><style>${css}</style></head></html>`);
    const now = await other.evaluate(list => Object.fromEntries(list.map(n => [`azure-accessible|ar|${n}`, getComputedStyle(document.documentElement).getPropertyValue(n).trim()])), names);
    expect(Object.keys(now).filter(k => !same(flat[k], now[k]))).toEqual([]);
    await other.close();
  });
});

const lowContrast = (pairs: readonly ColorPair[], mode: string) =>
  page.evaluate(
    ([list, theme]) => {
      document.documentElement.dataset['lzTheme'] = theme;
      const probe = document.body.appendChild(document.createElement('i'));
      type Rgb = [number, number, number];
      /* A see-through mark lies on the surface of its pair, a see-through surface on the menu or the header. */
      const color = (name: string, under = name.startsWith('nav-') && name !== 'nav-bg' ? 'nav-bg' : 'header-bg'): Rgb => {
        probe.style.color = `var(--lozema-${name})`;
        const [r = 0, g = 0, b = 0, a = 1] = getComputedStyle(probe).color.match(/[\d.]+/g)!.map(Number);
        if (a === 1) return [r, g, b];
        const below = color(under);
        return [r, g, b].map((v, i) => Math.round(v * a + below[i]! * (1 - a))) as Rgb;
      };
      const light = (c: Rgb) => {
        const [r, g, b] = c.map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as Rgb;
        return 0.2126 * r + 0.7152 * g + 0.0722 * b;
      };
      const out = list.flatMap(([mark, surface, least]) => {
        const [x, y] = [light(color(mark, surface)), light(color(surface))];
        return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05) < least ? [`${mark} on ${surface}`] : [];
      });
      probe.remove();
      return out;
    },
    [pairs, mode] as const,
  );

/* WCAG asks for no contrast on the edge of a button with a label or on disabled text. Haly Teal keeps both anyway. */
describe('contrast', () => {
  test.each(MODES)('%s: every color pair is strong enough, or is a listed weak pair', async mode => {
    const needed = mode === 'haly' ? colorPairs : colorPairs.filter(([mark, , , where]) => mark !== 'button-border' && !where.includes('not required'));
    const pairs = mode === 'haly-red' ? [...needed, ...halyRedPairs] : needed;
    expect((await lowContrast(pairs, mode)).toSorted()).toEqual((weak[mode] ?? []).toSorted());
  });
});
