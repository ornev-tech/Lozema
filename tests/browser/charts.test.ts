import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.2. Every value can be read without the picture, without color and without a mouse. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const words = {
  ar: { goal: 'هدف الشهر', sales: 'المبيعات عبر الفترة', items: 'القطع المبيعة حسب الشهر', profit: 'صافي الربح', cost: 'تكلفة الشحن', way: 'الزمن من اليمين إلى اليسار: 09/12/2026 - 22/12/2026', other: 'الزمن من اليسار إلى اليمين', missing: 'لا قيمة', now: 'الفترة الحالية', before: 'الفترة السابقة', opened: 'فُتح اليوم 13', last: 'لا يمكن إخفاء آخر سلسلة', table: 'عرض البيانات في جدول', cheaper: 'انخفاض 8%, أفضل', dearer: 'زيادة 3.4%, أسوأ', near: 'قريب من الحد', past: 'تجاوز الحد', users: 'المستخدمون', stock: 'مخزون الكراسي', shelf: 'رف' },
  en: { goal: 'Goal of the month', sales: 'Sales over the period', items: 'Items sold by month', profit: 'Net profit', cost: 'Shipping cost', way: 'Time runs from left to right: 09/12/2026 - 22/12/2026', other: 'Time runs from left to right', missing: 'No value', now: 'This period', before: 'Previous period', opened: 'Day 13 was opened', last: 'The last series cannot be hidden', table: 'Show data as a table', cheaper: 'down 8%, better', dearer: 'up 3.4%, worse', near: 'Near the limit', past: 'Past the limit', users: 'Users', stock: 'Stock of chairs', shelf: 'Shelf' },
} as const;

/* The picture takes the width of its box a moment after the page did. */
const drawn = (page: Page) => page.waitForFunction(() => [...document.querySelectorAll('.lz-chart-plot')].every(e => Number(e.firstElementChild!.getAttribute('width')) === e.clientWidth));

const chart = (page: Page, title: string) => page.locator('figure').filter({ has: page.getByRole('img', { name: title }) });

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const [later, earlier] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const open = (name = 'charts', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, { viewport: { width: 1200, height: 900 }, ...options });

  test('the direction of time and both ends are shown and read out', async () => {
    const page = await open();
    const sales = chart(page, w.sales);
    expect(await sales.getByRole('img').getAttribute('aria-label')).toContain(w.way);
    const [oldest, latest] = [(await sales.locator('.lz-chart-time > span').first().boundingBox())!, (await sales.locator('.lz-chart-time > span').last().boundingBox())!];
    expect(oldest.x > latest.x).toBe(lang === 'ar');
    await page.close();
  });

  test('time can run from left to right in Arabic too, when the owner wants it', async () => {
    const page = await open('charts-ltr');
    const sales = chart(page, w.sales);
    expect(await sales.getByRole('img').getAttribute('aria-label')).toContain(w.other);
    await sales.getByRole('slider').focus();
    await page.keyboard.press('ArrowLeft');
    expect(await sales.getByRole('slider').getAttribute('aria-valuetext')).toContain('21/12/2026');
    /* What is not a moment still starts where reading starts. */
    const part = await chart(page, w.profit).locator('svg[role=img]').evaluate(svg => {
      const [plot, first] = [svg.getBoundingClientRect(), svg.querySelector('text[text-anchor=middle]')!.getBoundingClientRect()];
      return (first.x - plot.x) / plot.width;
    });
    expect([part, part > 0.5]).toEqual([part, lang === 'ar']);
    await page.close();
  });

  test('arrow keys read every point with its full amount, and Enter opens it', async () => {
    const page = await open();
    const sales = chart(page, w.sales);
    const slider = sales.getByRole('slider');
    const said = () => slider.getAttribute('aria-valuetext');
    await slider.focus();
    expect(await said()).toMatch(/^22\/12\/2026: .*11,250\.00.*7,500\.00/s);
    await page.keyboard.press(earlier);
    expect(await said()).toMatch(/^21\/12\/2026: /);
    expect(await sales.locator('.lz-chart-tip strong').allTextContents()).toHaveLength(2);
    await page.keyboard.press('Enter');
    await page.getByText(w.opened).first().waitFor();
    await page.keyboard.press('Home');
    for (let step = 0; step < 3; step++) await page.keyboard.press(later);
    /* A missing value is said, and it is not zero. */
    expect(await said()).toContain(`12/12/2026: ${w.now} ${w.missing}, ${w.before} `);
    await page.keyboard.press('Escape');
    expect(await sales.locator('.lz-chart-tip').count()).toBe(0);
    await page.close();
  });

  test('the table holds every value, and a gap is not zero', async () => {
    const page = await open();
    const sales = chart(page, w.sales);
    await sales.getByText(w.table).click();
    expect(await sales.locator('tbody tr').count()).toBe(14);
    expect(await sales.locator('tbody tr').nth(3).locator('td').first().textContent()).toBe(w.missing);
    /* The line itself starts again after the gap. */
    expect((await sales.locator('.lz-chart-plot svg[role=img] .lz-chart-line').first().getAttribute('d'))!.match(/M/g)).toHaveLength(2);
    await page.close();
  });

  test('a goal is a line inside the picture, is read out and stands in the table', async () => {
    const page = await open();
    const items = chart(page, w.items);
    expect(await items.getByRole('img').getAttribute('aria-label')).toContain(`${w.goal}: 400.`);
    await items.getByText(w.table).click();
    expect(await items.locator('tfoot').innerText()).toMatch(new RegExp(`${w.goal}\\s+400`));
    for (const width of [1200, 390]) {
      await page.setViewportSize({ width, height: 900 });
      await drawn(page);
      /* All three at one moment: one after the other they could stand in different pictures. */
      const [picture, line, text] = await items.getByRole('img').evaluate(svg => [svg, svg.querySelector('.lz-chart-target')!, svg.querySelector('.lz-chart-target-text')!].map(one => one.getBoundingClientRect())) as [DOMRect, DOMRect, DOMRect];
      expect(text.x >= picture.x && text.x + text.width <= picture.x + picture.width && text.y >= picture.y && line.width > picture.width / 2, `${width}`).toBe(true);
      expect(lang === 'ar' ? text.x + text.width / 2 > picture.x + picture.width / 2 : text.x + text.width / 2 < picture.x + picture.width / 2).toBe(true);
    }
    await page.close();
  });

  test('series differ without color, can be hidden, and the last one stays', async () => {
    const page = await open();
    const items = chart(page, w.items);
    const fills = await items.locator('svg[role=img] g').first().locator('path').evaluateAll(all => all.map(e => e.getAttribute('fill')!));
    expect(new Set(fills).size).toBe(5);
    expect(fills.filter(fill => fill.startsWith('url')).length + 1).toBe(5);
    const sales = chart(page, w.sales);
    const dashes = await sales.locator('.lz-chart-plot .lz-chart-line').evaluateAll(all => all.map(e => e.getAttribute('stroke-dasharray')));
    expect(new Set(dashes).size).toBe(2);
    const legend = sales.locator('.lz-legend button');
    const colorOfSecond = () => sales.locator('.lz-chart-plot .lz-chart-line').last().getAttribute('stroke');
    const color = await colorOfSecond();
    await legend.first().focus();
    await page.keyboard.press('Space');
    expect(await legend.first().getAttribute('aria-pressed')).toBe('false');
    expect([await sales.locator('.lz-chart-plot .lz-chart-line').count(), await colorOfSecond()]).toEqual([1, color]);
    await legend.last().focus();
    await page.keyboard.press('Space');
    expect(await legend.last().getAttribute('aria-pressed')).toBe('true');
    await page.getByText(w.last).first().waitFor({ state: 'attached' });
    await page.close();
  });

  test('a falling cost is better, and nine digits fit at every width', async () => {
    const page = await open();
    const tiles = page.locator('.lz-kpi');
    const spoken = (at: number) => tiles.nth(at).locator('.lz-kpi-note > span').evaluate(e => [...e.childNodes].filter(n => !(n as Element).ariaHidden).map(n => n.textContent).join('').replace(/\u200E/g, ''));
    expect([await spoken(1), await spoken(2)]).toEqual([w.cheaper, w.dearer]);
    expect(await tiles.nth(1).evaluate(e => e.tagName)).toBe('A');
    /* Firefox adds a pixel on each side of the letters of a picture. */
    for (const width of [320, 390, 992, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await drawn(page);
      const wrong = await page.evaluate(room => {
        const found: string[] = [];
        for (const box of document.querySelectorAll('.lz-kpi, .lz-chart, .lz-ranked, .lz-progress')) {
          const outer = box.getBoundingClientRect();
          for (const element of box.querySelectorAll('bdi, strong, text, span:not(.lz-sr), hr')) {
            const { left, right, width: size } = element.getBoundingClientRect();
            if (size && !element.closest('details') && (left < outer.left - room || right > outer.right + room)) found.push(`${box.className}: ${element.textContent}`);
          }
        }
        if (document.documentElement.scrollWidth > window.innerWidth) found.push('sideways');
        return found;
      }, engine === 'firefox' ? 2 : 1);
      expect([width, wrong]).toEqual([width, []]);
    }
    await page.close();
  });

  test('names and numbers of an axis do not cover each other', async () => {
    const page = await open();
    for (const width of [320, 1200]) {
      await page.setViewportSize({ width, height: 900 });
      await drawn(page);
      const covered = await page.evaluate(() => {
        const found: string[] = [];
        for (const picture of document.querySelectorAll('.lz-chart svg[role=img]')) {
          /* The letters alone: Firefox counts the halo as well, and the halo is there to keep a line away from them. */
          const around = picture.getBoundingClientRect();
          const texts = [...picture.querySelectorAll('text')].map(e => {
            const { x, y, width: wide, height } = e.getBBox();
            return { text: e.textContent, box: new DOMRect(around.x + x, around.y + y, wide, height) };
          });
          for (const [at, a] of texts.entries()) for (const b of texts.slice(at + 1)) if (a.box.left < b.box.right && b.box.left < a.box.right && a.box.top < b.box.bottom - 4 && b.box.top < a.box.bottom - 4) found.push(`${a.text} / ${b.text}`);
          for (const { text, box } of texts) for (const grid of picture.querySelectorAll('.lz-chart-grid')) {
            const line = grid.getBoundingClientRect();
            if (box.top < line.top && box.bottom > line.top && box.left < line.right - 1 && box.right > line.left + 1) found.push(`${text} on a line`);
          }
        }
        return found;
      });
      expect([width, covered]).toEqual([width, []]);
    }
    await page.close();
  });

  test('a limit is said in words, and small values stay as text', async () => {
    const page = await open();
    const text = (name: string) => page.getByRole('meter', { name }).getAttribute('aria-valuetext');
    expect([await text(w.users), await text(w.stock)]).toEqual([expect.stringContaining(w.near), expect.stringContaining(w.past)]);
    expect(await page.locator('.lz-ranked li').filter({ hasText: w.shelf }).last().locator('.lz-num').textContent()).toContain('0.00');
    await page.close();
  });
});

/* On its own: the reading of a chart ends when its page loses the focus, and Firefox gives the focus to the page that opened last. */
describe.each(['ar', 'en'] as const)('%s, alone', lang => {
  const w = words[lang];
  test('the mouse and a finger read the nearest point', async () => {
    const page = await openExample(browser, server, 'charts', lang, { viewport: { width: 1200, height: 900 }, hasTouch: true });
    const sales = chart(page, w.sales);
    const plot = sales.locator('.lz-chart-plot');
    await plot.scrollIntoViewIfNeeded();
    const box = (await plot.boundingBox())!;
    const lateSide = lang === 'ar' ? box.x + 12 : box.x + box.width - 12;
    await page.mouse.move(lateSide, box.y + 100);
    expect(await sales.locator('.lz-chart-tip > bdi').textContent()).toBe('22/12/2026');
    await page.mouse.move(lateSide, box.y - 60);
    await sales.locator('.lz-chart-tip').waitFor({ state: 'detached' });
    await page.touchscreen.tap(lateSide, box.y + 100);
    await sales.locator('.lz-chart-tip').waitFor();
    const tip = (await sales.locator('.lz-chart-tip').boundingBox())!;
    expect(tip.x >= box.x && tip.x + tip.width <= box.x + box.width).toBe(true);
    await page.close();
  });
});
