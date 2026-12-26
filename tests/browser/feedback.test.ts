import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-02.5. Status and messages: what is said, how often, and where the focus goes. */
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

type Lang = 'ar' | 'en';
const open = (lang: Lang, name = 'feedback', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
const focused = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent || document.activeElement?.tagName);
/** Writes down every text that appears in a live region, as a screen reader would read it. */
const listen = (page: Page) =>
  page.evaluate(() => {
    const heard: string[] = [];
    (globalThis as unknown as { heard: string[] }).heard = heard;
    new MutationObserver(list => {
      for (const { target, addedNodes } of list) {
        const region = (target instanceof Element ? target : target.parentElement)?.closest('output, [role="alert"], [role="status"]');
        const added = [...addedNodes].map(node => (region || (node instanceof Element && node.matches('output, [role="alert"], [role="status"]')) ? node.textContent : '')).join('');
        if (added) heard.push(added);
      }
    }).observe(document.body, { subtree: true, childList: true });
  });
const heard = (page: Page) => page.evaluate(() => (globalThis as unknown as { heard: string[] }).heard);
const numbers = (page: Page) => page.locator('[data-test="numbers"]').textContent();
const words = {
  ar: { notices: 'الإشعارات (الجديد: 3)', mail: 'الرسائل (الجديد: 128)', remove: 'إزالة ', whole: 'جملة', retail: 'تجزئة', export: 'تصدير', late: 'متأخر', categories: 'التصنيفات', showError: 'إظهار خطأ', lost: 'انقطع الاتصال', save: 'حفظ', saved: 'تم الحفظ', del: 'حذف', deleted: 'حُذف الطلب', undo: 'تراجع', send: 'إرسال', notSent: 'تعذر الإرسال', filter: 'تصفية', records: 'عدد السجلات: 12', messages: 'الرسائل', close: 'إغلاق', view: 'خيارات العرض', compact: 'عرض مضغوط', other: 'زر آخر', next: 'التالي', upload: 'رفع الملفات', loading: 'جارٍ التحميل…', broken: 'حدث خطأ في الخادم', kinds: ['لا توجد بيانات بعد', 'لا توجد نتائج', 'لا تملك صلاحية العرض'] },
  en: { notices: 'Notices (new: 3)', mail: 'Mail (new: 128)', remove: 'Remove ', whole: 'Wholesale', retail: 'Retail', export: 'Export', late: 'Late', categories: 'Categories', showError: 'Show an error', lost: 'The connection was lost', save: 'Save', saved: 'Saved', del: 'Delete', deleted: 'The order was deleted', undo: 'Undo', send: 'Send', notSent: 'Could not send', filter: 'Filter', records: 'Records: 12', messages: 'Messages', close: 'Close', view: 'View options', compact: 'Compact view', other: 'Another button', next: 'Next', upload: 'Uploading files', loading: 'Loading…', broken: 'Something went wrong on the server', kinds: ['Nothing here yet', 'No results', 'You do not have access'] },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });

  test('the count sits inside its button and is part of its name (F-053)', async () => {
    const page = await open(lang);
    for (const [name, shown] of [[w.notices, '3'], [w.mail, '99+']] as const) {
      const box = button(page, name);
      const count = box.locator('.lz-count');
      expect(await count.textContent()).toBe(shown);
      const [outer, inner] = [(await box.boundingBox())!, (await count.boundingBox())!];
      expect([inner.x >= outer.x, inner.y >= outer.y, inner.x + inner.width <= outer.x + outer.width, inner.y + inner.height <= outer.y + outer.height]).toEqual([true, true, true, true]);
    }
    await page.close();
  });

  test('the focus moves to the next tag after one is removed', async () => {
    const page = await open(lang);
    await button(page, w.remove + w.retail).click();
    expect(await focused(page)).toBe(w.remove + w.export);
    await page.keyboard.press('Delete');
    expect(await focused(page)).toBe(w.remove + w.whole);
    await page.keyboard.press('Backspace');
    expect(await focused(page)).toBe(w.categories);
    const late = button(page, w.late);
    await late.click();
    expect(await late.getAttribute('aria-pressed')).toBe('false');
    await page.close();
  });

  test('every message is read out once', async () => {
    const page = await open(lang);
    /* the spinner of the page speaks after a second */
    await page.locator('output', { hasText: w.loading }).waitFor({ state: 'attached' });
    await listen(page);
    /* A toast leaves after some seconds, so the clock of the page goes on only a little for each press. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    for (const name of [w.save, w.save, w.send, w.filter, w.showError]) {
      await button(page, name).click();
      await page.clock.runFor(200);
    }
    expect(await heard(page)).toEqual([w.saved, w.saved, w.notSent, w.records, w.lost]);
    expect(await page.locator('.lz-toast').count()).toBe(3);
    expect(await page.locator('.lz-toast').evaluateAll(all => all.some(e => e.closest('output, [role="alert"], [role="status"], [aria-live]')))).toBe(false);
    await page.close();
  });

  test('a toast leaves by itself, waits while it is read, and an error stays', async () => {
    const page = await open(lang);
    /* The clock of the page stands still and moves only when told, so a slow machine sees the same. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    const toast = page.locator('.lz-toast', { hasText: w.deleted });
    await button(page, w.send).click();
    await button(page, w.del).click();
    await page.clock.runFor(1000);
    expect(await toast.count()).toBe(1);
    await page.clock.runFor(1000);
    await toast.waitFor({ state: 'detached' });
    await button(page, w.del).click();
    await toast.hover();
    await page.clock.runFor(60_000);
    expect(await toast.count()).toBe(1);
    await page.mouse.move(5, 5);
    await page.clock.runFor(2000);
    await toast.waitFor({ state: 'detached' });
    expect(await page.locator('.lz-toast', { hasText: w.notSent }).count()).toBe(1);
    await page.close();
  });

  test('F8 goes to the newest toast; its action and Escape close it and give the focus back', async () => {
    const page = await open(lang);
    /* The message with an action leaves after 1.5 seconds. The clock stands still, so that a slow machine does not lose it on the way. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await button(page, w.send).click();
    await button(page, w.del).click();
    await page.keyboard.press('F8');
    expect(await focused(page)).toBe(w.undo);
    await page.keyboard.press('Enter');
    expect([await numbers(page), await page.locator('.lz-toast').count(), await focused(page)]).toEqual(['1 0', 1, w.del]);
    await page.keyboard.press('F8');
    await page.keyboard.press('Escape');
    expect([await page.locator('.lz-toast').count(), await focused(page)]).toEqual([0, w.del]);
    /* The same for somebody who came with Tab. */
    await button(page, w.del).click();
    await page.locator('.lz-toast button').last().focus();
    await page.keyboard.press('Escape');
    expect([await page.locator('.lz-toast').count(), await focused(page)]).toEqual([0, w.del]);
    await page.close();
  });

  test('messages never grow into a wall, and an error among them stays', async () => {
    const page = await open(lang);
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await button(page, w.send).click();
    for (let i = 0; i < 6; i++) { await button(page, w.del).click(); await page.clock.runFor(100); }
    expect(await page.locator('.lz-toast').count()).toBe(4);
    expect(await page.locator('.lz-toast', { hasText: w.notSent }).count()).toBe(1);
    await page.close();
  });

  test('toasts come in at the end of the reading direction', async () => {
    const page = await open(lang, 'missing');
    const box = (await page.locator('.lz-toasts').boundingBox())!;
    const isLeft = box.x < page.viewportSize()!.width / 2;
    expect(isLeft).toBe(lang === 'ar');
    await page.close();
  });

  test('a press outside closes the panel and nothing else; the next press works', async () => {
    const page = await open(lang);
    const view = button(page, w.view);
    await view.click();
    expect(await focused(page)).toBe('INPUT');
    const panel = page.getByRole('dialog', { name: w.view });
    await page.getByText(w.compact, { exact: true }).click();
    expect(await page.getByRole('switch', { name: w.compact }).isChecked()).toBe(true);
    const other = (await button(page, w.other).boundingBox())!;
    const at = [other.x + other.width / 2, other.y + other.height / 2] as const;
    await page.mouse.click(...at);
    expect([await panel.count(), await numbers(page)]).toEqual([0, '0 0']);
    await page.mouse.click(...at);
    expect(await numbers(page)).toBe('0 1');
    await view.press('Enter');
    await page.keyboard.press('Escape');
    expect([await panel.count(), await focused(page)]).toEqual([0, w.view]);
    await page.close();
  });

  test('progress is read out in steps, and a wait only after a second', async () => {
    const page = await open(lang);
    await page.locator('output', { hasText: w.loading }).waitFor({ state: 'attached' });
    await listen(page);
    for (let i = 0; i < 6; i++) await button(page, w.next).click();
    const bar = page.getByRole('progressbar', { name: w.upload });
    expect([await bar.getAttribute('value'), (await heard(page)).length]).toEqual(['100', 0]);
    expect(await page.locator('.lz-progress', { has: bar }).locator('output').textContent()).toContain('100');
    await page.close();
    const still = await open(lang, 'feedback', { reducedMotion: 'reduce' });
    expect(await still.locator('.lz-dot-live').evaluate(e => Number.parseFloat(getComputedStyle(e, '::before').animationDuration))).toBe(0);
    await still.close();
  });

  test('an error page names the problem in its title; each empty state has its own words', async () => {
    const page = await open(lang, 'missing');
    expect([await page.getByRole('heading', { level: 1 }).last().textContent(), await page.title()]).toEqual([w.broken, w.broken]);
    expect(await page.getByRole('heading', { level: 2 }).allTextContents()).toEqual(w.kinds);
    await page.close();
  });
});
