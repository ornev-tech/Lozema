import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* AD-03.2 with LZ-GRD-16 and LZ-GRD-17: the texts of the interface are one long list, and are written in their cells. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

/* Texts that no other test reads. The first two of the search are used, one language each, so both runs can go at the same time. */
const WORDS = {
  ar: { field: 'Arabic', key: 'Site.Texts.TooLong', save: 'حفظ', saved: 'حُفظت التعديلات', other: 'النص أطول مما يجب، والمسموح {0}.' },
  en: { field: 'English', key: 'Site.Texts.TooLong', save: 'Save', saved: 'The changes were saved', other: 'This text is too long, {0} is the most.' },
} as const;
const stored = (lang: string, key: string) => sql<string[]>(`SELECT coalesce(json_agg("Text"), '[]') FROM "SavedTexts" WHERE "LanguageId" = '${lang}' AND "TextKey" = '${key}'`);
const search = async (page: Page, text: string) => {
  await page.locator('.s-QuickSearchInput, .s-Serenity-QuickSearchInput').first().fill(text);
  await expect.poll(() => page.locator('.slick-row').count()).toBe(1);
};

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];
  const start = async () => {
    const page = await open(browser, `app-${lang}`, '/texts');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('.slick-row').first().waitFor();
    return { page, errors };
  };

  test('a text is written in its cell, refused, corrected, saved and taken back', async () => {
    const { page, errors } = await start();
    await search(page, w.key);
    const cell = page.locator(`.slick-row [lang=${lang}]`);
    const shipped = await cell.innerText();
    const write = async (text: string) => {
      /* `check` ends in the width of a phone. In the wide window the list takes its other layout a moment later, and a press in between misses the cell. */
      await page.setViewportSize({ width: 1280, height: 760 });
      await page.waitForFunction(() => !(window as unknown as { Serenity: { tryGetWidget: (at: string) => { slickGrid: { getOptions: () => { autoHeight?: boolean } } } } }).Serenity.tryGetWidget('#GridDiv').slickGrid.getOptions().autoHeight);
      await page.locator('.slick-row .slick-cell', { has: page.locator(`[lang=${lang}]`) }).dblclick();
      await page.locator('.lz-cell-input').fill(text);
      await page.keyboard.press('Enter');
      await page.getByRole('button', { name: w.save, exact: true }).click();
    };
    /* Without {0} the number would be lost, so the server refuses. */
    await write('---');
    await page.locator('.lz-cell-wrong').waitFor();
    expect(stored(lang, w.key)).toEqual([]);
    await check(page, errors);

    await write(w.other);
    await expect.poll(() => stored(lang, w.key)).toEqual([w.other]);
    await expect.poll(() => page.locator('.lz-savebar').count()).toBe(0);
    await check(page, errors);

    /* An empty cell goes back to the text of the application, and shows it at once. */
    await write('');
    await expect.poll(() => stored(lang, w.key)).toEqual([]);
    await expect.poll(() => cell.innerText()).toBe(shipped);
    await page.context().close();
  });

  test('scrolling reads all texts, and the dialog changes one without losing the place', async () => {
    const { page, errors } = await start();
    const { AllTexts: total } = await call<{ AllTexts: number }>(page, 'Texts/Text/List', { Take: 1 });
    const { Entities: [last] } = await call<{ Entities: { Key: string }[] }>(page, 'Texts/Text/List', { Skip: total - 1, Take: 1 });
    const key = last!.Key;
    const view = page.locator('.slick-viewport.sg-body').first();
    const loaded = () => page.locator('.lz-grid-more output').innerText().then(text => Math.min(...(text.replaceAll(',', '').match(/\d+/g) ?? ['0']).map(Number)));
    const first = await loaded();
    expect(first).toBeLessThan(total);
    /* Nothing is read while somebody writes, because new rows would close the cell. */
    await page.locator('.slick-row').first().locator('.slick-cell').nth(1).dblclick();
    await page.locator('.lz-cell-input').fill('...');
    /* Safari shows what was typed a moment later, and goes back to the cell for it. Who scrolls after that stays at the end. */
    await expect.poll(async () => {
      await view.evaluate(at => { at.scrollTop = at.scrollHeight; });
      await page.waitForTimeout(300);
      return view.evaluate(at => at.scrollHeight - at.clientHeight - at.scrollTop);
    }, { timeout: 5000 }).toBeLessThan(2);
    expect([await loaded(), await page.locator('.lz-cell-input').inputValue()]).toEqual([first, '...']);
    /* The key itself: `press` of a locator takes the focus again first, which may scroll. */
    expect(await page.evaluate(() => document.activeElement?.className)).toContain('lz-cell-input');
    await page.keyboard.press('Escape');
    await expect.poll(loaded).toBeGreaterThan(first);
    await expect.poll(async () => { await view.evaluate(at => { at.scrollTop = at.scrollHeight; }); return loaded(); }, { timeout: 20_000 }).toBe(total);
    const link = page.locator('.slick-row a', { hasText: key });
    /* The last texts may have come after the last scroll. */
    await expect.poll(async () => { await view.evaluate(at => { at.scrollTop = at.scrollHeight; }); return link.isVisible(); }).toBe(true);
    const place = await view.evaluate(at => at.scrollTop);
    await link.click();
    const box = page.getByRole('dialog').locator(`textarea[name=${w.field}]`);
    const shipped = await box.inputValue();
    await box.fill(`${shipped} +`);
    await page.getByRole('dialog').locator('.save-and-close-button, .apply-changes-button').first().click();
    await expect.poll(() => stored(lang, key)).toEqual([`${shipped} +`]);
    await expect.poll(() => page.locator('.slick-row', { hasText: key }).locator(`[lang=${lang}]`).innerText()).toBe(`${shipped} +`);
    expect(Math.abs(await view.evaluate(at => at.scrollTop) - place)).toBeLessThan(2);
    await call(page, 'Texts/Text/Update', { EntityId: key, Entity: { [w.field]: '' } });
    expect(errors).toEqual([]);
    await page.context().close();
  });
});

/* The framework gives everything a transition of 1ms for people who ask for less motion. On a phone the page holds every row, and with
   a transition in each cell a change of theme took seconds. */
test('a change of theme starts no transitions in the rows of a long list on a phone', async () => {
  const page = await open(browser, 'app-ar', '/texts', { viewport: { width: 390, height: 844 } });
  await expect.poll(() => page.locator('.slick-row').count()).toBeGreaterThan(100);
  const started = await page.evaluate(async () => {
    const seen = { rows: 0, others: 0 };
    document.addEventListener('transitionrun', event => { seen[(event.target as Element).closest('.slick-row') ? 'rows' : 'others']++; });
    document.documentElement.dataset['lzTheme'] = 'azure-dark';
    for (let frame = 0; frame < 10; frame++) await new Promise(requestAnimationFrame);
    return seen;
  });
  expect(started.others).toBeGreaterThan(0);
  expect(started.rows).toBe(0);
  await page.context().close();
});
