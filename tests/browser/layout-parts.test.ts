import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-02 and LZ-ADD-04: the line between parts, and panels that people size. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  /* Only the example, without the page of the library around it. A scene is one state of it. */
  const open = async (name: string, { scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const [wider, narrower] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  /* The first panel stands on the right in Arabic, so there a pull to the left makes it wider. */
  const toEnd = lang === 'ar' ? -1 : 1;
  const bar = (page: Page) => page.getByRole('separator', { name: t('عرض: الطلبات', 'Width: Orders') });
  const widthOf = (page: Page, name: string) => page.getByRole('group', { name, exact: true }).first().evaluate(e => Math.round(e.getBoundingClientRect().width));
  const orders = t('الطلبات', 'Orders');

  test('a divider is a separator with its words, and a decorative one is not read', async ({ expect: within }) => {
    const page = await open('Divider');
    await within.poll(() => page.getByRole('separator', { name: t('أو', 'or'), exact: true }).count()).toBe(1);
    await within.poll(() => page.locator('hr[aria-orientation=vertical]').count()).toBe(2);
    within(await page.locator('.lz-divider-accent').getAttribute('aria-hidden')).toBe('true');
    /* `start` leaves a short line before the words, on the side where reading begins. */
    const place = await page.locator('.lz-divider-start').evaluate(e => {
      const [line, words] = [e.getBoundingClientRect(), e.querySelector('span')!.getBoundingClientRect()];
      return { left: words.left - line.left, right: line.right - words.right };
    });
    within(lang === 'ar' ? place.right : place.left).toBeLessThan(40);
    within(lang === 'ar' ? place.left : place.right).toBeGreaterThan(200);
    await page.close();
  });

  test('the arrow keys move a bar as the eye expects, up to the limits', async ({ expect: within }) => {
    const page = await open('Splitter');
    await bar(page).focus();
    const before = await widthOf(page, orders);
    await page.keyboard.press(wider!);
    await within.poll(() => widthOf(page, orders)).toBe(before + 16);
    await page.keyboard.press(`Shift+${narrower}`);
    await within.poll(() => widthOf(page, orders)).toBe(before + 16 - 64);
    await page.keyboard.press('Home');
    await within.poll(() => widthOf(page, orders)).toBe(140);
    await page.keyboard.press(narrower!);
    await within.poll(() => widthOf(page, orders)).toBe(140);
    await page.keyboard.press('End');
    await within.poll(() => widthOf(page, t('الطلب', 'Order'))).toBe(200);
    within(await bar(page).getAttribute('aria-valuetext')).toMatch(/\d+\W*%/);
    await page.close();
  });

  test('a bar is pulled, Escape puts it back, and a hard pull closes the panel', async ({ expect: within }) => {
    const page = await open('Splitter');
    const before = await widthOf(page, orders);
    const box = (await bar(page).boundingBox())!;
    const [x, y] = [box.x + box.width / 2, box.y + 40];
    const pull = async (by: number) => {
      await page.mouse.move(x, y);
      await page.mouse.down();
      await page.mouse.move(x + toEnd * by, y, { steps: 4 });
    };
    await pull(90);
    await within.poll(() => widthOf(page, orders)).toBe(before + 90);
    await page.keyboard.press('Escape');
    await within.poll(() => widthOf(page, orders)).toBe(before);
    await page.mouse.up();
    await within.poll(() => widthOf(page, orders)).toBe(before);
    await pull(-before + 20);
    await page.mouse.up();
    await page.locator('.lz-split-panel[hidden]').waitFor({ state: 'attached' });
    /* The button brings back the size from before the pull. */
    await page.getByRole('button', { name: t('فتح: الطلبات', 'Open: Orders') }).click();
    await within.poll(() => widthOf(page, orders)).toBe(before);
    await page.close();
  });

  test('a panel closes with the button and the Enter key, and what stands in it is kept', async ({ expect: within }) => {
    const page = await open('Splitter');
    const field = page.getByRole('textbox');
    await field.fill('10760');
    await page.getByRole('button', { name: t('إغلاق: الملاحظات', 'Close: Notes') }).click();
    await field.waitFor({ state: 'hidden' });
    const button = page.getByRole('button', { name: t('فتح: الملاحظات', 'Open: Notes') });
    within(await button.getAttribute('aria-expanded')).toBe('false');
    await page.getByRole('separator', { name: t('ارتفاع: التفاصيل', 'Height: Details') }).press('Enter');
    await field.waitFor({ state: 'visible' });
    within(await field.inputValue()).toBe('10760');
    await page.close();
  });

  test('on a phone the panels stand one below the other', async ({ expect: within }) => {
    const page = await open('Splitter', { viewport: { width: 320, height: 800 } });
    await bar(page).waitFor({ state: 'hidden' });
    const [first, second] = await Promise.all([orders, t('الطلب', 'Order')].map(name => page.getByRole('group', { name, exact: true }).first().boundingBox()));
    within(second!.y).toBeGreaterThanOrEqual(first!.y + first!.height);
    within(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.close();
  });

  test('at every width the panels stand still, also where only the bars do not fit any more', async ({ expect: within }) => {
    const page = await open('Splitter');
    await page.evaluate(() => {
      const changes: number[] = [];
      Object.assign(window, { changes });
      let was = '';
      const look = () => {
        const now = document.querySelector('.lz-split')!.className;
        if (now !== was) changes.push(innerWidth);
        was = now;
        requestAnimationFrame(look);
      };
      look();
    });
    for (let width = 440; width >= 320; width -= 8) {
      await page.setViewportSize({ width, height: 900 });
      await page.waitForTimeout(60);
    }
    /* As it was at first, and once below each other. */
    within(await page.evaluate(() => (window as unknown as { changes: number[] }).changes.length)).toBe(2);
    await page.close();
  });

  test('a layout is kept in the browser, and one for other panels is not used', async ({ expect: within }) => {
    const page = await open('Splitter');
    const go = async () => {
      await page.goto(`${server.url}/${lang}/stage/Splitter.html#language=${lang}&${new URLSearchParams({ 'p.saveAs': '"test"' })}`);
      await page.reload();
      await bar(page).waitFor();
    };
    await go();
    const before = await widthOf(page, orders);
    await bar(page).press(wider!);
    await within.poll(() => page.evaluate(() => localStorage.getItem('lozema-split-test'))).not.toBe(null);
    await go();
    await within.poll(() => widthOf(page, orders)).toBe(before + 16);
    await page.evaluate(() => localStorage.setItem('lozema-split-test', '{"sizes":{"other":100},"closed":{}}'));
    await go();
    await within.poll(() => widthOf(page, orders)).toBe(before);
    await page.close();
  });

  test('bars that stand still take no focus and do not move', async ({ expect: within }) => {
    const page = await open('Splitter', { scene: 'disabled' });
    const fixed = page.locator('[role=separator][aria-disabled=true]');
    await fixed.waitFor();
    const before = await widthOf(page, orders);
    await fixed.press('End');
    within(await widthOf(page, orders)).toBe(before);
    within(await fixed.getAttribute('tabindex')).toBe('-1');
    await page.close();
  });
});
