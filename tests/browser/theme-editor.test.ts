import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { placesInArabic } from '../../docs/theme-editor/places';
import { sizes } from '../../docs/theme-editor/sizes';
import { isChromium, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { underlines } from '../lib/underlines.mjs';
import { colorPairs, halyRedPairs } from '../tokens/color-pairs';
import { MODES, readTokens } from '../tokens/read-tokens';

/* IM-06.2. A copy of a theme gets new colors, hard pairs are named, and the file that comes out is a theme of its own. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const core = fs.readFileSync(path.join(ROOT, 'src/Lozema.Core/dist/lozema-core.css'), 'utf8').replace(/@font-face\{[^}]*\}/g, '');
const known = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/tokens/known-weak-pairs.json'), 'utf8')) as Record<string, string[]>;
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const open = async (language: 'ar' | 'en' = 'en', width = 1300): Promise<Page> => {
  const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/${language}/theme-editor.html`);
  await page.locator('.te-side summary').first().waitFor();
  return page;
};
/** For the tests that need a theme without any weak pair to begin with. The default theme has a listed one, the yellow of its charts. */
const startFromTeal = async (page: Page) => {
  await page.getByLabel('Start from').selectOption('haly');
  await page.locator('.te-scope[data-lz-theme="haly"]').waitFor({ state: 'attached' });
};
const token = (page: Page, name: string) => page.locator(`[data-token="${name}"] input[type="text"]`);
const openGroups = (page: Page) => page.locator('.te-side details').evaluateAll(all => { for (const one of all) (one as HTMLDetailsElement).open = true; });
const download = async (page: Page, name: string): Promise<string> => {
  await page.getByRole('tab', { name: 'Export' }).click();
  const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
  return fs.readFileSync(await file.path(), 'utf8');
};

/* Each editor draws every component of the library. Firefox and WebKit draw on the processor on GitHub, and several editors at once leave a press waiting for
   half a minute. So there they stand one after the other. */
const group = isChromium ? describe.concurrent : describe;
group('theme editor', () => {
  test('nothing in it is underlined', async () => {
    const page = await open();
    await openGroups(page);
    expect(await underlines(page)).toEqual([]);
    for (const name of ['Contrast', 'Checks', 'Export']) {
      await page.getByRole('tab', { name }).click();
      expect(await underlines(page)).toEqual([]);
    }
    await page.close();
  });

  test('its preview draws every component of both inventories, the 36 added ones too', async () => {
    const { pages } = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/library/dist/site/pages.json'), 'utf8')) as { pages: { name: string; ids: string[]; frame: boolean; framework: boolean }[] };
    const wanted = pages.filter(one => !one.frame && !one.framework);
    expect(new Set(wanted.flatMap(one => one.ids.filter(id => id.startsWith('LZ-ADD-')))).size).toBe(36);
    const page = await open();
    const preview = page.frameLocator('.te-screen iframe').first();
    await preview.locator('[data-sample="Button"] button').first().waitFor();
    /* The large ones come after the others. */
    await expect.poll(() => preview.locator('[data-sample]').count()).toBe(wanted.length);
    const drawn = await preview.locator('[data-sample]').evaluateAll(all => all.filter(one => one.getBoundingClientRect().height > one.querySelector('h2')!.getBoundingClientRect().height + 40).map(one => (one as HTMLElement).dataset.sample));
    expect(drawn.toSorted()).toEqual(wanted.map(one => one.name).toSorted());
    await page.close();
  });

  test('a color that is too weak is named beside its field, in the count and in the table, and undo repairs it', async () => {
    const page = await open();
    await startFromTeal(page);
    await openGroups(page);
    await page.locator('.te-result', { hasText: 'All colors are easy to read.' }).waitFor();
    await token(page, 'text-primary').fill('#cccccc');
    await page.locator('.te-result', { hasText: 'Pairs that are hard to read' }).waitFor();
    expect(await page.locator('[data-token="text-primary"]').textContent()).toContain('Hard to read with: bg-page, bg-surface');
    await page.getByRole('tab', { name: 'Contrast' }).click();
    /* #cccccc on #ffffff is 1.6 */
    expect(await page.locator('tr', { hasText: 'bg-surface' }).filter({ hasText: 'text-primary' }).first().textContent()).toBe('text-primarybg-surfacecard1.604.5Hard to read');
    await page.getByRole('button', { name: 'Undo the color of text-primary' }).click();
    await page.locator('.te-result', { hasText: 'All colors are easy to read.' }).waitFor();
    await page.close();
  });

  test('it finds the same weak pairs as the check of the themes', async () => {
    const page = await open();
    await page.getByRole('tab', { name: 'Contrast' }).click();
    for (const mode of MODES) {
      await page.getByLabel('Start from').selectOption(mode);
      await page.locator(`.te-scope[data-lz-theme="${mode}"]`).waitFor({ state: 'attached' });
      const weak = await page.locator('.te-pairs tr').filter({ hasText: 'Hard to read' }).evaluateAll(rows => rows.map(row => `${row.children[0]!.textContent} on ${row.children[1]!.textContent}`));
      expect([mode, weak]).toEqual([mode, known[mode] ?? []]);
    }
    await page.close();
  });

  test('the exported file makes a new theme and changes no theme of Lozema', async () => {
    const page = await open();
    await page.getByLabel('Start from').selectOption('azure-dark');
    await page.getByText('This theme is locked and does not change.').waitFor();
    await page.getByLabel('Name of the new theme in the code').fill('night-shop');
    await openGroups(page);
    await token(page, 'accent').fill('rgb(255 170 0)');
    const css = await download(page, 'Download CSS');
    const json = JSON.parse(await download(page, 'Download JSON')) as { name: string; basedOn: string; changes: object; colors: Record<string, string> };
    expect(json).toMatchObject({ name: 'night-shop', basedOn: 'azure-dark', changes: { accent: '#ffaa00' } });
    /* What points at the accent follows it. */
    expect(json.colors).toMatchObject({ 'accent': '#ffaa00', 'switch-on': '#ffaa00' });

    const names = [...new Set([...core.matchAll(/--lozema-[a-z0-9-]+(?=:)/g)].map(found => found[0]))];
    const shop = await browser.newPage();
    await shop.setContent(`<style>${core}</style>`);
    const before = await readTokens(shop, names);
    await shop.addStyleTag({ content: css });
    expect(await readTokens(shop, names)).toEqual(before);
    const own = await shop.evaluate(list => {
      const read = () => list.map(name => `${name}: ${getComputedStyle(document.documentElement).getPropertyValue(name).trim()}`);
      document.documentElement.dataset['lzTheme'] = 'azure-dark';
      const base = read();
      document.documentElement.dataset['lzTheme'] = 'night-shop';
      return { changed: read().filter((line, i) => line !== base[i]), scheme: getComputedStyle(document.documentElement).colorScheme };
    }, names);
    expect(own.scheme).toBe('dark');
    expect(own.changed.toSorted()).toEqual(['--lozema-accent: #ffaa00', '--lozema-check-on: #ffaa00', '--lozema-switch-on-hover: #ffaa00', '--lozema-switch-on: #ffaa00']);
    await Promise.all([shop.close(), page.close()]);
  });

  test('a name of a Lozema theme, a name that breaks the file and a wrong color are refused', async () => {
    const page = await open();
    const name = page.getByLabel('Name of the new theme in the code');
    for (const [typed, answer] of [['haly', 'A theme of Lozema has this name'], ['contrast', 'A theme of Lozema has this name'], ['x"]{}', 'Write small letters'], ['', 'Write small letters']] as const) {
      await name.fill(typed);
      await page.locator('.te-side').getByText(answer).waitFor();
      await page.getByRole('tab', { name: 'Export' }).click();
      expect(await page.getByRole('button', { name: 'Download CSS' }).count()).toBe(0);
    }
    await name.fill('my-shop');
    await openGroups(page);
    for (const typed of ['red; } body { display: none', 'var(--lozema-accent)', 'nothing']) {
      await token(page, 'accent').fill(typed);
      await page.locator('[data-token="accent"]').getByText('Write a color such as').waitFor();
    }
    expect(await page.locator('.site-code').textContent()).not.toContain('display');
    await page.close();
  });

  test('the draft is still there after the page was loaded again', async () => {
    const page = await open();
    await openGroups(page);
    await token(page, 'accent').fill('#aa0055');
    await page.getByRole('button', { name: 'Undo the color of accent' }).waitFor();
    await page.reload();
    await openGroups(page);
    expect(await token(page, 'accent').inputValue()).toBe('#aa0055');
    await page.getByRole('button', { name: 'Undo all changes' }).click();
    await page.getByRole('button', { name: 'Undo the color of accent' }).waitFor({ state: 'detached' });
    expect(await token(page, 'accent').inputValue()).toBe('#0071dc');
    await page.close();
  });
});

/* Everything beyond colors: type, room, lines, densities and motion, drafts, files and the pages in the frame. */
const size = (page: Page, key: string) => page.locator(`[data-token="${key}"] :is(input, select)`).first();
/** The page in the frame, once it wears the draft. */
const worn = async (page: Page, id = 'my-theme') => {
  const frame = page.frameLocator('.te-screen iframe').first();
  await frame.locator(`html[data-lz-theme="${id}"]`).waitFor();
  return frame;
};
const importFile = (page: Page, text: string) => page.getByLabel('Theme file').setInputFiles({ name: 'theme.json', mimeType: 'application/json', buffer: Buffer.from(text) });

group('theme editor, all values', () => {
  test('every value on offer is used by a component', () => {
    const shipped = ['src/Lozema.Core/dist', 'src/Lozema.Bridge/dist'].flatMap(folder => fs.readdirSync(path.join(ROOT, folder), { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.css')).map(file => fs.readFileSync(path.join(ROOT, folder, file), 'utf8'))).join('\n');
    expect(sizes.map(one => one.name).filter(name => !new RegExp(`var\\(--lozema-${name}[,)]`).test(shipped))).toEqual([]);
  });

  test('a value for one language or one density changes that one only, in the page and on a part of it', async () => {
    const page = await open();
    await openGroups(page);
    const typed = { 'body-size': '15px', 'body-line@ar': '2', 'side-width@ar': '300px', 'control-height@compact': '26px', 'row-compact': '28px', 'page-gap': '40px', 'motion-base': '300ms', 'border-width': '2px' };
    for (const [key, value] of Object.entries(typed)) await size(page, key).fill(value);
    const css = await download(page, 'Download CSS');
    await page.close();

    for (const reducedMotion of ['reduce', 'no-preference'] as const) {
      const shop = await browser.newPage({ viewport: { width: 1000, height: 600 }, reducedMotion });
      await shop.setContent(`<style>${core}</style><style>${css}</style><p id="inner"></p>`);
      const names = [...new Set(Object.keys(typed).map(key => key.split('@')[0]!))];
      const read = () => shop.evaluate(list => {
        const out: Record<string, string[]> = {};
        const html = document.documentElement;
        for (const lang of ['ar', 'en']) for (const density of ['regular', 'compact', 'touch']) for (const where of ['page', 'part']) {
          html.lang = where === 'page' ? lang : 'en';
          html.dataset['density'] = where === 'page' ? density : 'touch';
          const inner = document.getElementById('inner')!;
          inner.lang = lang;
          inner.dataset['density'] = density;
          const element = where === 'page' ? html : inner;
          const values = (theme: string) => { html.dataset['lzTheme'] = theme; const style = getComputedStyle(element); return list.map(name => style.getPropertyValue(`--lozema-${name}`).trim()); };
          const before = values('haly');
          out[`${where} ${lang} ${density}`] = values('my-theme').flatMap((value, i) => (value === before[i] ? [] : [`${list[i]}: ${value}`]));
        }
        return out;
      }, names);
      const found = await read();
      const always = ['body-size: 15px', 'row-compact: 28px', 'page-gap: 40px', ...(reducedMotion === 'reduce' ? [] : ['motion-base: 300ms']), 'border-width: 2px'];
      for (const [where, changed] of Object.entries(found)) {
        const [place, lang, density] = where.split(' ');
        const own = [...always, ...(lang === 'ar' ? ['body-line: 2'] : []), ...(lang === 'ar' && place === 'page' ? ['side-width: 300px'] : []), ...(density === 'compact' ? ['control-height: 26px'] : [])];
        /* The width of the side menu belongs to the page, so a part in another language takes that of the page or its own. */
        expect([reducedMotion, where, changed.filter(one => place === 'page' || !one.startsWith('side-width')).toSorted()]).toEqual([reducedMotion, where, own.toSorted()]);
      }
      /* On a narrow window the page keeps its own, smaller room. */
      await shop.setViewportSize({ width: 390, height: 600 });
      expect((await read())['page en regular']).not.toContain('page-gap: 40px');
      await shop.close();
    }
  });

  test('a file that was exported comes back with the same values, and gives the same files again', async () => {
    const page = await open();
    await openGroups(page);
    await token(page, 'accent').fill('#7a3db8');
    for (const [key, value] of Object.entries({ 'body-line@ar': '1.9', 'shadow-card': '0 2px 4px rgb(0 0 0/.2)', 'control-height@touch': '3rem' })) await size(page, key).fill(value);
    const [css, json] = [await download(page, 'Download CSS'), await download(page, 'Download JSON')];
    await importFile(page, json);
    await page.locator('.te-drafts option', { hasText: 'My theme 2' }).waitFor({ state: 'attached' });
    expect(await page.getByLabel('Name of the new theme in the code').inputValue()).toBe('my-theme-2');
    await page.getByLabel('Name of the new theme in the code').fill('my-theme');
    expect(await download(page, 'Download CSS')).toBe(css);
    expect(JSON.parse(await download(page, 'Download JSON'))).toEqual({ ...JSON.parse(json) as object, title: 'My theme 2' });
    await page.close();
  });

  test('a file with a wrong version, a wrong name or an unsafe value is refused as a whole, with the reason', async () => {
    const page = await open();
    const good = { schema: 1, name: 'shop', title: 'Shop', basedOn: 'haly', changes: { accent: '#112233' } };
    const cases: [unknown, string][] = [
      ['{', 'The file is not valid JSON.'],
      [[good], 'The file is not valid JSON.'],
      [{ ...good, schema: 2 }, 'The version of the file is not known.'],
      [{ ...good, name: 'haly' }, 'The name belongs to a theme of Lozema.'],
      [{ ...good, name: 'x"]{}' }, 'The name of the theme in the code is not valid.'],
      [{ ...good, title: '<b>x</b>' }, 'The title of the theme is missing or not valid.'],
      [{ ...good, basedOn: 'other' }, 'The theme that the file is based on is not known.'],
      [{ ...good, script: 'x' }, 'A part that is not known: script'],
      [{ ...good, changes: { nothing: '#112233' } }, 'A value with a name that is not known: nothing'],
      [{ ...good, changes: { 'accent': '#112233', 'body-size': 'url(https://example.com)' } }, 'A value that is not valid or not safe: body-size'],
      [{ ...good, changes: { 'body-line': '1.5' } }, 'A value that is not valid or not safe: body-line'],
      [{ ...good, changes: { accent: 'red;}body{display:none' } }, 'A value that is not valid or not safe: accent'],
      [`{"schema":1,"name":"shop","title":"Shop","basedOn":"haly","changes":{"__proto__":"x"}}`, 'A value with a name that is not known: __proto__'],
    ];
    for (const [file, answer] of cases) {
      await importFile(page, typeof file === 'string' ? file : JSON.stringify(file));
      await page.locator('.te-problems').getByText(answer).waitFor();
      expect(await page.locator('.te-drafts select option').count()).toBe(1);
    }
    await importFile(page, JSON.stringify(good));
    await page.locator('.te-problems').getByText('The file was not imported.').waitFor({ state: 'detached' });
    expect(await page.locator('.te-drafts select option').allTextContents()).toEqual(['My theme', 'Shop']);
    await page.close();
  });

  test('drafts are kept apart: steps back and forward, a copy, a new name, and a question before one is deleted', async ({ expect: here }) => {
    const page = await open();
    await openGroups(page);
    const [back, forward] = [page.getByRole('button', { name: 'Undo', exact: true }), page.getByRole('button', { name: 'Redo', exact: true })];
    expect([await back.isDisabled(), await forward.isDisabled()]).toEqual([true, true]);
    await token(page, 'accent').fill('#aa0055');
    await size(page, 'body-size').fill('16px');
    await back.click();
    expect([await size(page, 'body-size').inputValue(), await token(page, 'accent').inputValue()]).toEqual(['0.875rem', '#aa0055']);
    await back.click();
    expect(await token(page, 'accent').inputValue()).toBe('#0071dc');
    await forward.click();
    await page.getByRole('button', { name: 'Duplicate' }).click();
    await page.getByRole('button', { name: 'Rename' }).click();
    await page.getByLabel('Name of the draft').fill('My theme');
    await page.getByRole('dialog').getByText('Write a name that no other draft has').waitFor();
    await page.getByLabel('Name of the draft').fill('Night');
    await page.getByRole('button', { name: 'Save' }).click();
    await token(page, 'accent').fill('#003355');
    const drafts = page.getByLabel('Draft', { exact: true });
    await drafts.selectOption({ label: 'My theme' });
    expect(await token(page, 'accent').inputValue()).toBe('#aa0055');
    await page.reload();
    await drafts.selectOption({ label: 'Night' });
    await openGroups(page);
    expect(await token(page, 'accent').inputValue()).toBe('#003355');
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Cancel' }).click();
    expect(await drafts.locator('option').count()).toBe(2);
    await page.getByRole('button', { name: 'Delete' }).click();
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: 'Delete' }).click();
    await here.poll(() => drafts.locator('option').allTextContents(), { timeout: 15_000 }).toEqual(['My theme']);
    await page.close();
  });

  test('a value is found by its name or its words, with where it comes from and what follows it', async ({ expect: here }) => {
    const page = await open();
    const rows = page.locator('.te-side [data-token]');
    const names = () => rows.evaluateAll(all => all.map(one => one.getAttribute('data-token')));
    await page.getByLabel('Find a value').fill('head of a table');
    expect(await names()).toEqual(['row-head-touch']);
    await page.getByLabel('Find a value').fill('side menu');
    expect(await names()).toContain('side-width@ar');
    await page.getByLabel('Find a value').fill('accent');
    expect(await names()).toEqual(['accent']);
    expect(await rows.textContent()).toContain('Followed by: ');
    expect(await rows.textContent()).toContain('switch-on');
    await page.getByLabel('Find a value').fill('switch-on-hover');
    expect(await rows.textContent()).toContain('Inherited from: switch-on');
    await page.getByLabel('Find a value').fill('');
    await openGroups(page);
    await size(page, 'space-3').fill('14px');
    /* What follows it shows the new value too. */
    expect(await size(page, 'button-pad').inputValue()).toBe('14px');
    await token(page, 'accent').fill('#aa0055');
    await page.getByLabel('Only what I changed').check();
    expect(await names()).toEqual(['accent', 'space-3']);
    await page.getByRole('button', { name: 'Undo all in Spacing' }).click();
    await here.poll(names, { timeout: 15_000 }).toEqual(['accent']);
    await page.close();
  });

  test('the checks name text that is too small, steps out of order and a thin focus ring', async () => {
    const page = await open();
    await startFromTeal(page);
    await openGroups(page);
    const says = async () => (await page.locator('.te-checks li').evaluateAll(all => all.filter(one => !one.textContent.startsWith('Good')).map(one => (one as HTMLElement).dataset['check'])));
    await page.getByRole('tab', { name: 'Checks' }).click();
    expect(await says()).toEqual([]);
    for (const [key, value] of Object.entries({ 'caption-size': '11px', 'page-title-size': '12px', 'control-height@touch': '30px', 'focus-width': '1px', 'motion-base': '900ms', 'space-3': '40px' })) await size(page, key).fill(value);
    expect(await says()).toEqual(['small-text', 'titles', 'spaces', 'density', 'touch', 'focus', 'motion']);
    await page.close();
  });

  test.each(MODES)('one color for the brand gives a whole palette that is easy to read, and the colors of the states stay, %s', async mode => {
    const page = await open();
    /* The colors are the point here. With every component beside them each step would draw all of those anew. */
    await page.getByLabel('Page to show').selectOption('Button');
    for (const brand of ['#7a3db8', '#f2c200', '#0a5c2e']) {
      await page.getByLabel('Start from').selectOption(mode);
      const before = await page.evaluate(() => getComputedStyle(document.querySelector('.te-scope')!).getPropertyValue('--lozema-danger-text'));
      await page.locator('.te-brand input').fill(brand);
      await page.getByRole('button', { name: 'Make the palette' }).click();
      await page.locator('.te-result', { hasText: 'All colors are easy to read.' }).waitFor({ timeout: 5000 }).catch(() => { throw new Error(`${mode} with ${brand} is hard to read`); });
      expect(await page.evaluate(() => getComputedStyle(document.querySelector('.te-scope')!).getPropertyValue('--lozema-danger-text'))).toBe(before);
      await page.getByRole('button', { name: 'Undo all changes' }).click();
    }
    await page.close();
  });

  test('a color that is hard to read gets a suggestion that is easy everywhere', async () => {
    const page = await open();
    await startFromTeal(page);
    await openGroups(page);
    await token(page, 'text-link').fill('#7fd3df');
    await page.locator('.te-result', { hasText: 'Pairs that are hard to read' }).waitFor();
    await page.getByRole('button', { name: 'Suggest an easier color for text-link' }).click();
    await page.locator('.te-result', { hasText: 'All colors are easy to read.' }).waitFor();
    expect(await token(page, 'text-link').inputValue()).not.toBe('#138296');
    await page.close();
  });

  test('whole pages with their frame wear the draft: the dashboard, a list that sorts and a record with fields', async ({ expect: here }) => {
    const page = await open();
    await openGroups(page);
    await token(page, 'accent').fill('#7a3db8');
    const pages = page.getByLabel('Page to show');
    for (const name of ['DashboardPattern', 'ListPattern', 'RecordPattern']) {
      await pages.selectOption(name);
      const frame = await worn(page);
      await frame.locator('.lz-top').waitFor();
      await frame.locator('.lz-side a[aria-current="page"]').waitFor();
      expect(await frame.locator('html').evaluate(html => getComputedStyle(html).getPropertyValue('--lozema-accent').trim())).toBe('#7a3db8');
      if (name === 'ListPattern') {
        const first = frame.locator('main .pattern-open').first();
        const before = await first.textContent();
        await frame.locator('main thead').getByRole('button', { name: 'Order' }).first().click();
        await here.poll(() => first.textContent(), { timeout: 15_000 }).not.toBe(before);
      }
      if (name === 'RecordPattern') {
        await frame.locator('main input[type="text"]').first().fill('Tried in the editor');
        expect(await frame.locator('main input[type="text"]').first().inputValue()).toBe('Tried in the editor');
      }
    }
    /* A theme that is chosen inside the frame does not take the draft off. */
    await worn(page);
    await page.close();
  });

  test('the preview follows the width of the window without an error', async ({ expect: here }) => {
    const page = await open('en', 1100);
    /* Only WebKit passes this kind of error on as a fault of the page, so the page is asked itself. */
    await page.evaluate(() => { const told: string[] = []; Object.assign(window, { told }); window.addEventListener('error', event => told.push(event.message)); });
    const place = page.locator('.te-screen > div');
    const width = async () => (await place.boundingBox())!.width;
    for (const wide of [1200, 700, 360, 1300]) {
      const before = await width();
      await page.setViewportSize({ width: wide, height: 900 });
      await here.poll(width).not.toBe(before);
      /* A page of 1280 by 800 pixels, drawn as large as its place. */
      await here.poll(async () => Math.abs((await place.boundingBox())!.height - await width() * 0.625)).toBeLessThan(4);
    }
    expect(await page.evaluate(() => (window as unknown as { told: string[] }).told)).toEqual([]);
    await page.close();
  });

  test('before and after stand side by side, also beside another theme', async ({ expect: here }) => {
    const page = await open();
    await openGroups(page);
    await token(page, 'bg-page').fill('#ffeecc');
    await page.getByLabel('Compare with').selectOption('Before the changes');
    const paper = (at: number) => page.frameLocator('.te-screen iframe').nth(at).locator('html').evaluate(html => getComputedStyle(html).getPropertyValue('--lozema-bg-page').trim());
    await here.poll(() => paper(0), { timeout: 15_000 }).toBe('#ffeecc');
    const before = await paper(1);
    expect(before).not.toBe('#ffeecc');
    await page.getByLabel('Compare with').selectOption('Haly Blue Dark');
    await page.frameLocator('.te-screen iframe').nth(1).locator('html[data-lz-theme="azure-dark"]').waitFor();
    expect(await page.frameLocator('.te-screen iframe').nth(1).locator('html').evaluate(html => getComputedStyle(html).colorScheme)).toBe('dark');
    await page.close();
  });

  test('the written schema of the file says the same as the editor', () => {
    const schema = JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/theme-editor/theme.schema.json'), 'utf8')) as { properties: { basedOn: { enum: string[] }; changes: { propertyNames: { pattern: string } } } };
    expect(schema.properties.basedOn.enum.toSorted()).toEqual([...MODES].toSorted());
    const pattern = new RegExp(schema.properties.changes.propertyNames.pattern);
    expect(sizes.filter(one => !pattern.test(one.name))).toEqual([]);
  });
});

/* One after the other: the accessibility check keeps the machine busy, and beside each other they took a minute in Safari. */
describe('theme editor, alone', () => {
  /* Safari moved the keyboard into the frame when an example there asked for the focus, though `inert` refused it. What was typed at that moment was lost. */
  test('the preview does not take the keyboard while it draws', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    await page.addInitScript(() => {
      if (window === top) return;
      const taken: string[] = [];
      Object.assign(window, { taken });
      window.addEventListener('focus', event => taken.push(event.target === window ? 'the frame' : (event.target as Element).nodeName), true);
    });
    await page.goto(`${server.url}/en/theme-editor.html`);
    await openGroups(page);
    await size(page, 'body-size').focus();
    const frame = page.frameLocator('.te-screen iframe').first();
    /* The large examples come last. */
    await frame.locator('.te-samples:not([inert]) [data-sample="FileManager"]').waitFor();
    expect(await frame.locator('html').evaluate(() => (window as unknown as { taken: string[] }).taken)).toEqual([]);
    await size(page, 'body-size').evaluate(one => { if (document.activeElement !== one) throw new Error('The field lost the focus.'); });
    await page.close();
  });

  test('the pages in the frame wear the draft, and really work', async () => {
    const page = await open();
    await openGroups(page);
    const frame = await worn(page);
    await token(page, 'action-bg').fill('#5b2a86');
    await size(page, 'radius-md').fill('12px');
    const main = frame.locator('[data-sample="Button"] .lz-btn-main').first();
    await expect.poll(() => main.evaluate(one => { const { backgroundColor, borderRadius } = getComputedStyle(one); return [backgroundColor, borderRadius]; }), { timeout: 15_000 }).toEqual(['rgb(91, 42, 134)', '12px']);
    /* Typing, a choice, a menu and a dialog, as soon as the examples have been drawn. */
    await frame.locator('.te-samples:not([inert])').waitFor();
    /* Pressed first, as a person does: in Firefox the first field of a frame does not take the focus from the page around it without that. */
    await frame.locator('[data-sample="TextArea"] textarea').click();
    await frame.locator('[data-sample="TextArea"] textarea').fill('Written in the preview');
    expect(await frame.locator('[data-sample="TextArea"] textarea').inputValue()).toBe('Written in the preview');
    /* A link leads to a place in the example. The page keeps its language and what was written. */
    await frame.locator('[data-sample="FocusRing"] a').click();
    expect(await frame.locator('html').evaluate(() => [location.hash, document.documentElement.lang])).toEqual(['#focus', 'en']);
    expect(await frame.locator('[data-sample="TextArea"] textarea').inputValue()).toBe('Written in the preview');
    await frame.locator('[data-sample="Accordion"] summary').last().click();
    expect(await frame.locator('[data-sample="Accordion"] details').last().getAttribute('open')).not.toBeNull();
    await frame.locator('[data-sample="ConfirmDialog"] button').first().click();
    await frame.locator('dialog[open]').waitFor();
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('IFRAME');
    await frame.locator('dialog[open] button').last().click();
    /* The language, the density and the width of the device belong to the page in the frame. */
    await page.getByLabel('Density', { exact: true }).selectOption('touch');
    await page.getByRole('radio', { name: 'Phone' }).check();
    await page.getByRole('radio', { name: 'العربية' }).check();
    await frame.locator('html[lang="ar"][dir="rtl"][data-density="touch"][data-lz-theme="my-theme"]').waitFor();
    expect(await frame.locator('html').evaluate(() => innerWidth)).toBe(390);
    await page.close();
  });

  test.each([['ar', 1300], ['ar', 320], ['en', 1300], ['en', 320]] as const)('%s, %i wide: no accessibility fault and no sideways scroll, in each part', async (language, width) => {
    const problems: string[] = [];
    const page = await open(language, width);
    page.on('pageerror', error => problems.push(error.message));
    await openGroups(page);
    await token(page, 'text-primary').fill('#cccccc');
    await page.addScriptTag({ content: axe });
    for (const tab of [0, 1, 2, 3]) {
      await page.getByRole('tab').nth(tab).click();
      const found = await page.evaluate(async () => {
        /* A field that is half under the fixed header would be measured as too small. */
        window.scrollTo(0, 0);
        const { run } = (globalThis as unknown as { axe: { run(c: object, o: object): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
        /* The pages in the frame are checked by themselves, and here they show the weak color that was just typed. */
        const { violations } = await run({ exclude: ['iframe'] }, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
        return [...violations.map(one => `${one.id}: ${one.nodes.map(node => node.target.join(' ')).slice(0, 3).join(', ')}`), ...(document.documentElement.scrollWidth > window.innerWidth ? ['sideways'] : [])];
      });
      problems.push(...found.map(one => `part ${tab}: ${one}`));
    }
    await page.close();
    expect(problems).toEqual([]);
  });
});

test('every place of a pair has a name in Arabic', () => {
  const places = [...new Set([...colorPairs, ...halyRedPairs].map(pair => pair[3]))];
  expect(places.filter(place => !placesInArabic[place])).toEqual([]);
});
