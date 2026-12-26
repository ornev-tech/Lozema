import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* The scheduler and the Gantt chart: moving with the mouse, the keyboard and a finger, and what is said about it. */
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

  const said = (page: Page, text: string) => page.getByRole('status').filter({ hasText: text }).first().waitFor({ state: 'attached' });
  const event = (page: Page, title: string) => page.locator('[data-event] > button', { hasText: title });
  const middle = async (page: Page, selector: string) => {
    const { x, y, width, height } = (await page.locator(selector).boundingBox())!;
    return { x: x + width / 2, y: y + height / 2, width, height };
  };
  const pull = async (page: Page, selector: string, dx: number, dy = 0) => {
    const { x, y } = await middle(page, selector);
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + dx / 2, y + dy / 2, { steps: 3 });
    await page.mouse.move(x + dx, y + dy, { steps: 3 });
  };
  /* Later is to the left in Arabic. */
  const later = lang === 'ar' ? -1 : 1;
  const [forward, backward] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const shipment = t('استلام شحنة', 'Receive a shipment');
  const hour = async (page: Page) => (await page.locator('.lz-plan-track').first().boundingBox())!.width / 10;

  test('scheduler: the mouse moves an event to another hour and person, and Escape puts it back', async ({ expect: within }) => {
    const page = await open('Scheduler');
    const first = '[data-event="1 2026-12-22"]';
    const width = await hour(page);
    const down = (await middle(page, 'tr[data-row=huda]')).y - (await middle(page, first)).y;
    await pull(page, first, later * width * 2, down);
    await page.locator('tr[data-row=huda] .lz-plan-wish', { hasText: '11:00 – 13:00' }).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.lz-plan-wish').waitFor({ state: 'detached' });
    await page.mouse.up();
    await said(page, shipment);
    within(await page.locator(`tr[data-row=sara] ${first}`).innerText()).toContain('09:00');
    await pull(page, first, later * width * 2, down);
    await page.mouse.up();
    await page.locator(`tr[data-row=huda] ${first}`, { hasText: '11:00' }).waitFor();
    /* The press that ends a move opens nothing. */
    within(await page.locator('[popover]:popover-open').count()).toBe(0);
    await page.close();
  });

  test('scheduler: an end is pulled in steps, and never past the start', async ({ expect: within }) => {
    const page = await open('Scheduler');
    const end = '[data-event="2 2026-12-22"] > [data-end=end]';
    const width = await hour(page);
    await pull(page, end, later * width * 0.55);
    await page.locator('.lz-plan-wish', { hasText: '13:00 – 15:00' }).waitFor();
    await page.mouse.move(later > 0 ? 200 : 700, (await middle(page, end)).y, { steps: 3 });
    await page.locator('.lz-plan-wish', { hasText: '13:00 – 13:15' }).waitFor();
    await page.mouse.up();
    await event(page, t('جرد الرف 4', 'Count shelf 4')).click();
    within(await page.locator('[popover]:popover-open').innerText()).toContain('13:00 – 13:15');
    await page.close();
  });

  test('scheduler: the keyboard moves, stretches and changes the row, and the focus goes along', async ({ expect: within }) => {
    const page = await open('Scheduler');
    await event(page, shipment).focus();
    await page.keyboard.press(`Alt+${forward}`);
    await event(page, shipment).filter({ hasText: '09:15' }).waitFor();
    await page.keyboard.press(`Alt+${backward}`);
    await event(page, shipment).filter({ hasText: '09:00' }).waitFor();
    await page.keyboard.press(`Alt+Shift+${forward}`);
    await said(page, '09:00 – 11:15');
    await page.keyboard.press('Alt+ArrowDown');
    await page.locator('tr[data-row=omar]', { hasText: shipment }).waitFor();
    await within.poll(() => page.evaluate(() => document.activeElement?.closest('tr')?.dataset['row'])).toBe('omar');
    within(await page.evaluate(() => document.activeElement?.textContent)).toContain(shipment);
    await page.close();
  });

  test('scheduler: without dragging or shortcuts, the details of an event do the same', async ({ expect: within }) => {
    const page = await open('Scheduler');
    await event(page, shipment).click();
    const box = page.locator('[popover]:popover-open');
    await box.getByRole('button', { name: t('أبكر', 'Earlier') }).click();
    await event(page, shipment).filter({ hasText: '08:45' }).waitFor();
    within(await box.isVisible()).toBe(true);
    await box.getByRole('button', { name: t('أطول', 'Longer') }).click();
    await box.filter({ hasText: '08:45 – 11:00' }).waitFor();
    await box.getByRole('combobox').selectOption('huda');
    await page.locator('tr[data-row=huda]', { hasText: shipment }).waitFor();
    await page.close();
  });

  test('scheduler: a week moves whole days, keeps the hours, and what is fixed stays', async ({ expect: within }) => {
    const page = await open('Scheduler', { scene: 'view=week' });
    const offer = t('عرض للعميل', 'Offer to a customer');
    await event(page, offer).focus();
    await page.keyboard.press(`Alt+${forward}`);
    const days = () => page.locator('tr[data-row=large] > td').evaluateAll(cells => cells.findIndex(cell => cell.querySelector('[data-event]')));
    await within.poll(days).toBe(3);
    const from = await middle(page, '[data-event="offer 2026-12-23"]');
    const { x } = await middle(page, 'thead [data-day="2026-12-21"]');
    await pull(page, '[data-event="offer 2026-12-23"]', x - from.x);
    await page.mouse.up();
    await within.poll(days).toBe(1);
    within(await event(page, offer).innerText()).toContain('13:00');
    await event(page, t('اجتماع يومي', 'Daily meeting')).first().focus();
    await page.keyboard.press(`Alt+${forward}`);
    await page.keyboard.press('Alt+ArrowUp');
    within(await page.locator('tr[data-row=small] [data-event]').count()).toBe(5);
    await page.locator('thead button').first().click();
    await page.locator('.lz-plan-day').waitFor();
    within(await page.locator('[data-event]').count()).toBe(1);
    await page.close();
  });

  test('scheduler: read only has nothing that moves', async ({ expect: within }) => {
    const page = await open('Scheduler', { scene: 'read-only' });
    await page.locator('[data-event] > button').focus();
    await page.keyboard.press(`Alt+${forward}`);
    await pull(page, '[data-event]', 120);
    within(await page.locator('.lz-plan-wish').count()).toBe(0);
    await page.mouse.up();
    within(await page.locator('[data-event] > button').innerText()).toContain('13:00');
    within(await page.locator('[data-event] fieldset').count()).toBe(0);
    await page.close();
  });

  /* Only this engine can send real touches. */
  test.skipIf(engine !== 'chromium')('scheduler: a finger that rests moves an event', async () => {
    const page = await open('Scheduler', { hasTouch: true });
    const touch = await page.context().newCDPSession(page);
    const send = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => touch.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
    const { x, y } = await middle(page, '[data-event="1 2026-12-22"]');
    await send('touchStart', x, y);
    await page.locator('.lz-plan-busy').waitFor();
    const width = await hour(page);
    await send('touchMove', x + later * width * 0.5, y);
    await send('touchMove', x + later * width, y);
    await page.locator('.lz-plan-wish', { hasText: '10:00 – 12:00' }).waitFor();
    await send('touchEnd');
    await event(page, shipment).filter({ hasText: '10:00' }).waitFor();
    await page.close();
  });

  const line = (page: Page, name: string) => page.locator('tbody tr').filter({ has: page.locator('.lz-gantt-name', { hasText: name }) });
  const paint = t('الدهان والإضاءة', 'Paint and light');
  const shelves = t('تركيب الرفوف', 'Put up the shelves');

  test('gantt: rows are walked, closed and opened with the arrows', async ({ expect: within }) => {
    const page = await open('GanttChart', { viewport: { width: 1200, height: 900 } });
    await page.locator('tr[tabindex="0"]').focus();
    await page.keyboard.press(backward!);
    await within.poll(() => page.locator('tbody tr').count()).toBe(5);
    within(await page.locator('tbody tr').first().getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press(forward!);
    await within.poll(() => page.locator('tbody tr').count()).toBe(7);
    await page.keyboard.press('ArrowDown');
    await within.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-level'))).toBe('2');
    await page.keyboard.press(backward!);
    await within.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-level'))).toBe('1');
    await page.keyboard.press('End');
    await within.poll(() => page.evaluate(() => document.activeElement?.textContent)).toContain(t('يوم الافتتاح', 'Opening day'));
    within(await page.locator('tr[tabindex="0"]').count()).toBe(1);
    await page.close();
  });

  test('gantt: a task moves by keys, menu and mouse, and an arrow turns red when it starts too early', async ({ expect: within }) => {
    const page = await open('GanttChart', { viewport: { width: 1200, height: 900 } });
    const dates = (name: string) => line(page, name).locator('.lz-gantt-dates bdi').textContent();
    within(await page.locator('svg > .lz-gantt-late').count()).toBe(0);
    await line(page, paint).focus();
    await page.keyboard.press(`Alt+${forward}`);
    await within.poll(() => dates(paint)).toBe('21/12/2026 – 01/01/2027');
    await page.keyboard.press(`Alt+Shift+${forward}`);
    await page.keyboard.press(`Alt+Shift+${forward}`);
    await within.poll(() => dates(paint)).toBe('21/12/2026 – 03/01/2027');
    await said(page, '21/12/2026 – 03/01/2027');
    /* The next one starts on the third, and stays where it was. */
    await within.poll(() => page.locator('svg > .lz-gantt-late').count()).toBe(1);
    within(await line(page, shelves).locator('.lz-gantt-dates').textContent()).toContain(paint);
    within(await dates(shelves)).toBe('03/01/2027 – 07/01/2027');
    await line(page, shelves).getByRole('button', { name: shelves }).click();
    await page.getByRole('menuitem', { name: t('يوم أبعد', 'One day later') }).click();
    await within.poll(() => dates(shelves)).toBe('04/01/2027 – 08/01/2027');
    await within.poll(() => page.locator('svg > .lz-gantt-late').count()).toBe(0);
    /* 14 pixels are one day. */
    await pull(page, '[data-bar=fill]', later * 42);
    await page.mouse.up();
    await within.poll(() => dates(t('ملء الرفوف', 'Fill the shelves'))).toBe('13/01/2027 – 17/01/2027');
    /* A phase takes its dates from its tasks, and cannot be pulled itself. */
    await within.poll(() => page.locator('tbody tr', { has: page.locator('[data-bar=stock]') }).locator('.lz-gantt-dates bdi').textContent()).toBe('04/01/2027 – 17/01/2027');
    within(await page.locator('[data-bar=stock].lz-gantt-free').count()).toBe(0);
    await page.close();
  });

  test('gantt: arrows meet the bars, on the side of the language', async ({ expect: within }) => {
    const page = await open('GanttChart', { viewport: { width: 1200, height: 900 } });
    const lease = (await page.locator('[data-bar=lease]').boundingBox())!;
    const next = (await page.locator('[data-bar=paint]').boundingBox())!;
    /* Both ends of the line itself. Its box would also hold the head of the arrow. */
    const [first, last] = await page.locator('.lz-gantt-marks > svg > path').first().evaluate((arrow: SVGPathElement) => [0, arrow.getTotalLength()].map(at => {
      const { x, y } = arrow.getPointAtLength(at).matrixTransform(arrow.getScreenCTM()!);
      return { x, y };
    }));
    within(Math.abs(first!.x - (lang === 'ar' ? lease.x : lease.x + lease.width))).toBeLessThan(1.5);
    within(Math.abs(last!.x - (lang === 'ar' ? next.x + next.width : next.x))).toBeLessThan(1.5);
    within(Math.abs(first!.y - (lease.y + lease.height / 2))).toBeLessThan(1.5);
    within(Math.abs(last!.y - (next.y + next.height / 2))).toBeLessThan(1.5);
    await page.close();
  });

  test('gantt: the arrows stay at the rows in a page with its own look of tables', async ({ expect: within }) => {
    const page = await open('GanttChart');
    await page.addStyleTag({ content: '.site-stage td, .site-stage th { padding-block: 4px }' });
    const [marks, rows] = [(await page.locator('.lz-gantt-marks').boundingBox())!, (await page.locator('.lz-gantt tbody').boundingBox())!];
    within([marks.y - rows.y, marks.height - rows.height].every(off => Math.abs(off) < 0.6), `${marks.y}+${marks.height}, ${rows.y}+${rows.height}`).toBe(true);
    await page.close();
  });

  test('gantt: a narrow place shows the dates as words, and the menu still moves', async ({ expect: within }) => {
    const page = await open('GanttChart', { viewport: { width: 390, height: 900 } });
    within(await page.locator('.lz-gantt-track').first().isVisible()).toBe(false);
    within(await line(page, paint).locator('.lz-gantt-dates').isVisible()).toBe(true);
    within(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await line(page, paint).getByRole('button', { name: paint }).click();
    await page.getByRole('menuitem', { name: t('أطول بيوم', 'One day longer') }).click();
    await line(page, paint).filter({ hasText: '20/12/2026 – 01/01/2027' }).waitFor();
    await page.close();
  });
});
