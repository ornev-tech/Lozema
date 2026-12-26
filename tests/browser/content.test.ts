import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.4. Records stay readable whatever their texts are, and what the look says is there in words too. */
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
  ar: { progress: 'سير الطلب 11077', late: 'الشحن (متأخرة)', done: 'تم الطلب (مكتملة)', customer: 'العميل', send: 'إرسال رسالة', sent: 'أُرسلت الرسالة', empty: 'فارغ', omar: 'عمر حسن', sara: 'سارة أحمد', gone: 'حساب محذوف', days: ['22 ديسمبر 2026', '21 ديسمبر 2026'], older: '12 ديسمبر 2026', more: 'عرض المزيد', desk: 'مكتب خشبي', back: 'سياسة الإرجاع', pay: 'طرق الدفع' },
  en: { progress: 'Progress of order 11077', late: 'Shipped (late)', done: 'Ordered (done)', customer: 'Customer', send: 'Send a message', sent: 'The message was sent', empty: 'Empty', omar: 'Omar Hassan', sara: 'Sara Ahmed', gone: 'Deleted account', days: ['22 December 2026', '21 December 2026'], older: '12 December 2026', more: 'Show more', desk: 'Wooden desk', back: 'Return policy', pay: 'Payment methods' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'content', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
  const region = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

  test('long and mixed texts stay inside their card at every width', async () => {
    const page = await open('content-long');
    for (const width of [320, 390, 768, 1200]) {
      await page.setViewportSize({ width, height: 800 });
      const outside = await page.evaluate(() => {
        const found: string[] = [];
        for (const card of document.querySelectorAll('.lz-card')) {
          const box = card.getBoundingClientRect();
          for (const element of card.querySelectorAll('*:not(.lz-sr)')) {
            const { left, right, width: size } = element.getBoundingClientRect();
            if (size && (left < box.left - 1 || right > box.right + 1)) found.push(`${element.tagName}.${element.className}`);
          }
        }
        /* Words are not crushed into a few letters for each line either. */
        for (const element of document.querySelectorAll('.lz-items-text')) if (element.getBoundingClientRect().width < 140) found.push('narrow');
        return { found, sideways: document.documentElement.scrollWidth > window.innerWidth };
      });
      expect([width, outside]).toEqual([width, { found: [], sideways: false }]);
    }
    await page.close();
  });

  test('the steps say in words which are done and late, and stand under each other on a phone', async () => {
    const page = await open('content', { viewport: { width: 1200, height: 800 } });
    const steps = page.getByRole('list', { name: w.progress }).getByRole('listitem');
    const tops = () => steps.evaluateAll(all => new Set(all.map(e => Math.round(e.getBoundingClientRect().top))).size);
    expect(await steps.nth(0).textContent()).toContain(w.done);
    expect(await steps.nth(2).textContent()).toContain(w.late);
    expect(await steps.evaluateAll(all => all.map(e => e.getAttribute('aria-current')))).toEqual([null, null, 'step', null]);
    expect(await tops()).toBe(1);
    /* The first step is where reading starts. */
    const [first, last] = [(await steps.nth(0).boundingBox())!, (await steps.nth(3).boundingBox())!];
    expect(first.x > last.x).toBe(lang === 'ar');
    await page.setViewportSize({ width: 390, height: 800 });
    expect(await tops()).toBe(4);
    await page.close();
  });

  test('only the title of a card is a link, so its text can be marked and its button works', async () => {
    const page = await open();
    const card = region(page, w.customer);
    expect(await card.getByRole('link').count()).toBe(1);
    await card.getByRole('button', { name: w.send }).click();
    await page.getByText(w.sent).first().waitFor();
    await card.locator('dd > bdi').first().dblclick();
    expect(await page.evaluate(() => [window.getSelection()?.toString().trim() !== '', window.location.hash])).toEqual([true, '']);
    expect(await card.locator('dd').last().locator('.lz-sr').textContent()).toBe(w.empty);
    await page.close();
  });

  test('a deleted person keeps the name without a link, and a broken picture shows letters', async () => {
    const page = await open();
    expect([await page.getByRole('link', { name: w.sara }).count(), await page.getByRole('link', { name: w.omar }).count()]).toEqual([1, 0]);
    await page.getByText(w.gone).waitFor();
    await page.waitForFunction(() => document.querySelector('.lz-avatar-lg')?.textContent === 'B H');
    await page.close();
  });

  test('activity stands under its days, and older entries come on request', async () => {
    const page = await open();
    const days = page.locator('.lz-feed-box h3');
    expect(await days.allTextContents()).toEqual(w.days);
    await page.getByRole('button', { name: w.more }).click();
    await days.nth(2).waitFor();
    expect(await days.allTextContents()).toEqual([...w.days, w.older]);
    await page.close();
  });

  test('the open record is marked for everybody, and one section opens at a time', async () => {
    const page = await open();
    expect(await page.locator('.lz-items > [aria-current="true"]').textContent()).toContain(w.desk);
    const isOpen = () => page.locator('.lz-accordion > details').evaluateAll(all => all.map(e => (e as HTMLDetailsElement).open));
    expect(await isOpen()).toEqual([true, false]);
    await page.locator('summary').filter({ hasText: w.pay }).focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.lz-accordion > details')[1]?.hasAttribute('open'));
    expect(await isOpen()).toEqual([false, true]);
    await page.close();
  });
});
