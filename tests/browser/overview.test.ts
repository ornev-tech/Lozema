import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { allThemes } from '../lib/stage';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-13, 14 and 18: numbers as tones, records beside each other, and things that people put in order. */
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
  /* Only the example, without the page of the library around it. A scene is one state of it, `props` are properties as in the playground. */
  const open = async (name: string, { scene = '', props = {}, ...options }: Parameters<Browser['newPage']>[0] & { scene?: string; props?: Record<string, unknown> } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    const given = Object.entries(props).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}${given}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const order = (page: Page) => page.locator('.lz-arrange > [data-item]').evaluateAll(all => all.map(one => (one as HTMLElement).dataset.item).join(' '));
  const inOrder = (page: Page, wanted: string) => page.waitForFunction(text => [...document.querySelectorAll<HTMLElement>('.lz-arrange > [data-item]')].map(one => one.dataset.item).join(' ') === text, wanted);
  const said = (page: Page, text: string) => page.getByText(text).first().waitFor({ state: 'attached' });

  test('the comparison counts and marks what differs, also for those who listen', async ({ expect: within }) => {
    const page = await open('ComparisonViewer');
    within(await page.locator('.lz-compare-head > output').textContent()).toBe(t('3 فروق', '3 differences'));
    const row = page.getByRole('row', { name: new RegExp(t('أيام التسليم', 'Days to deliver')) });
    within(await row.getByRole('cell').allTextContents()).toEqual(['5', t('مختلف: 12', 'Differs: 12')]);
    const only = page.getByRole('switch', { name: t('الفروق فقط', 'Only what differs') });
    await only.focus();
    await page.keyboard.press('Space');
    await row.waitFor();
    within(await page.locator('.lz-compare tbody th[scope=row]').allTextContents()).toEqual([t('سعر المكتب', 'Price of a desk'), t('أيام التسليم', 'Days to deliver'), t('ملاحظة', 'Note')]);
    await page.close();
  });

  test('in a narrow place the comparison scrolls and the names of the fields stay', async ({ expect: within }) => {
    const page = await open('ComparisonViewer', { viewport: { width: 320, height: 800 } });
    const box = page.locator('.lz-compare-box');
    const name = page.locator('.lz-compare tbody th[scope=row]').first();
    const before = (await name.boundingBox())!.x;
    await box.focus();
    within(await box.evaluate((e, by) => { e.scrollLeft = by; return Math.abs(e.scrollLeft); }, lang === 'ar' ? -60 : 60)).toBeGreaterThan(20);
    within(Math.abs((await name.boundingBox())!.x - before)).toBeLessThanOrEqual(1);
    within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });

  test('the heatmap is a table with every number, shown or not', async ({ expect: within }) => {
    const page = await open('Heatmap', { props: { numbers: false } });
    const row = page.getByRole('row', { name: new RegExp(t('الأربعاء', 'Wednesday')) });
    within(await row.getByRole('cell').allTextContents()).toEqual(['5', '17', '24', '37', `–${t('لا بيانات', 'No data')}`]);
    const cell = row.getByRole('cell').nth(3);
    within(await cell.getAttribute('title')).toBe(`${t('الأربعاء', 'Wednesday')}, 18: 37`);
    within(await cell.getAttribute('class')).toBe('lz-heat-5');
    /* 0 was measured, and has the lightest tone. */
    within(await page.getByRole('row', { name: new RegExp(t('الثلاثاء', 'Tuesday')) }).getByRole('cell').nth(2).getAttribute('class')).toBe('lz-heat-1');
    await page.close();
  });

  test('every number can be read on its tone, and neighboring tones differ, in every theme', async ({ expect: within }) => {
    const page = await open('Heatmap');
    const found: string[] = [];
    for (const theme of allThemes) {
      const { ratios, steps } = await page.evaluate(one => {
        document.documentElement.dataset.lzTheme = one;
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
        const light = (color: string) => {
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
        const looks = [1, 2, 3, 4, 5].map(level => getComputedStyle(document.querySelector(`td.lz-heat-${level}`)!)).map(({ color, backgroundColor }) => ({ text: light(color), back: light(backgroundColor) }));
        return { ratios: looks.map(({ text, back }) => ratio(text, back)), steps: looks.slice(1).map(({ back }, at) => ratio(back, looks[at]!.back)) };
      }, theme);
      if (Math.min(...ratios) < 4.5) found.push(`${theme}: text ${ratios.map(one => one.toFixed(2)).join(' ')}`);
      if (Math.min(...steps) < 1.08) found.push(`${theme}: steps ${steps.map(one => one.toFixed(2)).join(' ')}`);
    }
    within(found).toEqual([]);
    await page.close();
  });

  test('an item moves by its menu and by keyboard, keeps the focus and says where it is', async ({ expect: within }) => {
    const page = await open('Arrange');
    const grip = page.getByRole('button', { name: t('نقل: مبيعات اليوم', 'Move: Sales today') });
    await grip.click();
    within(await page.getByRole('menuitem', { name: t('إلى البداية', 'To the start') }).getAttribute('aria-disabled')).toBe('true');
    await page.getByRole('menuitem', { name: t('إلى النهاية', 'To the end') }).click();
    await inOrder(page, 'stock late team sales');
    await said(page, t('«مبيعات اليوم» الآن في الموضع 4 من 4', '“Sales today” is now at place 4 of 4'));
    await grip.and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Alt+ArrowUp');
    await inOrder(page, 'stock late sales team');
    await grip.and(page.locator(':focus')).waitFor();
    /* The arrow that points where the reading goes. */
    await page.keyboard.press(t('Alt+ArrowLeft', 'Alt+ArrowRight'));
    await inOrder(page, 'stock late team sales');
    await page.keyboard.press('Alt+ArrowDown');
    await said(page, t('لا مكان بعد ذلك لـ «مبيعات اليوم»', 'No further place for “Sales today”'));
    within(await order(page)).toBe('stock late team sales');
    await page.close();
  });

  test('an item is dragged with the mouse, Escape puts it back, and a small shake moves nothing', async ({ expect: within }) => {
    const page = await open('Arrange');
    const item = (id: string) => page.locator(`.lz-arrange > [data-item=${id}] > div`);
    const middle = async (id: string) => { const box = (await item(id).boundingBox())!; return { x: box.x + box.width / 2, y: box.y + box.height / 2 }; };
    const [from, to] = [await middle('sales'), await middle('late')];
    const drag = async () => {
      await page.mouse.move(from.x, from.y);
      await page.mouse.down();
      await page.mouse.move(from.x, from.y + 20);
      await page.mouse.move(to.x, to.y, { steps: 4 });
      await inOrder(page, 'stock late sales team');
    };
    await drag();
    await page.keyboard.press('Escape');
    await inOrder(page, 'sales stock late team');
    await page.mouse.up();
    within(await page.locator('.lz-arrange-ghost').count()).toBe(0);
    await said(page, t('عاد «مبيعات اليوم» إلى مكانه', '“Sales today” is back at its place'));
    await drag();
    await page.mouse.up();
    within(await page.locator('.lz-arrange-ghost').count()).toBe(0);
    await said(page, t('«مبيعات اليوم» الآن في الموضع 3 من 4', '“Sales today” is now at place 3 of 4'));
    const { x, y } = await middle('stock');
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 3, y + 3);
    await page.mouse.up();
    within(await order(page)).toBe('stock late sales team');
    await page.close();
  });

  test('in a grid what is fixed stays, and the others pass over it', async ({ expect: within }) => {
    const page = await open('Arrange', { scene: 'grid' });
    within(await page.getByRole('button', { name: t('نقل: الغلاف', 'Move: Cover') }).count()).toBe(0);
    await page.getByRole('button', { name: t('نقل: من الخلف', 'Move: Back') }).click();
    await page.getByRole('menuitem', { name: t('إلى البداية', 'To the start') }).click();
    await inOrder(page, 'cover back front side size');
    const [first, second] = [await page.locator('[data-item=back]').boundingBox(), await page.locator('[data-item=cover]').boundingBox()];
    await page.mouse.move(first!.x + first!.width / 2, first!.y + first!.height - 6);
    await page.mouse.down();
    await page.mouse.move(second!.x + second!.width / 2, second!.y + second!.height / 2, { steps: 5 });
    await page.mouse.up();
    within(await order(page)).toBe('cover back front side size');
    await page.close();
  });

  /* Only this engine can send real touches. */
  test.skipIf(engine !== 'chromium')('a finger that rests drags, one that moves at once scrolls', async ({ expect: within }) => {
    /* Each on a page of its own: after a swipe the page glides on, and then the browser keeps the next touch for itself. */
    const begin = async () => {
      const page = await open('Arrange', { hasTouch: true, viewport: { width: 390, height: 800 } });
      const touch = await page.context().newCDPSession(page);
      const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
      const box = (await page.locator('[data-item=sales] > div').boundingBox())!;
      return { page, send, x: box.x + box.width / 2, y: box.y + box.height / 2 };
    };
    const swipe = await begin();
    await swipe.send('touchStart', swipe.x, swipe.y);
    await swipe.send('touchMove', swipe.x, swipe.y + 70);
    await swipe.page.waitForTimeout(500);
    within(await swipe.page.locator('.lz-arrange-ghost').count()).toBe(0);
    await swipe.send('touchEnd');
    within(await order(swipe.page)).toBe('sales stock late team');
    await swipe.page.close();
    const { page, send, x, y } = await begin();
    await send('touchStart', x, y);
    await page.locator('.lz-arrange-ghost').waitFor();
    const last = (await page.locator('[data-item=team]').boundingBox())!;
    await send('touchMove', x, y + 30);
    await send('touchMove', x, last.y + last.height / 2);
    await inOrder(page, 'stock late team sales');
    await send('touchEnd');
    await said(page, t('«مبيعات اليوم» الآن في الموضع 4 من 4', '“Sales today” is now at place 4 of 4'));
    await page.close();
  });
});
