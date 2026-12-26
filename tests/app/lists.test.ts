import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { open } from './app.ts';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

/* The last column holds a date. When it is cut, 12/12/2026 reads as 2/12/2026. */
test.each((['app-ar', 'app-en'] as const).flatMap(person => (['reduce', 'no-preference'] as const).map(motion => [person, motion] as const)))('every column of a list fits into a window of 1280 pixels: %s, motion %s', async (person, reducedMotion) => {
  const page = await open(browser, person, '/account/profile', { reducedMotion });
  for (const address of ['/products', '/orders', '/people']) {
    await page.goto(address);
    await page.locator('.slick-row').first().waitFor();
    const [columns, room] = await page.locator('.slick-viewport.sg-main.sg-body').evaluate(view => [view.scrollWidth, view.clientWidth]);
    expect(columns, address).toBeLessThanOrEqual(room!);
  }
  await page.context().close();
});

/* The list opens without the style of a table, which it needs only here. */
test('the products of an order open in the list as a table, with its style', async () => {
  const page = await open(browser, 'app-en', '/orders', { viewport: { width: 1440, height: 900 } });
  await page.locator('.slick-row').first().waitFor();
  const styles = page.locator('head > link[href*="lozema-simple-table.css"]');
  expect(await styles.count()).toBe(0);
  const press = page.locator('.slick-row [aria-expanded]');
  await press.nth(0).click();
  await page.locator('.lz-table').first().waitFor();
  expect(await styles.count()).toBe(1);
  /* Without the style of the package the cell of a table has the padding of the browser. */
  expect(await page.locator('.lz-table td').first().evaluate(cell => parseFloat(getComputedStyle(cell).paddingInlineStart))).toBeGreaterThan(4);
  await page.context().close();
});
