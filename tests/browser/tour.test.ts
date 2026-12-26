import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-24: a walk through a page, one thing after the other in the light. */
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
  const open = async (name: string, { scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const start = async (page: Page) => {
    await page.getByRole('button', { name: t('ابدأ الجولة', 'Start the tour') }).click();
    await page.getByRole('dialog', { name: t('أهلًا بك في الطلبات', 'Welcome to the orders') }).waitFor();
  };
  const next = (page: Page) => page.locator('.lz-tour-foot > :last-child');
  const box = async (page: Page, selector: string) => (await page.locator(selector).boundingBox())!;

  test('it goes through all steps with Enter, reads each one and gives the focus back', async ({ expect: within }) => {
    const page = await open('ProductTour');
    await start(page);
    await next(page).and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Enter');
    await page.getByRole('dialog', { name: t('ابحث عن أي طلب', 'Find any order') }).waitFor();
    await page.getByText(t('ابحث عن أي طلب. برقمه أو باسم العميل', 'Find any order. By its number')).first().waitFor({ state: 'attached' });
    within(await page.locator('.lz-tour-foot > .lz-num').textContent()).toBe(t('2 من 3', '2 of 3'));
    await page.keyboard.press('Enter');
    within(await next(page).textContent()).toBe(t('تم', 'Done'));
    await page.keyboard.press('Enter');
    await page.locator('.lz-tour').waitFor({ state: 'detached' });
    await page.getByRole('button', { name: t('ابدأ الجولة', 'Start the tour') }).and(page.locator(':focus')).waitFor();
    await page.close();
  });

  test('the light stands around its target, and the words beside it without covering it', async ({ expect: within }) => {
    const page = await open('ProductTour');
    await start(page);
    for (const target of ['#tour-search', '#tour-start']) {
      await next(page).click();
      await page.locator('.lz-tour-light').waitFor();
      const [light, at, words] = [await box(page, '.lz-tour-light'), await box(page, target), await box(page, '.lz-tour-words')];
      within(Math.abs(light.x - at.x + 6)).toBeLessThanOrEqual(1);
      within(Math.abs(light.width - at.width - 12)).toBeLessThanOrEqual(1);
      within(words.y >= light.y + light.height || words.y + words.height <= light.y).toBe(true);
    }
    await page.close();
  });

  test('the arrow keys go to and fro, and Escape leaves', async ({ expect: within }) => {
    const page = await open('ProductTour');
    await start(page);
    const [forward, back] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    await page.keyboard.press(forward);
    await page.locator('.lz-tour-light').waitFor();
    await page.keyboard.press(back);
    await page.locator('.lz-tour-light').waitFor({ state: 'detached' });
    await next(page).and(page.locator(':focus')).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.lz-tour').waitFor({ state: 'detached' });
    within(await page.evaluate(() => getComputedStyle(document.documentElement).overflowY)).not.toBe('hidden');
    await page.close();
  });

  test('on a phone the words take the width and leave the target free', async ({ expect: within }) => {
    const page = await open('ProductTour', { viewport: { width: 320, height: 568 } });
    await start(page);
    await next(page).click();
    await page.locator('.lz-tour-light').waitFor();
    const [light, words] = [await box(page, '.lz-tour-light'), await box(page, '.lz-tour-words')];
    within(words.width).toBeGreaterThan(280);
    within(words.x + words.width).toBeLessThanOrEqual(320);
    within(words.y >= light.y + light.height || words.y + words.height <= light.y).toBe(true);
    await page.close();
  });

  test('it stays with its target when the window changes', async ({ expect: within }) => {
    const page = await open('ProductTour');
    await start(page);
    await next(page).click();
    await page.locator('.lz-tour-light').waitFor();
    await page.setViewportSize({ width: 700, height: 600 });
    await page.waitForFunction(() => {
      const [light, target] = ['.lz-tour-light', '#tour-search'].map(one => document.querySelector(one)!.getBoundingClientRect());
      return Math.abs(light!.x - target!.x + 6) <= 1 && Math.abs(light!.right - target!.right - 6) <= 1;
    });
    within(await page.locator('.lz-tour-words').isVisible()).toBe(true);
    await page.close();
  });
});
