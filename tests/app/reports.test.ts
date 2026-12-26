import fs from 'node:fs/promises';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* LZ-ADM-13 in the application: choose a report, arrange it, keep it as a view, open the view again, and take the file. */
const words = {
  ar: { products: 'مبيعات المنتجات', period: 'الفترة', rows: 'الصفوف', second: 'ثم حسب', across: 'الأعمدة', sum: 'القيم', cancelled: 'مع الطلبات الملغاة', views: /^طرق العرض/, saveAs: 'حفظ كعرض جديد', name: 'اسم العرض', save: 'حفظ', download: 'تنزيل CSV', choose: 'اختر تاريخ البداية وتاريخ النهاية.' },
  en: { products: 'Product sales', period: 'Period', rows: 'Rows', second: 'Then by', across: 'Columns', sum: 'Values', cancelled: 'With cancelled orders', views: /^Views/, saveAs: 'Save as a new view', name: 'Name of the view', save: 'Save', download: 'Download CSV', choose: 'Choose a start date and an end date.' },
} as const;

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  const w = words[lang];
  const start = async (address: string) => {
    const page = await open(browser, `app-${lang}`, address);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    return { page, errors };
  };

  test('a report is arranged, saved, opened again and downloaded', async () => {
    const { page, errors } = await start('/reports?report=Orders&period=OwnDays&from=2020-01-01&rows=Status');
    const total = page.locator('tfoot td').last();
    const shown = async () => Number((await total.innerText()).replaceAll(/[^\d.]/g, ''));
    await page.getByText(w.choose).waitFor();
    await page.locator('.lz-pair input').nth(1).fill('31/12/2030');
    await page.locator('.lz-pair input').nth(1).press('Tab');
    /* The number of orders is what the database holds, with and without the cancelled ones. Drafts are no orders yet. */
    const [all, sold] = sql<[number, number]>(`SELECT json_build_array(count(*), count(*) FILTER (WHERE "Status" <> 'cancelled')) FROM "Orders" WHERE "Status" <> 'new'`);
    await expect.poll(async () => (await total.count()) && shown()).toBe(sold);
    await page.getByLabel(w.cancelled).check();
    await expect.poll(shown).toBe(all);

    await page.getByLabel(w.products).check();
    await page.getByLabel(w.period).selectOption('ThisYear');
    await page.getByLabel(w.rows, { exact: true }).selectOption('Month');
    await page.getByLabel(w.second).selectOption('');
    await page.getByLabel(w.across).selectOption('Category');
    await page.getByLabel(w.sum).selectOption('Quantity');
    await expect.poll(() => page.locator('thead th').count()).toBeGreaterThan(3);
    const before = await page.locator('.lz-pivot-table').innerText();

    await page.getByRole('button', { name: w.views }).click();
    await page.getByRole('menuitem', { name: w.saveAs }).click();
    await page.getByLabel(w.name).fill(`Quantities ${lang}`);
    await page.getByRole('dialog').getByRole('button', { name: w.save, exact: true }).click();
    await page.waitForURL(/[?&]view=\d+/);
    await page.goto(`/reports?view=${new URL(page.url()).searchParams.get('view')}`);
    await expect.poll(() => page.locator('.lz-pivot-table').innerText()).toBe(before);

    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: w.download }).click()]);
    const last = (await fs.readFile(await file.path(), 'utf8')).trim().split('\r\n').at(-1)!;
    expect(Number(last.split(',').at(-1))).toBe(await shown());
    await check(page, errors);
    await page.context().close();
  });

  test('a wrong address opens the usual report', async () => {
    const { page, errors } = await start('/reports?report=x&period=x&rows=x&across=x&sum=x');
    await page.locator('tfoot').waitFor();
    expect(await page.getByLabel(w.rows, { exact: true }).inputValue()).toBe('Month');
    await check(page, errors);
    await page.context().close();
  });
});
