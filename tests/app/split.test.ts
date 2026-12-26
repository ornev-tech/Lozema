import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* AD-05.3, split view. A person works through the new orders one after another without leaving the list. */
const WORDS = {
  ar: { confirm: 'تأكيد الطلب', confirmed: 'مؤكد', next: 'السجل التالي', previous: 'السجل السابق', back: 'رجوع إلى القائمة', draft: 'مسودة' },
  en: { confirm: 'Confirm order', confirmed: 'Confirmed', next: 'Next record', previous: 'Previous record', back: 'Back to the list', draft: 'Draft' },
};
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

/** Three orders of one customer, for a product with enough of it. The newest one stands first in the list. */
const addOrders = (customer: string) => sql<number[]>(`
  WITH p AS (SELECT "ProductId" FROM "WarehouseStock" GROUP BY 1 HAVING sum("OnHand" - "Reserved") > 20 ORDER BY 1 LIMIT 1),
  o AS (INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") SELECT '${customer}', now(), 'cash', 11.5, now(), 0 FROM generate_series(1, 3) RETURNING "OrderId"),
  l AS (INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", "ProductId", 1, 10 FROM o, p) SELECT json_agg("OrderId" ORDER BY "OrderId" DESC) FROM o`);
const beside = (page: Page) => page.locator('#order');
const title = (page: Page) => beside(page).locator('.lz-record-head :is(h1, h2)').innerText();
const inAddress = (page: Page) => new URL(page.url()).searchParams.get('order');
const row = (page: Page, id: number) => page.locator('.slick-row', { has: page.locator(`a[href$="/orders/${id}"]`) });

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];

  test('new orders are confirmed one after another beside the list', async () => {
    const customer = `عميل القائمة ${lang}`;
    const [first, second, third] = addOrders(customer) as [number, number, number];
    const errors: string[] = [];
    const page = await open(browser, `app-${lang}`, `/orders?q=${encodeURIComponent(customer)}`, { viewport: { width: 1440, height: 900 } });
    page.on('pageerror', error => errors.push(error.message));
    await expect.poll(() => page.locator('.slick-row').count()).toBe(3);
    await row(page, first).locator('a').click();
    await expect.poll(() => title(page)).toContain(String(first));
    expect(inAddress(page)).toBe(String(first));
    expect(await page.evaluate(() => document.activeElement?.tagName)).toBe('H2');
    expect(await page.locator('.slick-header-column').count()).toBe(3);
    /* All three columns stand inside the list. */
    expect(await page.locator('.slick-viewport.sg-main.sg-body').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(0);

    /* The row learns what happened beside it, and the search stays. */
    await beside(page).getByRole('button', { name: w.confirm }).click();
    await expect.poll(() => row(page, first).innerText()).toContain(w.confirmed);
    await beside(page).getByRole('button', { name: w.next }).click();
    await expect.poll(() => title(page)).toContain(String(second));
    await beside(page).getByRole('button', { name: w.confirm }).click();
    await expect.poll(() => row(page, second).innerText()).toContain(w.confirmed);
    expect(await row(page, third).innerText()).toContain(w.draft);
    expect(sql(`SELECT json_agg("Status" ORDER BY "OrderId" DESC) FROM "Orders" WHERE "OrderId" IN (${first}, ${second}, ${third})`)).toEqual(['confirmed', 'confirmed', 'new']);
    expect(new URL(page.url()).searchParams.get('q')).toBe(customer);

    /* At the ends of the list there is no further one. */
    await beside(page).getByRole('button', { name: w.next }).click();
    await expect.poll(() => title(page)).toContain(String(third));
    expect(await beside(page).getByRole('button', { name: w.next }).isDisabled()).toBe(true);

    /* The address opens the same order again, and Back leads to the one before. */
    await page.reload();
    await expect.poll(() => title(page)).toContain(String(third));
    await page.goBack();
    await expect.poll(() => title(page)).toContain(String(second));
    await check(page, errors);
    await page.context().close();
  });

  test('closing gives the whole list and the keyboard its place back', async () => {
    const page = await open(browser, `app-${lang}`, '/orders', { viewport: { width: 1440, height: 900 } });
    const link = page.locator('.slick-row a').nth(1);
    await link.waitFor();
    const id = Number(await link.innerText());
    const columns = await page.locator('.slick-header-column').count();
    await link.click();
    await beside(page).locator('.lz-track, .lz-callout').first().waitFor();
    await page.keyboard.press('Escape');
    await expect.poll(() => beside(page).isVisible()).toBe(false);
    expect(inAddress(page)).toBeNull();
    await expect.poll(() => page.locator('.slick-header-column').count()).toBe(columns);
    await expect.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe(String(id));
    await page.context().close();
  });

  test('on a phone one of them is shown at a time', async () => {
    const errors: string[] = [];
    const page = await open(browser, `app-${lang}`, '/orders', { viewport: { width: 390, height: 844 } });
    page.on('pageerror', error => errors.push(error.message));
    await page.locator('.slick-row a').first().click();
    await beside(page).locator('.lz-track, .lz-callout').first().waitFor();
    expect(await page.locator('#orders').isVisible()).toBe(false);
    await beside(page).getByRole('button', { name: w.back }).click();
    await expect.poll(() => page.locator('#orders').isVisible()).toBe(true);
    expect(await page.locator('.slick-row').first().isVisible()).toBe(true);
    await page.locator('.slick-row a').first().click();
    await beside(page).locator('.lz-track, .lz-callout').first().waitFor();
    /* The first test looks for accessibility faults at both widths. */
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    expect(errors).toEqual([]);
    await page.context().close();
  });

  test('an order that does not exist says so, and the list stays', async () => {
    const page = await open(browser, `app-${lang}`, '/orders?order=999999999', { viewport: { width: 1440, height: 900 } });
    await beside(page).locator('.lz-callout').waitFor();
    await page.locator('.slick-row').first().waitFor();
    await page.context().close();
  });
});
