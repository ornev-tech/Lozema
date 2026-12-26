import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-15, 16 and 17: code, long text and several people. */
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

  test('long text shows its first lines and opens in place, by keyboard too', async ({ expect: within }) => {
    const page = await open('ShortText');
    const text = page.locator('.lz-short-text > p');
    const height = () => text.evaluate(e => Math.round(e.getBoundingClientRect().height / Number.parseFloat(getComputedStyle(e).lineHeight)));
    const more = page.getByRole('button', { name: t('عرض المزيد', 'Show more') });
    await more.waitFor();
    within(await height()).toBe(2);
    /* What is cut for the eye is still read. */
    within(await text.textContent()).toContain(t('الدفع عند الاستلام بالبطاقة.', 'by card on delivery.'));
    await more.focus();
    await page.keyboard.press('Enter');
    const less = page.getByRole('button', { name: t('عرض أقل', 'Show less') });
    await less.waitFor();
    within(await less.getAttribute('aria-expanded')).toBe('true');
    within(await height()).toBeGreaterThan(2);
    await page.keyboard.press('Enter');
    await more.waitFor();
    within(await height()).toBe(2);
    await page.close();
  });

  test('the button goes when everything fits, and comes back when it does not', async ({ expect: within }) => {
    const page = await open('ShortText', { props: { lines: 6 } });
    await page.waitForTimeout(200);
    within(await page.getByRole('button').count()).toBe(0);
    await page.setViewportSize({ width: 320, height: 900 });
    await page.getByRole('button', { name: t('عرض المزيد', 'Show more') }).waitFor();
    await page.setViewportSize({ width: 900, height: 900 });
    await page.getByRole('button').waitFor({ state: 'detached' });
    await page.close();
  });

  test('code runs from the left, and is copied without its numbers', async ({ expect: within }) => {
    const page = await open('CodeBlock');
    await page.evaluate(() => Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: async (text: string) => { document.documentElement.dataset['copied'] = text; } } }));
    await page.getByRole('button', { name: t('نسخ الشيفرة', 'Copy the code') }).click();
    await page.locator('.lz-btn-copied').waitFor();
    const copied = await page.evaluate(() => document.documentElement.dataset['copied']!);
    within(JSON.parse(copied).number).toBe(10760);
    const region = page.getByRole('region', { name: t('رد الخادم على الطلب', 'Answer of the server to the order') });
    within(await region.evaluate(e => getComputedStyle(e).direction)).toBe('ltr');
    /* What a person selects by hand is the same text. */
    within(await region.evaluate(e => { getSelection()!.selectAllChildren(e); return getSelection()!.toString().replace(/\n+/g, '\n').trim(); })).toBe(copied);
    within(await region.locator('mark').textContent()).toContain('"status"');
    await page.close();
  });

  test('a long line scrolls inside its box, or breaks', async ({ expect: within }) => {
    const long = { code: `const address = '${'https://example.com/'.repeat(20)}';` };
    const page = await open('CodeBlock', { props: long, viewport: { width: 320, height: 600 } });
    const widths = () => page.locator('.lz-code > section').evaluate(e => ({ inside: e.scrollWidth > e.clientWidth, page: document.documentElement.scrollWidth <= innerWidth }));
    within(await widths()).toEqual({ inside: true, page: true });
    const wrapped = await open('CodeBlock', { props: { ...long, wrap: true }, viewport: { width: 320, height: 600 } });
    within(await wrapped.locator('.lz-code > section').evaluate(e => e.scrollWidth > e.clientWidth)).toBe(false);
    await Promise.all([page.close(), wrapped.close()]);
  });

  test('several people are one button that names them, and opens the whole list', async ({ expect: within }) => {
    const page = await open('AvatarGroup');
    const button = page.getByRole('button', { name: t('المسؤولون عن الطلب: سارة الحربي', 'Responsible for the order: Sara Alharbi') });
    within(await button.getAttribute('aria-label')).toContain(t('شخصان آخران', '2 others'));
    within(await page.locator('.lz-avatars > .lz-avatar').count()).toBe(4);
    await button.focus();
    await page.keyboard.press('Enter');
    const list = page.getByRole('dialog', { name: t('المسؤولون عن الطلب', 'Responsible for the order') });
    within(await list.getByRole('listitem').count()).toBe(5);
    await list.getByText(t('هند ناصر', 'Hind Nasser')).waitFor();
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'detached' });
    within(await button.evaluate(e => e === document.activeElement)).toBe(true);
    await page.close();
  });

  test('when all fit, no number stands for them', async ({ expect: within }) => {
    const page = await open('AvatarGroup', { props: { max: 5 } });
    within(await page.locator('.lz-avatars > .lz-avatar').count()).toBe(5);
    within(await page.locator('.lz-avatars').textContent()).not.toContain('+');
    await page.close();
  });
});
