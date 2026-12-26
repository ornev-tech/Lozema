import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const WORDS = {
  ar: { save: 'حفظ', saved: 'حُفظت التعديلات', now: 'سعره الآن', least: 'أقل قيمة' },
  en: { save: 'Save', saved: 'The changes were saved', now: 'Its price is now', least: 'The least is' },
};
const row = (page: Page, code: string) => page.locator('.slick-row', { hasText: code });
const write = async (page: Page, code: string, price: string) => {
  await row(page, code).locator('.slick-cell', { hasText: /\d\.\d\d/ }).dblclick();
  await page.locator('.lz-cell-input').fill(price);
  await page.keyboard.press('Enter');
};
const stored = (mark: string) => sql<Record<string, number>>(`SELECT json_object_agg("Code", "Price") FROM "Products" WHERE "Code" LIKE '${mark}-7001%'`);

/* IM-04.4, editing in the grid. */
test.each(LANGUAGES)('prices are written in the list, and a change of somebody else is not lost: %s', async lang => {
  const w = WORDS[lang];
  const mark = lang === 'ar' ? 'PA' : 'PE';
  const page = await open(browser, `app-${lang}`, '/');
  const [{ category }] = sql<[{ category: number }]>('SELECT json_agg(json_build_object(\'category\', "CategoryId")) FROM "Categories"');
  const ids: number[] = [];
  for (const n of [1, 2, 3]) ids.push((await call<{ EntityId: number }>(page, 'Sales/Product/Create', { Entity: { Code: `${mark}-70010${n}`, ArabicName: `سعر ${mark} ${n}`, EnglishName: `Price ${mark} ${n}`, CategoryId: category, Price: 10 * n } })).EntityId);
  await page.goto(`/products?q=${mark}-7001`);
  await expect.poll(() => page.locator('.slick-row').count()).toBe(3);
  await page.waitForLoadState('networkidle');

  /* What is not possible never leaves the page. */
  await write(page, `${mark}-700101`, '0');
  await page.getByText(w.least).waitFor();
  await page.keyboard.press('Escape');

  /* Arabic digits count as well. Meanwhile somebody else changes the second product. */
  await write(page, `${mark}-700101`, '١٢٫٥');
  await write(page, `${mark}-700102`, '21');
  await call(page, 'Sales/Product/Update', { EntityId: ids[1], Entity: { Price: 99, Version: 1 } });
  expect(stored(mark)).toEqual({ [`${mark}-700101`]: 10, [`${mark}-700102`]: 99, [`${mark}-700103`]: 30 });
  const save = page.getByRole('button', { name: w.save, exact: true });
  await save.click();
  await page.locator('.lz-savebar').getByText(w.now).waitFor();
  expect(stored(mark)).toEqual({ [`${mark}-700101`]: 12.5, [`${mark}-700102`]: 99, [`${mark}-700103`]: 30 });
  expect(await page.locator('.lz-cell-wrong').count()).toBe(1);

  await save.click();
  await page.locator('output', { hasText: w.saved }).waitFor({ state: 'attached' });
  expect(stored(mark)).toEqual({ [`${mark}-700101`]: 12.5, [`${mark}-700102`]: 21, [`${mark}-700103`]: 30 });
  expect(await page.locator('.lz-savebar').count()).toBe(0);
  await call(page, 'Sales/Product/Delete', { ProductIds: ids });
  await page.context().close();
});

test('who may not change prices reads the list as before', async () => {
  const page = await open(browser, 'demo-viewer', '/products');
  const price = page.locator('.slick-row .slick-cell', { hasText: /\d\.\d\d/ }).first();
  await price.dblclick();
  await page.waitForLoadState('networkidle');
  expect(await page.locator('.lz-cell-input').count()).toBe(0);
  expect(await page.locator('.slick-container[role=table]').count()).toBe(1);
  await page.context().close();
});
