import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* A summary by two dimensions (IM-04.4): LZ-GRD-19. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const words = {
  ar: { rows: 'الصفوف', second: 'ثم حسب', column: 'الأعمدة', measure: 'القيم', done: 'مكتمل', city: 'المدينة', payment: 'الدفع', download: 'تنزيل CSV', many: /قيم كثيرة/, head: 'ملخص الطلبات' },
  en: { rows: 'Rows', second: 'Then by', column: 'Columns', measure: 'Values', done: 'Done', city: 'City', payment: 'Payment', download: 'Download CSV', many: /too many values/, head: 'Summary of orders' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = () => openExample(browser, server, 'pivot-table', lang, { viewport: { width: 1200, height: 900 } });
  const total = (page: Page) => page.locator('tfoot td').last().innerText();

  test('sums are right, and a group closes and opens', async () => {
    const page = await open();
    expect(await total(page)).toBe('8,611.6');
    const group = page.getByRole('button', { name: w.done });
    const inner = page.locator('.lz-pivot-inner');
    const before = await inner.count();
    await group.click();
    expect(await group.getAttribute('aria-expanded')).toBe('false');
    expect(await inner.count()).toBe(before - 3);
    await group.click();
    expect(await inner.count()).toBe(before);
    await page.close();
  });

  test('the fields are chosen, a field is used once, and records can be counted', async () => {
    const page = await open();
    expect(await page.getByLabel(w.rows, { exact: true }).locator('option').allInnerTexts()).not.toContain(w.payment);
    await page.getByLabel(w.measure).selectOption('');
    await page.waitForFunction(() => [...document.querySelectorAll('tfoot td')].at(-1)!.textContent === '72');
    await page.getByLabel(w.second).selectOption('');
    await page.getByLabel(w.column).selectOption({ label: w.city });
    expect(await page.locator('thead th').count()).toBe(5);
    await page.getByLabel(w.column).selectOption('number');
    await page.getByText(w.many).waitFor();
    await page.close();
  });

  test('a number opens its records, and arrows move between the numbers', async () => {
    const page = await open();
    const opened = async () => JSON.parse((await page.locator('[data-test="opened"]').textContent())!) as unknown;
    const stops = () => page.locator('td button[tabindex="0"]').count();
    expect(await stops()).toBe(1);
    await page.locator('tfoot td button').last().click();
    expect(await opened()).toEqual([72, { rows: [] }]);
    await page.locator('tfoot td button').first().click();
    expect(await opened()).toEqual([66, { rows: [], column: 'cash' }]);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    /* The last line has no cash, so the place above it is passed over. */
    expect(await opened()).toEqual([62, { rows: ['done', 'Giza'], column: 'cash' }]);
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await page.keyboard.press('Enter');
    expect(await opened()).toEqual([62, { rows: ['done', 'Giza'] }]);
    expect(await stops()).toBe(1);
    await page.close();
  });

  test('the table is downloaded for a spreadsheet', async () => {
    const page = await open();
    /* The browser of the tests cannot name a file in Arabic, so the name is read from the link. */
    await page.evaluate(() => {
      const click = HTMLAnchorElement.prototype.click;
      HTMLAnchorElement.prototype.click = function save() {
        document.body.dataset['file'] = this.download;
        click.call(this);
      };
    });
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: w.download }).click()]);
    expect(await page.evaluate(() => document.body.dataset['file'])).toBe(`${w.head}.csv`);
    const text = await (await import('node:fs/promises')).readFile(await download.path(), 'utf8');
    expect(text.startsWith('\uFEFF')).toBe(true);
    expect(text.trim().split('\r\n').at(-1)).toMatch(/,8611\.6$/);
    await page.close();
  });
});
