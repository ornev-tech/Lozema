import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-15: columns and lines in one chart, with two axes and a goal for each category. */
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
    await page.goto(`${server.url}/${lang}/stage/ComboChart.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-chart-plot svg[role=img]').waitFor();
    /* The picture takes the width of its box a moment after the page did. */
    await page.waitForFunction(() => { const plot = document.querySelector('.lz-chart-plot')!; return Number(plot.firstElementChild!.getAttribute('width')) === plot.clientWidth; });
    return page;
  };
  /* A percentage in Arabic carries marks of direction that nobody sees. */
  const plain = (text: string | null) => (text ?? '').replaceAll('\u200e', '');
  const spoken = async (page: Page) => plain(await page.locator('.lz-chart-plot > input').getAttribute('aria-valuetext'));
  /* Where the numbers of an axis stand, from its side. */
  const axis = (page: Page, side: 0 | 1) => page.locator('.lz-chart-plot svg[role=img] > g').nth(side).locator('text').evaluateAll(all => all.map(one => ({ text: one.textContent, middle: Math.round(one.getBoundingClientRect().left + one.getBoundingClientRect().width / 2), y: Math.round(Number(one.getAttribute('y'))) })));
  const goalMark = (page: Page) => page.locator('.lz-combo-goal').last();

  test('each axis stands at its side with its name, and each series names its axis in words', async ({ expect: within }) => {
    const page = await open();
    const [first, second] = [await axis(page, 0), await axis(page, 1)];
    within(first[0]!.middle > second[0]!.middle).toBe(lang === 'ar');
    within(first.map(one => one.y)).toEqual(second.map(one => one.y));
    within(second.map(one => plain(one.text))).toEqual(['0%', '10%', '20%', '30%', '40%']);
    const names = page.locator('.lz-combo-axes > bdi');
    const [near, far] = [(await names.first().boundingBox())!, (await names.last().boundingBox())!];
    within(near.x > far.x).toBe(lang === 'ar');
    within(await page.locator('.lz-legend button').allTextContents()).toEqual([t('المبيعات (المحور الأيمن)', 'Sales (left axis)'), t('الهامش (المحور الأيسر)', 'Margin (right axis)')]);
    within(await page.getByRole('img').getAttribute('aria-label')).toContain(t('المحور الأيسر: هامش الربح.', 'right axis: Margin.'));
    await page.close();
  });

  test('the arrow keys read every category with its values, units and goal, and the table has them all', async ({ expect: within }) => {
    const page = await open();
    await page.locator('.lz-chart-plot > input').focus();
    within(await spoken(page)).toBe(t('يناير: المبيعات 180 ألف ر.س (هدف المبيعات 200 ألف ر.س)، الهامش 32%', 'Jan: Sales SAR 180K (Goal of Sales SAR 200K), Margin 32%'));
    await page.keyboard.press(forward);
    within(await spoken(page)).toContain(t('فبراير: المبيعات 210', 'Feb: Sales SAR 210K'));
    await page.locator('.lz-chart-data > summary').click();
    within(await page.locator('.lz-chart-data th[scope=col]').allTextContents()).toEqual([t('الشهر', 'Month'), t('المبيعات', 'Sales'), t('هدف المبيعات', 'Goal of Sales'), t('الهامش', 'Margin')]);
    within((await page.locator('.lz-chart-data tbody tr').last().locator('td').allTextContents()).map(plain)).toEqual([t('310 ألف ر.س', 'SAR 310K'), t('260 ألف ر.س', 'SAR 260K'), '22%']);
    await page.close();
  });

  test('the pointer reads the category below it', async ({ expect: within }) => {
    const page = await open();
    const plot = (await page.locator('.lz-chart-plot').boundingBox())!;
    await page.mouse.move(plot.x + (lang === 'ar' ? 80 : plot.width - 80), plot.y + 100);
    within(await page.locator('.lz-chart-tip > bdi').textContent()).toBe(t('يونيو', 'Jun'));
    await page.close();
  });

  test('a goal lies across its column, and both zeros have one height', async ({ expect: within }) => {
    const page = await open();
    /* The first goal is 200 and its column 180: the mark is a little above the column and wider. */
    const mark = /^M(-?[\d.]+) ([\d.]+)h([\d.]+)/.exec((await goalMark(page).getAttribute('d'))!)!.slice(1).map(Number) as [number, number, number];
    const column = await page.locator('.lz-chart-plot svg[role=img] > g path').first().evaluate(one => { const { x, y, width } = (one as SVGPathElement).getBBox(); return { x, y, width }; });
    within(mark[1]).toBeLessThan(column.y);
    within([mark[0] < column.x, mark[0] + mark[2] > column.x + column.width]).toEqual([true, true]);
    const below = await open('below-zero');
    const zeros = [(await axis(below, 0)).find(one => one.text === '0'), (await axis(below, 1)).find(one => one.text === '0')];
    within(zeros[0]!.y).toBe(zeros[1]!.y);
    await page.close();
    await below.close();
  });

  test('a hidden series leaves, and its axis keeps its numbers', async ({ expect: within }) => {
    const page = await open();
    const before = await axis(page, 1);
    await page.locator('.lz-legend button').last().click();
    within(await page.locator('.lz-chart-plot svg[role=img] > .lz-chart-line').count()).toBe(0);
    within(await axis(page, 1)).toEqual(before);
    await page.close();
  });

  test('one unit needs one axis, and a cut axis starts near its values', async ({ expect: within }) => {
    const single = await open('one-axis');
    within(await single.locator('.lz-combo-axes > bdi').count()).toBe(1);
    within(await single.locator('.lz-legend button').allTextContents()).toEqual([t('الإيراد', 'Income'), t('التكلفة', 'Cost')]);
    const cut = await open('cut');
    within([(await axis(cut, 0))[0]!.text, (await axis(cut, 1))[0]!.text]).toEqual(['0', '96']);
    await single.close();
    await cut.close();
  });

  test('time from left to right turns the axes too', async ({ expect: within }) => {
    const page = await open('time-ltr');
    const [first, second] = [await axis(page, 0), await axis(page, 1)];
    within(first[0]!.middle).toBeLessThan(second[0]!.middle);
    await page.locator('.lz-chart-plot > input').focus();
    within(await spoken(page)).toContain('22/12/2026');
    await page.keyboard.press('ArrowLeft');
    within(await spoken(page)).toContain('21/12/2026');
    await page.close();
  });

  test('it stays inside a phone', async ({ expect: within }) => {
    for (const scene of ['', 'stacked']) {
      const page = await open(scene, 320);
      within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await page.close();
    }
  });
});
