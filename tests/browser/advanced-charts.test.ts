import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.4, first part. Each picture is also there in words, and it runs from the side where reading starts. */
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
  ar: { orders: 'الطلبات حسب الحالة', done: 'مكتمل', channels: 'المبيعات حسب القناة', users: 'المستخدمون', near: 'قريب من الحد', stock: 'المخزون', past: 'تجاوز الحد', steps: 'من الزيارة إلى الطلب', lost: 'فُقد 9,000 (75%)', backup: 'النسخ الاحتياطي: 30 مرة', failed: 'فاشل', none: 'لا توجد بيانات', next: 'ArrowLeft' },
  en: { orders: 'Orders by status', done: 'Completed', channels: 'Sales by channel', users: 'Users', near: 'Near the limit', stock: 'Stock', past: 'Past the limit', steps: 'From visit to order', lost: 'Lost 9,000 (75%)', backup: 'Backup: 30 runs', failed: 'Failed', none: 'No data', next: 'ArrowRight' },
} as const;
const plain = (text: string) => text.replace(/[\u061C\u200E\u200F\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim();

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (options = {}) => openExample(browser, server, 'advanced-charts', lang, { viewport: { width: 1200, height: 900 }, ...options });

  test('the parts of a whole are read with their value and share', async () => {
    const page = await open();
    const first = page.getByRole('list', { name: w.orders }).getByRole('listitem').first();
    expect(plain(await first.innerText())).toMatch(new RegExp(`${w.done} 6,400 5[67](\\.\\d)?%`));
    expect(await page.locator('.lz-ring').first().innerText()).toContain('11,350');
    await page.getByText(w.none).waitFor();
    /* An English name in an Arabic list still starts beside its color. */
    const gaps = await page.locator('.lz-parts').first().locator('li').evaluateAll(all => all.map(one => {
      const [color, name] = [one.querySelector('svg')!.getBoundingClientRect(), one.querySelector('bdi')!.getBoundingClientRect()];
      return Math.round(Math.max(name.left - color.right, color.left - name.right));
    }));
    expect(new Set(gaps).size).toBe(1);
    await page.close();
  });

  test('the first part of a bar stands where reading starts', async () => {
    const page = await open();
    const [bar, first] = await page.locator('.lz-shares > svg').first().evaluate(svg => [svg.getBoundingClientRect(), svg.querySelector(':scope > rect')!.getBoundingClientRect()].map(({ left, right, width }) => ({ left, right, width })));
    expect(first!.width / bar!.width).toBeCloseTo(0.62, 1);
    expect(Math.abs(lang === 'ar' ? bar!.right - first!.right : bar!.left - first!.left)).toBeLessThan(2);
    await page.close();
  });

  test('a gauge says its value and its state, also when low is bad', async () => {
    const page = await open();
    expect(await page.getByRole('meter', { name: w.users }).getAttribute('aria-valuetext')).toMatch(new RegExp(`^84 .+ 100, ${w.near}$`));
    expect(await page.getByRole('meter', { name: w.stock }).getAttribute('aria-valuetext')).toContain(w.past);
    const [dial, value] = await page.locator('.lz-gauge > svg').first().evaluate(svg => [svg.getBoundingClientRect(), svg.querySelector('.lz-gauge-value')!.getBoundingClientRect()].map(({ left, right }) => ({ left, right })));
    expect(Math.abs(lang === 'ar' ? dial!.right - value!.right : value!.left - dial!.left)).toBeLessThan(4);
    await page.close();
  });

  test('the steps say what is lost, and nothing where nothing is lost', async () => {
    const page = await open();
    const steps = page.getByRole('list', { name: w.steps }).getByRole('listitem');
    expect(await steps.count()).toBe(4);
    expect(plain(await steps.nth(1).innerText())).toContain(w.lost);
    expect(await steps.nth(3).locator('.lz-funnel-lost').count()).toBe(0);
    await page.close();
  });

  test('the runs are one stop, and arrows read each of them', async () => {
    const page = await open();
    const blocks = page.getByRole('toolbar', { name: w.backup });
    expect(await blocks.locator('button[tabindex="0"]').count()).toBe(1);
    await blocks.locator('button').nth(10).focus();
    await page.keyboard.press(w.next);
    const tip = page.getByRole('tooltip');
    await tip.waitFor();
    expect(await tip.innerText()).toContain(`${w.failed}: 12/11/2026`);
    /* Not by color alone: a failed run is higher. */
    const heights = await blocks.locator('button').evaluateAll(all => [9, 20, 11].map(at => Number.parseFloat(getComputedStyle(all[at]!, '::before').height)));
    expect(heights[0]).toBeLessThan(heights[1]!);
    expect(heights[1]).toBeLessThan(heights[2]!);
    await page.close();
  });

  test('nothing is wider than a phone', async () => {
    const page = await open({ viewport: { width: 320, height: 800 } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.close();
  });
});
