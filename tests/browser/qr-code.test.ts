import fs from 'node:fs';
import path from 'node:path';
import jsQR from 'jsqr';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { themes } from '../../src/Lozema.Core/themes/themes';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-01: what a camera sees, on the screen, in the files and on paper. */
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
  const open = async (name: string, { scene = '', theme = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string; theme?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}${theme && `&theme=${theme}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  /* A picture as a camera sees it. */
  const readCode = async (page: Page, png: Buffer) => {
    const { data, width, height } = await page.evaluate(async address => {
      const image = await createImageBitmap(await (await fetch(address)).blob());
      const canvas = Object.assign(document.createElement('canvas'), { width: image.width, height: image.height });
      const context = canvas.getContext('2d')!;
      context.drawImage(image, 0, 0);
      /* As one text: a list of three million numbers took a quarter of a minute, and stopped every other page of these tests. */
      const reader = new FileReader();
      reader.readAsDataURL(new Blob([context.getImageData(0, 0, image.width, image.height).data]));
      await new Promise(done => { reader.addEventListener('load', done, { once: true }); });
      return { data: (reader.result as string).split(',')[1]!, width: image.width, height: image.height };
    }, `data:image/png;base64,${png.toString('base64')}`);
    return jsQR(new Uint8ClampedArray(Buffer.from(data, 'base64')), width, height)?.data;
  };
  const saved = async (page: Page, name: string) => {
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
    return { name: file.suggestedFilename(), bytes: fs.readFileSync((await file.path())!) };
  };
  const link = 'https://example.com/orders/10760';

  test.each(themes.map(({ id }) => id))('a camera reads the code in the theme %s', async theme => {
    const page = await open('QrCode', { theme });
    expect(await readCode(page, await page.locator('.lz-qr > svg').screenshot())).toBe(link);
    await page.close();
  });

  test('it is an image with a description, and the code itself is not read', async ({ expect: within }) => {
    const page = await open('QrCode');
    within(await page.getByRole('img', { name: t('يفتح الطلب 10760', 'Opens order 10760') }).count()).toBe(1);
    await page.close();
  });

  test('the files hold the same code, with sharp edges and a name', async ({ expect: within }) => {
    const page = await open('QrCode');
    const png = await saved(page, 'PNG');
    within(png.name).toBe('order-10760.png');
    within(await readCode(page, png.bytes)).toBe(link);
    const svg = await saved(page, 'SVG');
    within(svg.name).toBe('order-10760.svg');
    const text = svg.bytes.toString();
    within(text).toContain(`<title>${t('يفتح الطلب 10760', 'Opens order 10760')}</title>`);
    within(text).toContain('fill="rgb(255, 255, 255)"');
    await page.setContent(`<body>${text.replace('<svg ', '<svg width="300" ')}</body>`);
    within(await readCode(page, await page.locator('svg').screenshot())).toBe(link);
    await page.close();
  });

  test('it is printed alone', async ({ expect: within }) => {
    const page = await open('QrCode');
    /* The window of the printer is not opened: what would be printed is kept. */
    await page.evaluate(() => {
      const add = document.body.append.bind(document.body);
      document.body.append = (...nodes) => {
        for (const node of nodes) if (node instanceof HTMLIFrameElement) document.documentElement.dataset['printed'] = node.srcdoc;
        add(...nodes.map(node => (node instanceof HTMLIFrameElement ? '' : node)));
      };
    });
    await page.getByRole('button', { name: t('طباعة الرمز', 'Print the code') }).click();
    const sheet = await page.evaluate(() => document.documentElement.dataset['printed']!);
    within(sheet).not.toContain('<script');
    await page.setContent(sheet);
    within(await page.locator('p').textContent()).toBe(t('يفتح الطلب 10760', 'Opens order 10760'));
    within(await readCode(page, await page.screenshot())).toBe(link);
    await page.close();
  });

  test('without a text, or with one that is too long, it says so', async ({ expect: within }) => {
    const empty = await open('QrCode', { scene: 'empty' });
    await empty.getByText(t('لا يوجد نص للرمز بعد', 'There is no text for the code yet')).waitFor();
    const long = await open('QrCode', { scene: 'too-long' });
    await long.getByText(t('النص أطول من أن يحمله رمز QR', 'The text is too long for a QR code')).waitFor();
    within(await long.locator('.lz-qr').count()).toBe(0);
    await Promise.all([empty.close(), long.close()]);
  });
});
