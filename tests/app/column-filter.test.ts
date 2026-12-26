import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* IM-04.4 in the application: the filter in the header of a column asks the server and writes its condition into the search field. */
const words = {
  ar: { status: 'الحالة', price: 'السعر', apply: 'تطبيق', clear: 'مسح' },
  en: { status: 'Status', price: 'Price', apply: 'Apply', clear: 'Clear' },
} as const;

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  const w = words[lang];
  /* Other tests add products meanwhile, but none with such a code. */
  const names = sql<Record<string, number>>(`SELECT json_object_agg("Status", n) FROM (SELECT "Status", count(*) AS n FROM "Products" WHERE "Code" LIKE 'KI-%' GROUP BY 1) t`);

  test('two values and a number, with the keyboard', async () => {
    const page = await open(browser, `app-${lang}`, '/products?q=KI-');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const header = (title: string) => page.locator('.slick-header-column').filter({ has: page.locator('.slick-column-name', { hasText: new RegExp(`^${title}$`) }) });
    const total = async () => Number((await page.locator('.slick-pg-stat').innerText()).replaceAll(/\D+/g, ' ').trim().split(' ').at(-1));
    const all = Object.values(names).reduce((sum, n) => sum + n, 0);
    await expect.poll(total).toBe(all);

    const button = header(w.status).locator('button');
    /* While the page is put together its list is there but cannot be seen, and takes no focus. */
    await button.waitFor();
    await button.focus();
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog');
    const boxes = panel.getByRole('checkbox');
    /* The first one is for all of them. The first two values follow. */
    for (const at of [1, 2]) { await boxes.nth(at).focus(); await page.keyboard.press('Space'); }
    await page.keyboard.press('Enter');
    await expect.poll(() => panel.count()).toBe(0);
    expect(await button.evaluate(one => one === document.activeElement)).toBe(true);
    const [draft, active] = [names['draft'] ?? 0, names['active'] ?? 0];
    await expect.poll(total).toBe(draft + active);
    /* A press in the header sorts, but not one in the filter. */
    expect(await page.locator('.slick-sort-indicator-asc, .slick-sort-indicator-desc').evaluateAll(marks => marks.map(mark => mark.closest<HTMLElement>('.slick-header-column')!.dataset['id']))).not.toContain('Status');
    const field = page.getByRole('searchbox').or(page.locator('.lz-query input')).last();
    /* What was searched for stays. */
    expect(await field.inputValue()).toMatch(new RegExp(`KI-.*${w.status}|${w.status}.*KI-`));

    await header(w.price).locator('button').click();
    await panel.locator('input').last().fill('100');
    await panel.getByRole('button', { name: w.apply }).click();
    const both = sql<number>(`SELECT count(*) FROM "Products" WHERE "Code" LIKE 'KI-%' AND "Status" IN ('draft', 'active') AND "Price" = 100`);
    if (both) await expect.poll(total).toBe(both);
    else await expect.poll(() => page.locator('.slick-row').count()).toBe(0);
    expect(await field.inputValue()).toContain(w.price);
    await check(page, errors);

    /* The address keeps it. Taking one away leaves the other. */
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.reload();
    await header(w.price).locator('button').click();
    expect(await panel.locator('input').last().inputValue()).toMatch(/^100/);
    await panel.getByRole('button', { name: w.clear }).click();
    await expect.poll(total).toBe(draft + active);
    await page.context().close();
  });

  test('every title of a column can be read beside its filter', async () => {
    const page = await open(browser, `app-${lang}`, '/products');
    for (const address of ['/products', '/orders', '/people', '/audit']) {
      await page.goto(address);
      await page.locator('.host-column-filter button').first().waitFor();
      expect(await page.locator('.slick-column-name').evaluateAll(all => all.filter(name => {
        /* Half a pixel too few already brings the dots, and scrollWidth is a whole number. */
        const text = document.createRange();
        text.selectNodeContents(name);
        return !name.querySelector('.lz-sr') && text.getBoundingClientRect().width > name.getBoundingClientRect().width;
      }).map(name => name.textContent)), address).toEqual([]);
    }
    await page.context().close();
  });
});
