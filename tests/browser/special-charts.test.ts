import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { allThemes } from '../lib/stage';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-19 to 22: flows, areas and circles as pictures, and the choice of a part of a long time. */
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
  const open = async (name: string, { scene = '', props = {}, ...options }: Parameters<Browser['newPage']>[0] & { scene?: string; props?: Record<string, unknown> } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    const given = Object.entries(props).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}${given}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const forward = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
  const spoken = (page: Page) => page.locator('.lz-chart-plot > input').getAttribute('aria-valuetext');
  const isTooWide = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - innerWidth);

  test('the flows start where reading starts, and the arrow keys read every place with what comes and goes', async ({ expect: within }) => {
    const page = await open('SankeyChart');
    const middle = (await page.locator('.lz-flow svg').boundingBox())!;
    const first = (await page.locator('.lz-flow rect').first().boundingBox())!;
    within(first.x > middle.x + middle.width / 2).toBe(lang === 'ar');
    const slider = page.locator('.lz-chart-plot > input');
    await slider.focus();
    within(await spoken(page)).toContain(t('الإعلانات: 3,400. يذهب إلى صفحة منتج 3,400', 'Adverts: 3,400. Goes to Product page 3,400'));
    for (let at = 0; at < 3; at += 1) await page.keyboard.press(forward);
    const text = await spoken(page);
    within(text).toContain(t('صفحة منتج: 8,200', 'Product page: 8,200'));
    within(text).toContain(t('البحث 4,800، الإعلانات 3,400', 'Search 4,800, Adverts 3,400'));
    within(text).toContain(t('غادر 4,300، السلة 3,900', 'Left 4,300, Cart 3,900'));
    /* Two bands arrive at it and two leave it. The other six step back. */
    within(await page.locator('.lz-flow-dim').count()).toBe(6);
    await page.keyboard.press('Escape');
    within(await page.locator('.lz-flow-dim').count()).toBe(0);
    await page.close();
  });

  test('a band says its amount to the mouse, and the table has every flow', async ({ expect: within }) => {
    const page = await open('SankeyChart');
    const at = await page.locator('.lz-flow-band').first().evaluate(band => {
      const line = band as SVGPathElement;
      const { x, y } = line.getPointAtLength(line.getTotalLength() / 2).matrixTransform(line.getScreenCTM()!);
      return { x, y };
    });
    await page.mouse.move(at.x, at.y);
    await page.locator('.lz-chart-tip').waitFor();
    within(await page.locator('.lz-chart-tip strong').textContent()).toMatch(/^[\d,]+$/);
    await page.locator('.lz-chart-data > summary').click();
    within(await page.locator('.lz-chart-data tbody tr').count()).toBe(10);
    within(await page.locator('.lz-chart-data tbody tr').first().locator('th, td').allTextContents()).toEqual([t('البحث', 'Search'), t('صفحة منتج', 'Product page'), '4,800']);
    await page.close();
  });

  test('a group of the tree map opens and closes with the keyboard and keeps the focus', async ({ expect: within }) => {
    const page = await open('TreeMap');
    within(await page.locator('.lz-treemap-leaf').count()).toBe(10);
    await page.getByRole('button', { name: t('الأجهزة', 'Devices') }).focus();
    await page.keyboard.press('Enter');
    const back = page.locator('.lz-treemap-head button');
    await back.and(page.locator(':focus')).waitFor();
    within(await page.locator('.lz-treemap-leaf').count()).toBe(3);
    within(await page.locator('.lz-treemap-head .lz-num').textContent()).toBe('167,000');
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: t('الأجهزة', 'Devices') }).and(page.locator(':focus')).waitFor();
    await page.close();
  });

  test('the areas of the tree map are as large as their numbers and never overlap', async ({ expect: within }) => {
    const page = await open('TreeMap', { scene: 'one-tone' });
    const boxes = await page.locator('.lz-treemap-leaf').evaluateAll(all => all.map(one => { const { x, y, width, height } = one.getBoundingClientRect(); return { x, y, width, height }; }));
    const sizes = boxes.map(({ width, height }) => width * height);
    within(sizes).toEqual(sizes.toSorted((a, b) => b - a));
    const overlap = boxes.some((a, at) => boxes.slice(at + 1).some(b => Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x) > 1 && Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y) > 1));
    within(overlap).toBe(false);
    await page.close();
  });

  test('the words on every tone of the tree map can be read in every theme', async ({ expect: within }) => {
    const page = await open('TreeMap');
    const found: string[] = [];
    for (const theme of allThemes) {
      const low = await page.evaluate(one => {
        document.documentElement.dataset.lzTheme = one;
        const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
        const light = (color: string) => {
          canvas.fillStyle = color;
          canvas.fillRect(0, 0, 1, 1);
          const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].slice(0, 3).map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number];
          return 0.2126 * r + 0.7152 * g + 0.0722 * b;
        };
        return Math.min(...[...document.querySelectorAll('.lz-treemap-leaf')].map(leaf => {
          const back = light(getComputedStyle(leaf).backgroundColor);
          return Math.min(...[leaf, ...leaf.querySelectorAll('bdi')].map(part => { const text = light(getComputedStyle(part).color); return (Math.max(text, back) + 0.05) / (Math.min(text, back) + 0.05); }));
        }));
      }, theme);
      if (low < 4.5) found.push(`${theme}: ${low.toFixed(2)}`);
    }
    within(found).toEqual([]);
    await page.close();
  });

  test('the polar chart reads around the circle, and a series can be put away', async ({ expect: within }) => {
    const page = await open('PolarChart');
    await page.locator('.lz-chart-plot > input').focus();
    within(await spoken(page)).toBe(t('الجودة: الأفق 9، النخيل 6', 'Quality: Horizon 9, Palm 6'));
    await page.keyboard.press('End');
    within(await spoken(page)).toBe(t('التغليف: الأفق 7، النخيل 6', 'Packing: Horizon 7, Palm 6'));
    await page.getByRole('button', { name: t('النخيل', 'Palm') }).click();
    within(await page.locator('.lz-chart-area').count()).toBe(1);
    await page.close();
  });

  test('a missing value leaves the shape of the polar chart open, and pieces are drawn for a day', async ({ expect: within }) => {
    const gap = await open('PolarChart', { scene: 'gap' });
    within(await gap.locator('.lz-chart-plot path.lz-chart-line').first().getAttribute('d')).not.toMatch(/Z$/);
    await gap.close();
    const hours = await open('PolarChart', { scene: 'type=bars' });
    within(await hours.locator('.lz-polar-piece').count()).toBeGreaterThan(5);
    await hours.close();
  });

  test('both ends of the range move with the keyboard and never cross', async ({ expect: within }) => {
    const page = await open('RangeSelector');
    const first = page.getByRole('slider', { name: t('فترة المبيعات: بداية الفترة', 'Period of the sales: Start of the period') });
    const end = page.getByRole('slider', { name: t('فترة المبيعات: نهاية الفترة', 'Period of the sales: End of the period') });
    await first.focus();
    await page.keyboard.press(forward);
    within(await first.inputValue()).toBe('9');
    within(await first.getAttribute('aria-valuetext')).toContain('2025');
    await page.keyboard.press('End');
    within(await first.inputValue()).toBe('19');
    await end.focus();
    await page.keyboard.press('Home');
    within([await first.inputValue(), await end.inputValue()]).toEqual(['19', '19']);
    await page.locator('.lz-range-foot button').click();
    within([await first.inputValue(), await end.inputValue()]).toEqual(['0', '23']);
    await page.close();
  });

  test('the chosen part is pulled as a whole and stops at the end', async ({ expect: within }) => {
    const page = await open('RangeSelector');
    const inputs = page.locator('.lz-range-box > input');
    const { x, y, width, height } = (await page.locator('.lz-range-window').boundingBox())!;
    const towards = lang === 'ar' ? -1 : 1;
    await page.mouse.move(x + width / 2, y + height / 2);
    await page.mouse.down();
    await page.mouse.move(x + width / 2 + towards * 80, y + height / 2, { steps: 4 });
    const [from, to] = [Number(await inputs.first().inputValue()), Number(await inputs.last().inputValue())];
    within(to - from).toBe(11);
    within(from).toBeGreaterThan(8);
    /* To the edge of the page, much further than the last month. Past the edge a played pointer says another place in Firefox. */
    await page.mouse.move(lang === 'ar' ? 2 : 898, y + height / 2, { steps: 4 });
    await page.mouse.up();
    within([await inputs.first().inputValue(), await inputs.last().inputValue()]).toEqual(['12', '23']);
    await page.close();
  });

  test('all four stay inside a phone', async ({ expect: within }) => {
    const wide: string[] = [];
    for (const name of ['SankeyChart', 'TreeMap', 'PolarChart', 'RangeSelector']) {
      const page = await open(name, { viewport: { width: 320, height: 800 } });
      if ((await isTooWide(page)) > 0) wide.push(name);
      await page.close();
    }
    within(wide).toEqual([]);
  });
});
