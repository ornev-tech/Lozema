import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';

let browser: Browser;
const COUNT = 1050;
beforeAll(async () => {
  browser = await launch();
  /* Many at the same moment and of the same kind, so that no chosen order alone tells one from the other. */
  sql(`WITH added AS (INSERT INTO "StockMovements" ("Time", "Kind", "ProductId", "ProductCode", "ProductName", "WarehouseId", "OnHandChange", "ReservedChange", "OnHandAfter", "ReservedAfter")
    SELECT timestamptz '2026-01-05 09:00Z' + (n / 300) * interval '1 day', CASE n % 2 WHEN 0 THEN 'receipt' ELSE 'count' END, 999999, 'ZL-100200', 'صنف بحركات كثيرة', (SELECT min("WarehouseId") FROM "Warehouses"), 1, 0, n, 0
    FROM generate_series(1, ${COUNT}) n RETURNING 1) SELECT count(*) FROM added`);
});
afterAll(async () => { await browser?.close(); });

/* IM-04.4, long lists. */
test.each(LANGUAGES)('the stock movements follow while a person scrolls, each one once: %s', async lang => {
  const page = await open(browser, `app-${lang}`, '/account/profile');
  const seen: number[] = [];
  let asked = 0;
  page.on('response', async response => {
    if (!response.url().endsWith('/Inventory/StockMovement/List')) return;
    asked++;
    seen.push(...((await response.json()) as { Entities: { MovementId: number }[] }).Entities.map(one => one.MovementId));
  });
  await page.goto('/stock-movements?q=ZL-100200');
  const bar = page.locator('.lz-grid-more');
  const said = (shown: string) => (lang === 'ar' ? `المعروض ${shown} من 1,050` : `${shown} of 1,050 shown`);
  await bar.getByText(said('200')).waitFor();
  expect(asked).toBe(1);

  /* Another order starts again at its beginning. */
  seen.length = 0;
  await page.locator('.slick-header-column').nth(1).click();
  await expect.poll(() => seen.length).toBe(200);
  const list = page.locator('.slick-viewport.sg-main.sg-body');
  await expect.poll(async () => {
    await list.evaluate(view => { view.scrollTop = view.scrollHeight; });
    return bar.innerText();
  }, { timeout: 20_000 }).toContain(said('1,050'));
  /* The page may read an answer before the test does. */
  await expect.poll(() => seen.length).toBe(COUNT);
  expect(new Set(seen).size).toBe(COUNT);
  /* The other lists keep the number of rows for each page that the reader chose. */
  expect(await page.evaluate(() => localStorage.getItem('lozema-page-size'))).toBeNull();
  await page.context().close();
});

/* On a phone the texts are as high as their rows and the page scrolls. The movements scroll in a box. */
test.each([['/stock-movements?q=ZL-100200', 'StockMovement/List'], ['/texts', 'Texts/Text/List']])('on a phone the next rows also wait until a person scrolls: %s', async (address, service) => {
  const page = await open(browser, 'app-en', '/account/profile', { viewport: { width: 390, height: 844 } });
  const starts: number[] = [];
  page.on('request', request => { if (request.url().endsWith(service)) starts.push((request.postDataJSON() as { Skip?: number }).Skip ?? 0); });
  await page.goto(address);
  const bar = page.locator('.lz-grid-more');
  await bar.getByText(/^200 of [\d,]+ shown$/).waitFor();
  /* Whoever only looks at the start loads the start. */
  await page.waitForTimeout(1500);
  expect(starts).toEqual([0]);
  await page.evaluate(() => { for (const box of [document.documentElement, ...document.querySelectorAll('.slick-viewport')]) box.scrollTop = box.scrollHeight; });
  await expect.poll(() => bar.innerText()).toMatch(/^400 of/);
  await page.evaluate(() => { for (const box of [document.documentElement, ...document.querySelectorAll('.slick-viewport')]) box.scrollTop = 0; });
  await page.waitForTimeout(1000);
  expect(starts).toEqual([0, 200]);
  await page.context().close();
});

/* Once the box of a list was as high as the screen and its rows were all drawn, but nothing scrolled, so only the first ones could be reached. */
test.each(['/orders', '/products', '/stock-movements', '/people', '/audit'])('on a phone every row of a list can be reached: %s', async address => {
  const page = await open(browser, 'app-en', '/account/profile', { viewport: { width: 390, height: 844 } });
  await page.goto(address);
  const list = page.locator('.slick-viewport.sg-main.sg-body');
  await list.locator('.slick-row').first().waitFor();
  await list.hover();
  /* How far the last row stands below the part of the list that can be seen. The movements go on while a person scrolls.
     Firefox moves a list by one screen at most for each turn of the wheel. */
  await expect.poll(async () => {
    for (let turn = 0; turn < 10; turn++) await page.mouse.wheel(0, 200_000);
    return list.evaluate(view => {
      const box = view.closest('.grid-container')!.getBoundingClientRect();
      const end = Math.max(...[...view.querySelectorAll('.slick-row')].map(row => row.getBoundingClientRect().bottom));
      return Math.max(end - box.bottom, view.scrollHeight - view.scrollTop - view.clientHeight);
    });
  }, { timeout: 40_000 }).toBeLessThanOrEqual(1);
  await page.context().close();
});
