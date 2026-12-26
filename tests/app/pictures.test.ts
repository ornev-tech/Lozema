import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });


/* IM-04.4. Stored pictures of a product open large, one after the other. */
test.each(LANGUAGES)('the pictures of a product open large on its page: %s', async lang => {
  const page = await open(browser, `app-${lang}`, '/');
  const [{ category }] = sql<[{ category: number }]>('SELECT json_agg(json_build_object(\'category\', "CategoryId")) FROM "Categories"');
  const { EntityId } = await call<{ EntityId: number }>(page, 'Sales/Product/Create', { Entity: { Code: `${lang === 'ar' ? 'VA' : 'VE'}-900100`, ArabicName: 'كرسي بصور', CategoryId: category, Price: 10 } });
  await page.goto(`/products/${EntityId}#pictures`);
  const draw = (color: string) => page.evaluate(async fill => {
    const canvas = Object.assign(document.createElement('canvas'), { width: 1200, height: 900 });
    const pen = canvas.getContext('2d')!;
    pen.fillStyle = fill;
    pen.fillRect(0, 0, 1200, 900);
    return canvas.toDataURL('image/png').split(',')[1]!;
  }, color);
  await page.locator('.lz-images input[type=file]').setInputFiles([
    { name: 'front.png', mimeType: 'image/png', buffer: Buffer.from(await draw('#884422'), 'base64') },
    { name: 'back.png', mimeType: 'image/png', buffer: Buffer.from(await draw('#226688'), 'base64') },
  ]);
  const small = page.locator('.lz-images-grid [data-image] [data-part=view]');
  await expect.poll(() => small.count()).toBe(2);
  await page.reload();
  await small.first().click();
  const viewer = page.locator('.lz-viewer');
  const picture = viewer.locator('img');
  const shown = () => picture.evaluate((img: HTMLImageElement) => (img.complete ? img.naturalWidth : 0));
  await expect.poll(shown).toBeGreaterThan(600);
  const first = await picture.getAttribute('src');
  /* The arrow that points on in the direction of reading. */
  await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
  await expect.poll(() => picture.getAttribute('src')).not.toBe(first);
  await expect.poll(shown).toBeGreaterThan(600);
  const before = (await picture.boundingBox())!.width;
  await page.keyboard.press('+');
  await expect.poll(async () => (await picture.boundingBox())!.width).toBeGreaterThan(before * 1.2);
  await page.keyboard.press('Escape');
  await viewer.waitFor({ state: 'detached' });
  await page.context().close();
});
