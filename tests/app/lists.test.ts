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
