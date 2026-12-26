import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.2, second part. Tabs move with the arrows of the reading direction and keep what was typed; the path shortens in its middle. */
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
  ar: { parts: 'أجزاء المنتج', general: 'عام', prices: 'الأسعار أخطاء: 2', orders: 'الطلبات 38', log: 'السجل', name: 'الاسم', period: 'المدة', day: 'اليوم', year: 'السنة', above: 'صفحات أعلى', path: 'مسار الصفحة', middle: ['المنتجات', 'الأثاث', 'المكتب'], shown: ['المتجر', 'الكراسي'], settings: 'أقسام الإعدادات', mail: 'رسالة عند كل طلب', store: 'اسم المتجر', sections: 'أقسام الصفحة', first: 'المتجر', inner: 'مواعيد العمل', beforeLast: 'الرسائل', last: 'الأمان', next: 'ArrowLeft', previous: 'ArrowRight' },
  en: { parts: 'Parts of the product', general: 'General', prices: 'Prices Errors: 2', orders: 'Orders 38', log: 'History', name: 'Name', period: 'Period', day: 'Day', year: 'Year', above: 'Pages above', path: 'Path of the page', middle: ['Products', 'Furniture', 'Office'], shown: ['Store', 'Chairs'], settings: 'Sections of the settings', mail: 'A message for each order', store: 'Name of the store', sections: 'Sections of the page', first: 'Store', inner: 'Opening hours', beforeLast: 'Messages', last: 'Security', next: 'ArrowRight', previous: 'ArrowLeft' },
} as const;
const open = (lang: 'ar' | 'en', name: string, options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const tab = (page: Page, list: string, name: string) => page.getByRole('tablist', { name: list }).getByRole('tab', { name, exact: true });
  /* `expect.poll` loses its test when several run at once, so the page itself is waited for. */
  const isOpen = (page: Page, list: string, name: string) => page.getByRole('tablist', { name: list }).getByRole('tab', { name, exact: true, selected: true }).waitFor();

  test('the arrows follow the reading direction and pass over a tab that is off', async () => {
    const page = await open(lang, 'page-top');
    await tab(page, w.parts, w.general).focus();
    await page.keyboard.press(w.next);
    await isOpen(page, w.parts, w.prices);
    await page.keyboard.press(w.next);
    await page.keyboard.press(w.next);
    await isOpen(page, w.parts, w.log);
    await page.keyboard.press(w.next);
    await isOpen(page, w.parts, w.general);
    await page.keyboard.press(w.previous);
    await isOpen(page, w.parts, w.log);
    await page.keyboard.press('Home');
    await isOpen(page, w.parts, w.general);
    await page.keyboard.press('End');
    await isOpen(page, w.parts, w.log);
    expect(await page.getByRole('tablist', { name: w.parts }).locator('[tabindex="0"]').count()).toBe(1);
    await page.close();
  });

  test('on a narrow page the row of tabs scrolls and not the page, inside a grid too', async () => {
    const page = await open(lang, 'page-top', { viewport: { width: 320, height: 800 } });
    const sizes = await page.getByRole('tablist', { name: w.parts }).evaluate(row => {
      row.parentElement!.parentElement!.style.display = 'grid';
      return [row.scrollWidth > row.clientWidth, document.documentElement.scrollWidth];
    });
    expect(sizes).toEqual([true, 320]);
    await page.close();
  });

  test('a panel has the name of its tab and keeps what was typed', async () => {
    const page = await open(lang, 'page-top');
    await page.getByLabel(w.name, { exact: true }).fill('X-9');
    await tab(page, w.parts, w.orders).click();
    expect(await page.getByRole('tabpanel', { name: w.orders, exact: true }).isVisible()).toBe(true);
    expect(await page.getByLabel(w.name, { exact: true }).isVisible()).toBe(false);
    await tab(page, w.parts, w.general).click();
    expect(await page.getByLabel(w.name, { exact: true }).inputValue()).toBe('X-9');
    await page.close();
  });

  test('slow tabs open only on Enter', async () => {
    const page = await open(lang, 'page-top');
    await tab(page, w.period, w.day).focus();
    await page.keyboard.press(w.next);
    expect(await tab(page, w.period, w.year).evaluate(e => e === document.activeElement)).toBe(true);
    await isOpen(page, w.period, w.day);
    await page.keyboard.press('Enter');
    await isOpen(page, w.period, w.year);
    await page.close();
  });

  test('on a phone the row of tabs scrolls inside itself', async () => {
    const page = await open(lang, 'page-top', { viewport: { width: 320, height: 700 } });
    await tab(page, w.parts, w.general).focus();
    await page.keyboard.press('End');
    await isOpen(page, w.parts, w.log);
    await page.waitForFunction(() => { const tabs = document.querySelector('[role="tablist"]')!; const [a, b] = [tabs.lastElementChild!.getBoundingClientRect(), tabs.getBoundingClientRect()]; return a.left >= b.left - 1 && a.right <= b.right + 1; });
    expect(await page.evaluate(() => [document.documentElement.scrollWidth, window.scrollX])).toEqual([320, 0]);
    await page.close();
  });

  test('a list of tabs moves up and down, and is a choice on a phone', async () => {
    const page = await open(lang, 'settings');
    await page.getByLabel(w.store).fill('X-9');
    await page.getByRole('tablist', { name: w.settings }).getByRole('tab').first().focus();
    await page.keyboard.press('ArrowDown');
    await page.getByRole('switch', { name: w.mail }).waitFor();
    await page.setViewportSize({ width: 390, height: 800 });
    const choice = page.getByRole('combobox', { name: w.settings });
    await choice.waitFor();
    expect(await choice.inputValue()).toBe('mail');
    expect(await page.getByRole('tablist').count()).toBe(0);
    await choice.selectOption('store');
    expect(await page.getByLabel(w.store).inputValue()).toBe('X-9');
    await page.close();
  });

  test('a long path keeps its ends and puts the middle in a menu', async () => {
    const page = await open(lang, 'page-top', { viewport: { width: 390, height: 800 } });
    const path = page.getByRole('navigation', { name: w.path }).nth(1);
    expect(await path.getByRole('link').allTextContents()).toEqual(w.shown);
    const current = path.locator('[aria-current="page"]');
    expect(await current.evaluate(e => e.scrollWidth > e.clientWidth && e.getAttribute('title') === e.textContent)).toBe(true);
    await path.getByRole('button', { name: w.above }).click();
    const items = page.getByRole('menuitem');
    await items.first().waitFor();
    expect((await items.allTextContents()).map(x => x.trim())).toEqual(w.middle);
    await items.nth(1).click();
    await page.waitForURL('**#level-3');
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.close();
  });

  test('the list of a long page marks the part that is being read', async () => {
    const page = await open(lang, 'long-page', { viewport: { width: 1200, height: 700 } });
    const nav = page.getByRole('navigation', { name: w.sections });
    const current = (name: string) => nav.locator('[aria-current="location"]', { hasText: name }).waitFor();
    await current(w.first);
    await page.mouse.move(600, 400);
    await page.mouse.wheel(0, 300);
    await current(w.inner);
    expect(await nav.locator('[aria-current]').count()).toBe(1);
    /* The last part never reaches the top, and still counts when it was asked for. So does the one before it. */
    for (const name of [w.last, w.beforeLast]) {
      await nav.getByRole('link', { name }).click();
      await current(name);
      await page.waitForTimeout(100);
      await current(name);
    }
    await page.keyboard.press('Tab');
    expect(new URL(page.url()).hash).toBe('#mail');
    const list = await nav.boundingBox();
    expect(list!.y).toBeGreaterThan(0);
    await page.close();
  });
  test('paper has no buttons and is white in a dark theme', async () => {
    const page = await open(lang, 'page-top');
    await page.evaluate(() => new Promise(done => {
      document.documentElement.dataset['lzTheme'] = 'azure-dark';
      document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', media: 'print', href: '/src/Lozema.Core/dist/lozema-print.css', onload: done }));
    }));
    await page.emulateMedia({ media: 'print' });
    expect(await page.getByRole('button').count()).toBe(0);
    expect(await page.getByRole('heading', { level: 1 }).isVisible()).toBe(true);
    expect(await page.evaluate(() => [getComputedStyle(document.body).backgroundColor, getComputedStyle(document.querySelector('h1')!).color])).toEqual(['rgb(255, 255, 255)', 'rgb(0, 0, 0)']);
    await page.close();
  });
});
