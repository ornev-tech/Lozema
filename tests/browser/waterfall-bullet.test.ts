import path from 'node:path';
import type { Browser, Locator } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-16: steps from one value to another, and values against their targets. */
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
  const open = async (part: 'WaterfallChart' | 'BulletChart', scene = '', width = 900) => {
    const page = await browser.newPage({ viewport: { width, height: 700 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/${part}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-bars > li').first().waitFor();
    return page;
  };
  /* Where a bar starts and ends, counted from the side where reading starts, as a share of the row. */
  const bar = (row: Locator, name = 'rect') => row.locator('svg').evaluate((svg, { selector, isRtl }) => {
    const [box, one] = [svg.getBoundingClientRect(), svg.querySelector(selector)!.getBoundingClientRect()];
    const [start, end] = isRtl ? [box.right - one.right, box.right - one.left] : [one.left - box.left, one.right - box.left];
    return [start, end].map(place => Math.round((place / box.width) * 1000) / 1000 + 0) as [number, number];
  }, { selector: name, isRtl: lang === 'ar' });
  const spoken = async (row: Locator) => ((await row.locator('> :last-child').textContent()) ?? '').replaceAll('\u200e', '').replace(/^[▲▼]/, '').trim();

  test('each step starts where the one before ended, and a total is the exact sum', async ({ expect: within }) => {
    const page = await open('WaterfallChart');
    const rows = page.locator('.lz-waterfall > li');
    within(await bar(rows.nth(0))).toEqual([0, 1]);
    const [returns, net, goods] = [await bar(rows.nth(1)), await bar(rows.nth(2)), await bar(rows.nth(3))];
    within(returns[1]).toBe(1);
    within(net[0]).toBe(0);
    within(net[1]).toBeCloseTo(returns[0], 2);
    within(goods[1]).toBeCloseTo(net[1], 2);
    within(await spoken(rows.nth(2))).toBe(t('448.2 ألف ر.س', 'SAR 448.2K'));
    within(await spoken(rows.last())).toBe(t('184.7 ألف ر.س', 'SAR 184.7K'));
    await page.close();
  });

  test('a rise, a fall and a total differ by word, arrow, stripes and bold', async ({ expect: within }) => {
    const page = await open('WaterfallChart');
    const rows = page.locator('.lz-waterfall > li');
    within(await spoken(rows.nth(1))).toBe(t('نقص 32.3 ألف ر.س', 'Fall SAR 32.3K'));
    within(await spoken(rows.nth(5))).toBe(t('زيادة 36.4 ألف ر.س', 'Rise SAR 36.4K'));
    within(await rows.nth(1).locator('rect').count()).toBe(2);
    within(await rows.nth(5).locator('rect').count()).toBe(1);
    const weights = await rows.evaluateAll(all => all.map(one => getComputedStyle(one).fontWeight));
    within(weights[2]).not.toBe(weights[1]);
    within(await page.locator('.lz-chart-keys > li').allTextContents()).toEqual([t('زيادة', 'Rise'), t('نقص', 'Fall'), t('مجموع', 'Total')]);
    await page.locator('.lz-chart-data > summary').click();
    within(await page.locator('.lz-chart-data tbody tr').nth(1).locator('td').allTextContents()).toEqual([t('نقص 32.3 ألف ر.س', 'Fall SAR 32.3K'), t('448.2 ألف ر.س', 'SAR 448.2K')]);
    await page.close();
  });

  test('a balance below zero lies on the other side of the zero line', async ({ expect: within }) => {
    const page = await open('WaterfallChart', 'below-zero');
    const rows = page.locator('.lz-waterfall > li');
    const [start, low, end] = [await bar(rows.nth(0)), await bar(rows.nth(3)), await bar(rows.nth(5))];
    within(low[0]).toBe(0);
    within(low[1]).toBeCloseTo(start[0], 2);
    within(end[0]).toBeCloseTo(start[0], 2);
    within(await spoken(rows.nth(3))).toMatch(/-55/);
    await page.close();
  });

  test('in a chart of costs a fall has the color of what is good', async ({ expect: within }) => {
    const page = await open('WaterfallChart', 'better=down');
    const rows = page.locator('.lz-waterfall > li');
    within(await rows.nth(1).locator('.lz-waterfall-bad').count()).toBeGreaterThan(0);
    within(await rows.nth(2).locator('.lz-waterfall-good').count()).toBeGreaterThan(0);
    await page.close();
  });

  test('a row says its value, target, the value before, its range and the difference in words', async ({ expect: within }) => {
    const page = await open('BulletChart');
    const rows = page.locator('.lz-bullets > li');
    within(await spoken(rows.nth(1))).toBe(t('158 ألف ر.س, الهدف 240 ألف ر.س, العام الماضي 210 ألف ر.س, النطاق: ضعيف, أقل من الهدف بمقدار 82 ألف ر.س (34.2%)', 'SAR 158K, Target SAR 240K, Last year SAR 210K, Range: Weak, SAR 82K (34.2%) below the target'));
    within(await spoken(rows.nth(0))).toContain(t('أعلى من الهدف بمقدار 22', 'SAR 22K (7.6%) above the target'));
    const [value, target] = [await bar(rows.nth(1), '.lz-bullet-value'), await bar(rows.nth(1), '.lz-bullet-target')];
    within(value[0]).toBe(0);
    within(value[1] / target[0]).toBeCloseTo(158 / 240, 1);
    await page.locator('.lz-chart-data > summary').click();
    within(await page.locator('.lz-chart-data th[scope=col]').allTextContents()).toEqual([t('البند', 'Step'), t('القيمة', 'Value'), t('الهدف', 'Target'), t('الفرق عن الهدف', 'Difference from the target'), t('العام الماضي', 'Last year'), t('النطاق', 'Range')]);
    await page.close();
  });

  test('a row may have its own unit and scale, and a lower value may be the better one', async ({ expect: within }) => {
    const page = await open('BulletChart', 'scale=row');
    const rows = page.locator('.lz-bullets > li');
    within(await bar(rows.nth(0), '.lz-bullet-value')).toEqual([0, 1]);
    within(await bar(rows.nth(1), '.lz-bullet-value')).toEqual([0, 1]);
    within(await rows.nth(1).locator('.lz-kpi-worse').textContent()).toContain(t('أعلى من الهدف بمقدار 0.9 يوم', '0.9 days (36%) above the target'));
    within(await rows.nth(2).locator('.lz-kpi-better').count()).toBe(1);
    within(await spoken(rows.nth(3))).toContain(t('عند الهدف', 'On the target'));
    await page.close();
  });

  test('a loss goes the other way, and a row without a target has no difference', async ({ expect: within }) => {
    const page = await open('BulletChart', 'below-zero');
    const rows = page.locator('.lz-bullets > li');
    const [home, tech] = [await bar(rows.nth(0), '.lz-bullet-value'), await bar(rows.nth(1), '.lz-bullet-value')];
    within(tech[1]).toBeCloseTo(home[0], 2);
    within(tech[0]).toBe(0);
    within(await rows.nth(2).locator('.lz-bullet-target').count()).toBe(0);
    within(await spoken(rows.nth(2))).toBe(t('9 ألف ر.س, الشهر الماضي 12 ألف ر.س', 'SAR 9K, Last month SAR 12K'));
    await page.close();
  });

  test('steps and rows open with the keyboard', async ({ expect: within }) => {
    for (const [part, id] of [['WaterfallChart', 'out'], ['BulletChart', 'omar']] as const) {
      const page = await open(part, 'opens');
      await page.locator('.lz-bars button').nth(part === 'WaterfallChart' ? 2 : 1).focus();
      await page.keyboard.press('Enter');
      const opened = page.getByText(t('فُتح', 'Opened'));
      await opened.waitFor();
      within(await opened.textContent()).toContain(id);
      await page.close();
    }
  });

  test('both stay inside a phone, and the bars keep room', async ({ expect: within }) => {
    for (const part of ['WaterfallChart', 'BulletChart'] as const) {
      const page = await open(part, '', 320);
      within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      within(await page.locator('.lz-bars svg').first().evaluate(one => one.clientWidth || one.getBoundingClientRect().width)).toBeGreaterThan(part === 'BulletChart' ? 200 : 60);
      await page.close();
    }
  });
});
