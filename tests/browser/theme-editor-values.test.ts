import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { highContrast, themes } from '../../src/Lozema.Core/index';
import { isChromium, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { COLOR, themePlaces, themeScenes, type ThemeScene } from './theme-scenes';

/* DS-32. Every value of the theme editor is typed into its field, and a component must then show it. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
const PARTS = 4;
/* Chromium types every value. What a value does to the style sheet is the same script everywhere, so Firefox and WebKit, which need several times as long on GitHub, type every sixth. */
const SHARE = isChromium ? 1 : 6;
const places = new Map(Object.values(themePlaces).flatMap(scene => Object.entries(scene)));
const typedFor = (key: string): string => places.get(key)?.[2] ?? COLOR[0];

/** Asks again until the answer fits, for ten seconds. */
const until = async <T>(read: () => Promise<T>, fits: (value: T) => boolean): Promise<boolean> => {
  for (const end = Date.now() + 10_000; Date.now() < end; await new Promise(done => { setTimeout(done, 15); })) if (fits(await read())) return true;
  return false;
};
const openEditor = async (): Promise<Page> => {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/en/theme-editor.html`);
  await page.locator('.te-side summary').first().waitFor();
  await page.getByLabel('Page to show').selectOption('Button');
  await page.locator('.te-side details').evaluateAll(all => { for (const one of all) (one as HTMLDetailsElement).open = true; });
  if (!await until(() => wornCss(page), css => css !== '')) throw new Error('The preview wears no draft');
  return page;
};
/** The rules of the draft that the page in the preview wears. */
const wornCss = async (page: Page): Promise<string> => {
  const frame = page.frames().find(one => one.url().includes('/stage/'));
  return frame ? frame.evaluate(() => [...(document.adoptedStyleSheets[0]?.cssRules ?? [])].map(rule => rule.cssText).join('\n')) : '';
};

interface Typed { keys: string[]; start: string; css: Record<string, string>; faults: string[] }
/** Types the values of one part of the list, each into its own field, and takes each back. */
const typePart = async (part: number): Promise<Typed> => {
  const page = await openEditor();
  const keys = await page.locator('.te-side [data-token]').evaluateAll(all => all.map(one => (one as HTMLElement).dataset['token']!));
  const start = await wornCss(page);
  const typed: Typed = { keys, start, css: {}, faults: [] };
  for (const key of keys.filter((_, i) => i % (PARTS * SHARE) === part)) {
    const row = page.locator(`[data-token="${key}"]`);
    if (await row.locator('select').count()) await row.locator('select').first().selectOption(typedFor(key));
    else for (const field of await row.locator('input:not([type="color"])').all()) {
      /* A font has three fields, and the preview follows each of them a moment later. */
      const before = await wornCss(page);
      await field.fill(typedFor(key));
      if (!await until(() => wornCss(page), css => css !== before)) typed.faults.push(`${key}: a field changes nothing`);
    }
    if (!await until(() => wornCss(page), css => css !== start)) typed.faults.push(`${key}: the preview does not change`);
    typed.css[key] = await wornCss(page);
    await page.getByRole('button', { name: 'Undo all changes' }).click();
    if (!await until(() => wornCss(page), css => css === start)) typed.faults.push(`${key}: the first value does not come back`);
  }
  await page.close();
  return typed;
};
let all: Promise<Typed>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
  all = Promise.all(Array.from({ length: PARTS }, (_, part) => typePart(part))).then(parts => ({ keys: parts[0]!.keys, start: parts[0]!.start, css: Object.assign({}, ...parts.map(part => part.css)) as Typed['css'], faults: parts.flatMap(part => part.faults) }));
  await all;
}, 120_000);
afterAll(async () => {
  await browser?.close();
  server?.close();
});

test('every value on offer has a place where it shows, changes the theme, and goes back', async () => {
  const { keys, faults } = await all;
  expect(faults).toEqual([]);
  expect(keys.toSorted()).toEqual([...places.keys()].toSorted());
});

/* The style sheet that the editor makes is the same everywhere, so one browser is enough for what it does. */
describe.runIf(isChromium).concurrent('a component shows the value', () => {
  test.each(Object.entries(themePlaces))('%s', async (name, values) => {
    const { css, start } = await all;
    const scene: ThemeScene = themeScenes[name as keyof typeof themeScenes];
    const context = await browser.newContext({ viewport: { width: scene.width ?? 1280, height: 800 }, reducedMotion: scene.moves ? 'no-preference' : 'reduce', ...(scene.touch ? { hasTouch: true, isMobile: true } : {}) });
    const page = await context.newPage();
    await page.goto(`${server.url}/ar/stage/${scene.page}.html#${scene.settings ?? 'usual'}`);
    await page.locator('body *:visible').first().waitFor();
    await page.waitForLoadState('networkidle');
    await page.evaluate(rules => {
      document.documentElement.dataset['lzTheme'] = 'my-theme';
      const [theme, still] = [new CSSStyleSheet(), new CSSStyleSheet()];
      theme.replaceSync(rules);
      /* A value is read as soon as it is there, and also of what lies far below the window. */
      still.replaceSync('*, *::before, *::after { animation-play-state: paused !important; transition-property: none !important; } * { content-visibility: visible !important; }');
      document.adoptedStyleSheets = [...document.adoptedStyleSheets, theme, still];
    }, start);
    await scene.act?.(page);
    const missing = await page.evaluate(async ({ wanted, made, first, blue }) => {
      const theme = document.adoptedStyleSheets.at(-2)!;
      const frame = () => new Promise(done => { requestAnimationFrame(() => { setTimeout(done); }); });
      const ink = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
      /* A color may come as color(srgb …). */
      const plain = (value: string) => {
        if (!value.startsWith('color(')) return value;
        ink.fillStyle = value;
        ink.fillRect(0, 0, 1, 1);
        return `rgb(${[...ink.getImageData(0, 0, 1, 1).data].slice(0, 3).join(', ')})`;
      };
      const isSame = (value: string, other: string) => value === other || (/^[\d.]+px$/.test(other) && Math.abs(Number.parseFloat(value) - Number.parseFloat(other)) < .1);
      const faults: string[] = [];
      const checks = Object.entries(wanted).map(([key, [at, property, , shown = blue]]) => {
        const [selector, pseudo] = at.split('::');
        const read = () => [...document.querySelectorAll(selector!)].map(one => plain(getComputedStyle(one, pseudo && `::${pseudo}`)[property as 'color'])).filter(value => isSame(value, shown)).length;
        return { key, read, fault: `${key}: ${at} ${property} does not become ${shown}` };
      });
      await frame();
      const before = checks.map(({ read }) => read());
      for (const [i, { key, read, fault }] of checks.entries()) {
        theme.replaceSync(made[key] ?? '');
        for (let step = 0; step < 60 && read() <= before[i]!; step++) await frame();
        if (read() <= before[i]!) faults.push(fault);
      }
      /* Without the change nothing of it is left. */
      theme.replaceSync(first);
      for (let step = 0; step < 60 && checks.some(({ read }, i) => read() !== before[i]); step++) await frame();
      faults.push(...checks.filter(({ read }, i) => read() !== before[i]).map(({ key }) => `${key}: stays after it was taken back`));
      return faults;
    }, { wanted: values, made: css, first: start, blue: COLOR[1] });
    await context.close();
    expect(missing).toEqual([]);
  }, 120_000);
});

describe('all values at once', () => {
  const changes = Object.fromEntries([...places.keys()].map(key => [key, key.startsWith('font') ? 'monospace' : typedFor(key)]));
  const fileOf = (name: string, basedOn = 'haly') => JSON.stringify({ schema: 1, name, title: 'All values', basedOn, changes });
  const importFile = (page: Page, text: string) => page.getByLabel('Theme file').setInputFiles({ name: 'theme.json', mimeType: 'application/json', buffer: Buffer.from(text) });
  const download = async (page: Page, name: string): Promise<string> => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    return fs.readFileSync(await file.path(), 'utf8');
  };
  const nameField = (page: Page) => page.getByLabel('Name of the new theme in the code');
  const waitForDraft = async (page: Page, name: string) => { await expect.poll(() => nameField(page).inputValue(), { timeout: 15_000 }).toBe(name); };

  test('they leave in a file and come back the same, twice', async () => {
    const page = await openEditor();
    await page.getByRole('tab', { name: 'Export' }).click();
    await importFile(page, fileOf('whole-theme'));
    await waitForDraft(page, 'whole-theme');
    const [css, json] = [await download(page, 'Download CSS'), await download(page, 'Download JSON')];
    expect((JSON.parse(json) as { changes: object }).changes).toEqual(changes);
    await importFile(page, json.replace('"whole-theme"', '"second-theme"'));
    await waitForDraft(page, 'second-theme');
    expect((await download(page, 'Download CSS')).replaceAll('second-theme', 'whole-theme')).toBe(css);
    expect((JSON.parse(await download(page, 'Download JSON')) as { changes: object }).changes).toEqual(changes);
    await page.close();
  }, 60_000);

  test('no theme of Lozema changes, none can be written over, and nothing is sent or worn outside the editor', async () => {
    const page = await openEditor();
    const lozema = [...themes.map(theme => theme.id), highContrast];
    /* Every value of every theme, as the browser reads it in the preview, where the draft is worn too. */
    const valuesOf = async () => {
      /* Firefox knows no values of a frame that is out of sight. */
      await page.getByRole('tab', { name: 'Preview' }).click();
      const values = await page.frames().find(one => one.url().includes('/stage/'))!.evaluate(ids => {
        const names = new Set([...document.styleSheets].flatMap(sheet => [...sheet.cssRules]).flatMap(rule => (rule instanceof CSSStyleRule ? [...rule.style] : [])).filter(name => name.startsWith('--lozema-')));
        const place = document.documentElement;
        const worn = place.dataset['lzTheme'];
        const read = Object.fromEntries(ids.map(id => { place.dataset['lzTheme'] = id; const style = getComputedStyle(place); return [id, [...names].map(name => `${name}: ${style.getPropertyValue(name)}`)]; }));
        place.dataset['lzTheme'] = worn;
        return read;
      }, lozema);
      await page.getByRole('tab', { name: 'Export' }).click();
      return values;
    };
    const before = await valuesOf();
    expect(Object.keys(before)).toHaveLength(7);
    expect(Object.values(before).every(values => values.length > 200)).toBe(true);
    const sent: string[] = [];
    page.on('request', request => { if (request.method() !== 'GET' || !request.url().startsWith(server.url)) sent.push(`${request.method()} ${request.url()}`); });

    await page.getByRole('tab', { name: 'Export' }).click();
    for (const [i, id] of lozema.entries()) {
      await nameField(page).fill(id);
      await page.locator('.te-side').getByText('A theme of Lozema has this name').waitFor();
      expect([id, await page.getByRole('button', { name: /^Download/ }).count()]).toEqual([id, 0]);
      await importFile(page, fileOf(id));
      await page.locator('.te-problems').getByText('The name belongs to a theme of Lozema.').waitFor();
      expect(await nameField(page).inputValue()).toBe(id);
      /* A draft may start from any of them. */
      await importFile(page, fileOf(`copy-${i}`, id));
      await waitForDraft(page, `copy-${i}`);
      await expect.poll(() => wornCss(page), { timeout: 15_000 }).toContain(`[data-lz-theme="copy-${i}"]`);
      expect(await valuesOf()).toEqual(before);
    }
    expect(await page.getByRole('button', { name: /publish|apply|deploy/i }).count()).toBe(0);
    await page.getByText('The editor does not publish the theme to the application.').waitFor();
    expect(sent).toEqual([]);
    /* Another page, which finds the drafts of the same visitor, wears a theme of Lozema. */
    await page.goto(`${server.url}/en/index.html`);
    expect(lozema).toContain(await page.locator('html').getAttribute('data-lz-theme') ?? 'haly');
    await page.close();
  }, 90_000);
});

test('Arabic and English text each get their own font', async () => {
  const page = await openEditor();
  const row = page.locator('[data-token="font"]');
  await row.getByLabel('Arabic font').fill('Tahoma');
  await row.locator('input').first().fill('Georgia');
  const label = () => page.frames().find(one => one.url().includes('/stage/'))!.locator('.lz-btn').first().evaluate(one => getComputedStyle(one).fontFamily);
  await expect.poll(label, { timeout: 15_000 }).toMatch(/^"?Georgia"?, "?Tahoma"?/);
  await page.close();
});
