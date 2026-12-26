import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-17: points by two values, bubbles, and points that lie on each other. */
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
  const forward = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
  const open = async (scene = '', width = 900) => {
    const page = await browser.newPage({ viewport: { width, height: 700 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/ScatterChart.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-chart-plot svg[role=img]').waitFor();
    /* The picture takes the width of its box a moment after the page did. */
    await page.waitForFunction(() => { const plot = document.querySelector('.lz-chart-plot')!; return Number(plot.firstElementChild!.getAttribute('width')) === plot.clientWidth; });
    return page;
  };
  const field = (page: Page) => page.locator('.lz-chart-plot > input');
  const spoken = async (page: Page) => ((await field(page).getAttribute('aria-valuetext')) ?? '').replaceAll('\u200e', '');
  const points = (page: Page) => page.locator('.lz-chart-plot .lz-scatter-point').evaluateAll(all => all.map(one => { const { x, y, width, height } = one.getBoundingClientRect(); return { x: x + width / 2, y: y + height / 2, width, color: one.getAttribute('fill')! }; }));

  test('the arrow keys read every point in the order of the axis along the bottom', async ({ expect: within }) => {
    const page = await open();
    await field(page).focus();
    within(await spoken(page)).toBe(t('كابل شحن (إلكترونيات)، السعر بالريال: 35 ر.س، المبيعات بالقطعة: 540 قطعة', 'Charging cable (Electronics), Price in SAR: SAR 35, Pieces sold: 540 pieces'));
    const names: string[] = [];
    for (let at = 0; at < 11; at += 1) {
      names.push((await spoken(page)).split(' (')[0]!);
      await page.keyboard.press(forward);
    }
    within(names).toEqual([t('كابل شحن', 'Charging cable'), t('أحجية', 'Puzzle'), t('مناشف', 'Towels'), t('مكعبات', 'Building blocks'), t('مصباح مكتب', 'Desk lamp'), t('غلاية', 'Kettle'), t('سماعات', 'Headphones'), t('مكبر صوت', 'Speaker'), t('دراجة', 'Bicycle'), t('ساعة ذكية', 'Smart watch'), t('مكنسة', 'Vacuum cleaner')]);
    await page.keyboard.press('Escape');
    within(await page.locator('.lz-chart-tip').count()).toBe(0);
    await page.close();
  });

  test('the axis starts where reading starts, and the pointer reads the nearest point', async ({ expect: within }) => {
    const page = await open();
    /* Drawn in the order of the axis, when all have one size. */
    const all = await points(page);
    const [cable, vacuum] = [all[0]!, all.at(-1)!];
    within(cable.x > vacuum.x).toBe(lang === 'ar');
    within(cable.y).toBeLessThan(vacuum.y);
    await page.mouse.move(vacuum.x + 6, vacuum.y + 6);
    within(await page.locator('.lz-chart-tip > strong').textContent()).toBe(t('مكنسة', 'Vacuum cleaner'));
    await page.close();
  });

  test('each group has a shape as well as a color, and can be hidden except the last', async ({ expect: within }) => {
    const page = await open();
    const shapes = await page.locator('.lz-legend path').evaluateAll(all => all.map(one => [one.getAttribute('d')!.replace(/^M[^m]*/, ''), one.getAttribute('fill')]));
    within(new Set(shapes.map(one => one[0])).size).toBe(3);
    within(new Set(shapes.map(one => one[1])).size).toBe(3);
    const buttons = page.locator('.lz-legend button');
    await buttons.nth(0).click();
    within((await points(page)).length).toBe(7);
    await buttons.nth(1).click();
    await buttons.nth(2).click();
    within(await buttons.nth(2).getAttribute('aria-pressed')).toBe('true');
    within((await points(page)).length).toBe(3);
    await page.close();
  });

  test('the area of a bubble is its value, and a small one on a large one can be pointed at', async ({ expect: within }) => {
    const page = await open('bubbles');
    const all = (await points(page)).toSorted((a, b) => b.width - a.width);
    /* 900 and 225: a quarter of the area is half the width. The edge adds one pixel. */
    within((all[0]!.width - 1) / (all[2]!.width - 1)).toBeCloseTo(2, 1);
    const small = all.at(-1)!;
    await page.mouse.move(small.x, small.y);
    within(await page.locator('.lz-chart-tip').textContent()).toContain(t('السنابل', 'Harvest'));
    within(await page.locator('.lz-chart-tip').textContent()).toContain(t('المبيعات بالألف ر.س', 'Sales in thousand SAR'));
    await page.close();
  });

  test('points in one place are named together, and each can be read', async ({ expect: within }) => {
    const page = await open('together');
    await field(page).focus();
    const read: string[] = [];
    for (let at = 0; at < 5; at += 1) {
      read.push(await spoken(page));
      await page.keyboard.press(forward);
    }
    within(read.map(text => text.split(/[,،]/)[0])).toEqual([t('الجنوب', 'South'), t('الشرق', 'East'), t('الغرب', 'West'), t('الشمال', 'North'), t('الوسط', 'Center')]);
    within(read[1]).toContain(t('في المكان نفسه: الغرب، الشمال', 'In the same place: West, North'));
    within(read[0]).not.toContain(t('في المكان نفسه', 'In the same place'));
    await page.close();
  });

  test('Enter and a press open a point', async ({ expect: within }) => {
    const page = await open('opens');
    await field(page).focus();
    await page.keyboard.press('Enter');
    const opened = page.getByText(t('فُتح الفرع', 'Opened'));
    await opened.waitFor();
    within(await opened.textContent()).toContain('abha');
    const riyadh = (await points(page)).at(-1)!;
    await page.mouse.click(riyadh.x, riyadh.y);
    await opened.filter({ hasText: 'riyadh' }).waitFor({ timeout: 5000 });
    await page.close();
  });

  test('it stays inside a phone, and the table has every point', async ({ expect: within }) => {
    const page = await open('', 320);
    within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.locator('.lz-chart-data > summary').click();
    within(await page.locator('.lz-chart-data tbody tr').count()).toBe(11);
    await page.close();
  });
});

test('reading one of a thousand points draws in less than 200 ms', async ({ expect: within }) => {
  const page = await browser.newPage({ viewport: { width: 900, height: 700 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/en/stage/ScatterChart.html#language=en&scene=many`);
  await page.locator('.lz-scatter-point').first().waitFor();
  within(await page.locator('.lz-chart-plot .lz-scatter-point').count()).toBe(1000);
  /* From a press to the picture on the screen. Hiding a group and bringing it back draws its points anew. */
  const timeOf = (selector: string) => page.evaluate(async one => {
    const start = performance.now();
    document.querySelector<HTMLElement>(one)!.click();
    await new Promise(done => { requestAnimationFrame(() => { setTimeout(done); }); });
    return performance.now() - start;
  }, selector);
  await timeOf('.lz-legend button');
  within(await page.locator('.lz-chart-plot .lz-scatter-point').count()).toBeLessThan(1000);
  const took = await timeOf('.lz-legend button');
  within(await page.locator('.lz-chart-plot .lz-scatter-point').count()).toBe(1000);
  within(took).toBeLessThan(200);
  await page.close();
});
