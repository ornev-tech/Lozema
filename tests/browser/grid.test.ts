import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { LANGUAGES, scenes } from '../visual/scenes.mjs';

/* The adapter of the framework's grid (IM-05.2), on the real grid. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

interface Setup { rows?: number; pinned?: boolean; keys?: boolean | 'row'; height?: number; width?: number; density?: string }
type Lang = 'ar' | 'en';

/** A list with totals and pages, as an order page has it. The grid is `window.list.slickGrid`. */
async function open(lang: Lang, setup: Setup = {}, viewport = { width: 1280, height: 900 }, touch = false): Promise<Page> {
  const url = `/grid-${lang}`;
  const html = scenes(ROOT).find(s => s.name === 'bridge-fields')!.html(lang).replace('data-part="fields"', 'data-part=""');
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly">${html}</html>`);
  const page = await browser.newPage({ viewport, hasTouch: touch, isMobile: touch });
  await page.goto(server.url + url);
  await page.evaluate(async ({ rows = 300, pinned = false, keys = false, height = 520, width, density }) => {
    if (density) document.documentElement.dataset['gridDensity'] = density;
    await document.fonts.ready;
    const { Serenity: S, Slick } = window as unknown as Record<string, any>;
    const items = Array.from({ length: rows }, (_, i) => ({ id: i + 1, code: `LZ-${10000 + i}`, customer: `Customer ${(i * 7919) % rows}`, date: '22/12/2026', status: 'New', count: i % 9, total: (i * 137.5) % 9999 }));
    class List extends (S.EntityGrid as new (props: object) => any) {
      getIdProperty() { return 'id'; }
      getService() { return 'Demo/Order'; }
      getInitialTitle() { return 'Orders'; }
      createColumns() {
        return [['code', 120], ['customer', 260], ['date', 160], ['status', 160], ['count', 120], ['total', 160]].map(([field, w], i) => ({ field, name: String(field), width: w, sortable: field !== 'status', ...(pinned && i === 0 ? { frozen: true } : {}) }));
      }
      getSlickOptions() { return { ...super.getSlickOptions(), showFooterRow: true, enableCellNavigation: keys, ...(pinned ? { layoutEngine: new Slick.FrozenLayout() } : {}) }; }
      populateWhenVisible() { return false; }
      initialPopulate() {}
    }
    const box = document.querySelector<HTMLElement>('[data-at="grid"]')!;
    Object.assign(box.style, { blockSize: `${height}px`, ...(width ? { inlineSize: `${width}px` } : {}) });
    const list = new List({ element: box });
    list.view.setSortingLocal?.(true);
    list.view.addData({ Entities: items, TotalCount: rows, Skip: 0, Take: 0 });
    list.slickGrid.resizeCanvas();
    Object.assign(window, { list });
  }, setup);
  await page.waitForFunction(() => document.querySelector('.slick-row[role]'));
  return page;
}
const attribute = (page: Page, selector: string, name: string) => page.locator(selector).first().getAttribute(name);

test.concurrent('a head that grows after the first drawing takes its room from the rows, and gives it back', async () => {
  const page = await open('ar');
  const over = () => page.evaluate(() => {
    const bottom = (selector: string) => document.querySelector(selector)!.getBoundingClientRect().bottom;
    return Math.round(bottom('.slick-footerrow') - bottom('.slick-container'));
  });
  const before = await over();
  const rows = () => page.evaluate(() => document.querySelector('.slick-row[role]')!.closest<HTMLElement>('.slick-viewport')!.offsetHeight);
  const height = await rows();
  await page.locator('.slick-header-column').first().evaluate(head => {
    const filter = document.createElement('span');
    filter.className = 'test-filter';
    filter.style.cssText = 'display: block; block-size: 60px';
    head.append(filter);
  });
  await expect.poll(rows).toBeLessThan(height - 20);
  expect(await over()).toBe(before);
  await page.locator('.test-filter').evaluate(filter => { filter.remove(); });
  await expect.poll(rows).toBe(height);
  await page.close();
});

for (const { lang } of LANGUAGES)
  for (const pinned of [false, true]) {
    const name = `${lang}${pinned ? ', first column pinned' : ''}`;

    test.concurrent(`a table for screen readers: size, names, sort state, places, ${name}`, async () => {
      const page = await open(lang, { pinned });
      expect(await attribute(page, '.slick-container', 'role')).toBe('table');
      expect(await attribute(page, '.slick-container', 'aria-rowcount')).toBe('302');
      expect(await attribute(page, '.slick-container', 'aria-colcount')).toBe('6');
      expect(await page.locator('[role=columnheader]').count()).toBe(6);
      expect(await attribute(page, '.slick-row[data-row="4"] .slick-cell.l2', 'aria-colindex')).toBe('3');
      expect(await attribute(page, '.slick-row[data-row="4"]', 'aria-rowindex')).toBe('6');
      expect(await page.locator('.slick-container').evaluate(e => document.getElementById(e.getAttribute('aria-labelledby')!)?.textContent)).toBe('Orders');

      const total = page.locator('.slick-header-column[data-id="total"]');
      expect(await total.getAttribute('aria-sort')).toBeNull();
      await total.locator('.slick-column-name').focus();
      await page.keyboard.press('Enter');
      expect(await total.getAttribute('aria-sort')).toBe('ascending');
      expect(await total.locator('.slick-column-name').evaluate(e => e === document.activeElement)).toBe(true);
      await page.keyboard.press('Space');
      expect(await total.getAttribute('aria-sort')).toBe('descending');
      expect(await page.locator('[aria-sort]').count()).toBe(1);

      await page.evaluate(() => { document.querySelector('.slick-viewport.sg-main.sg-body')!.scrollTop = 6000; });
      await page.waitForFunction(() => Number(document.querySelector<HTMLElement>('.slick-row')?.dataset['row']) > 50);
      const wrong = await page.locator('.slick-row').evaluateAll(rows => rows.filter(r => r.getAttribute('aria-rowindex') !== String(Number((r as HTMLElement).dataset['row']) + 2) || [...r.querySelectorAll('.slick-cell:not(.sg-fill)')].some(c => !c.hasAttribute('aria-colindex'))).length);
      expect(wrong).toBe(0);

      await page.addScriptTag({ content: axe });
      const found = await page.evaluate(async () => (await (window as unknown as { axe: any }).axe.run({ runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v: any) => `${v.id}: ${v.nodes.map((n: any) => n.target.join(' ')).join(', ')}`));
      expect(found).toEqual([]);
      await page.close();
    });

    test.concurrent(`names, totals and pages stay in view while the rows scroll, ${name}`, async () => {
      const page = await open(lang, { pinned, width: 700 });
      const places = () => page.evaluate(() => {
        const top = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().top);
        const left = (s: string) => Math.round(document.querySelector(s)!.getBoundingClientRect().left);
        const box = document.querySelector('[data-at="grid"]')!.getBoundingClientRect();
        const pages = document.querySelector('.slick-pg, .slick-pager')!.getBoundingClientRect();
        const row = [...document.querySelectorAll<HTMLElement>('.sg-main > .slick-row, .slick-row')].find(r => r.querySelector('.l4'))!;
        return {
          fixed: [top('.slick-header'), top('.slick-footerrow'), Math.round(pages.top)],
          inside: pages.bottom <= box.bottom + 1 && box.bottom <= innerHeight,
          aligned: Math.abs(left('.slick-header-column[data-id="count"]') - Math.round(row.querySelector('.l4')!.getBoundingClientRect().left)),
          first: left('.slick-header-column[data-id="code"]'),
        };
      });
      const before = await places();
      await page.evaluate(ar => { const v = document.querySelector('.slick-viewport.sg-main.sg-body')!; v.scrollTop = 3000; v.scrollLeft = ar ? -200 : 200; }, lang === 'ar');
      await page.waitForFunction(() => Number(document.querySelector<HTMLElement>('.slick-row')?.dataset['row']) > 20);
      await page.waitForTimeout(100);
      const after = await places();
      expect(after.fixed).toEqual(before.fixed);
      expect([before.inside, after.inside]).toEqual([true, true]);
      expect(after.aligned).toBeLessThanOrEqual(1);
      /* a pinned name stays at its place, another one moves with its column */
      expect(after.first === before.first).toBe(pinned);
      await page.close();
    });
  }

for (const { lang, dir } of LANGUAGES)
  test.concurrent(`moving from cell to cell with the keyboard, ${lang}`, async () => {
    const page = await open(lang, { keys: true });
    const here = () => page.evaluate(() => { const c = document.activeElement!; return `${(c.parentElement as HTMLElement).dataset['row']}/${c.getAttribute('aria-colindex')} ${c.getAttribute('role')}`; });
    expect(await attribute(page, '.slick-container', 'role')).toBe('grid');
    expect(await page.locator('.slick-row [tabindex="0"]').count()).toBe(1);
    await page.locator('.slick-header-column[data-id="total"] .slick-column-name').focus();
    await page.keyboard.press('Tab');
    expect(await here()).toBe('0/1 gridcell');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press(dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight');
    expect(await here()).toBe('1/2 gridcell');
    await page.keyboard.press('Control+End');
    expect(await here()).toBe('299/2 gridcell');
    await page.locator('.slick-row .slick-cell.l3').nth(8).click();
    expect(await here()).toMatch(/\/4 gridcell$/);
    expect(await page.locator('.slick-row [tabindex="0"]').count()).toBe(1);
    await page.close();
  });

test.concurrent.each(['ar', 'en'] as const)('a person chooses the density of the rows apart from theme, page layout and page density, %s', async lang => {
  const page = await open(lang);
  const height = () => page.evaluate(() => [...document.querySelectorAll('.slick-row')].slice(0, 2).map(r => r.getBoundingClientRect().top)).then(([a, b]) => Math.round(b! - a!));
  const set = async (name: string, value: string) => {
    await page.evaluate(([n, v]) => document.documentElement.setAttribute(n!, v!), [name, value]);
    await page.waitForTimeout(50);
  };
  expect(await height()).toBe(30);
  for (const [density, rows] of [['comfortable', 36], ['compact', 30]] as const) {
    await set('data-grid-density', density);
    const button = await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--lozema-control-height'));
    expect([density, await height(), button]).toEqual([density, rows, '2rem']);
    for (const [name, values] of [['data-lz-theme', ['haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark', 'haly']], ['data-record-layout', ['classic', 'tabbed']], ['data-density', ['compact', 'regular']]] as const)
      for (const value of values) {
        await set(name, value);
        expect([density, value, await height()]).toEqual([density, value, rows]);
      }
  }
  await page.close();
});

test.concurrent.each(['compact', 'comfortable'])('a mark in a cell keeps its own height, density %s', async density => {
  const page = await open('ar', { density });
  const [mark, cell] = await page.evaluate(() => {
    const at = document.querySelector('.slick-row .slick-cell')!;
    at.innerHTML = '<span class="lz-badge">جديد</span>';
    return [at.firstElementChild!, at].map(e => e.getBoundingClientRect().toJSON() as DOMRect) as [DOMRect, DOMRect];
  });
  expect(mark.height).toBe(22);
  expect(mark.top).toBeGreaterThan(cell.top);
  expect(mark.bottom).toBeLessThan(cell.bottom);
  await page.close();
});
test.concurrent.each([[undefined, 36], ['comfortable', 48]] as const)('on a touch screen the rows are higher, density %s: %i', async (density, rows) => {
  const page = await open('ar', { ...(density && { density }) }, { width: 390, height: 844 }, true);
  expect(await page.evaluate(() => document.querySelector('.slick-row')!.getBoundingClientRect().height)).toBeCloseTo(rows, 3);
  await page.close();
});

test('the last row stays when the grid measures itself, so a menu in it stays open, and follows a new number of rows', async () => {
  const page = await open('ar', { rows: 3 });
  const measure = (rows?: number) => page.evaluate(count => {
    const { slickGrid, view } = (window as any).list;
    const last = () => document.querySelector('.slick-row:last-child')!;
    const before = last();
    if (count) view.setItems(view.getItems().slice(0, count));
    else slickGrid.resizeCanvas();
    return [last() === before, document.querySelectorAll('.slick-row').length];
  }, rows);
  expect(await measure()).toEqual([true, 3]);
  expect(await measure(2)).toEqual([false, 2]);
  expect(await measure()).toEqual([true, 2]);
  await page.close();
});

/* On its own, because it measures time. */
test('10,000 rows: no empty flash while scrolling, and at most one second from a click on a name to the sorted rows', async () => {
  const page = await open('ar', { rows: 10_000 });
  const result = await page.evaluate(async () => {
    const frame = () => new Promise(r => requestAnimationFrame(r));
    const view = document.querySelector<HTMLElement>('.slick-viewport.sg-main.sg-body')!;
    let empty = 0;
    for (let i = 1; i <= 60; i++) {
      view.scrollTop = i * 5000;
      await frame();
      await frame();
      const box = view.getBoundingClientRect();
      for (const y of [box.top + 5, box.top + box.height / 2, box.top + view.clientHeight - 5])
        if (!document.elementFromPoint(box.left + box.width / 2, y)?.closest('.slick-row')) empty++;
    }
    view.scrollTop = 0;
    await frame();
    const start = performance.now();
    document.querySelector<HTMLElement>('.slick-header-column[data-id="customer"] .slick-column-name')!.click();
    await frame();
    await frame();
    const sort = performance.now() - start;
    return { empty, sort, first: document.querySelector('.slick-row[data-row="0"] .l1')!.textContent, drawn: document.querySelectorAll('.slick-row').length };
  });
  expect(result.empty).toBe(0);
  expect(result.sort).toBeLessThan(1000);
  expect(result.first).toBe('Customer 0');
  expect(result.drawn).toBeLessThan(120);
  await page.close();
});

/* In the approved order page the table, its totals and its pages have 775 pixels at 1920 x 1080 (study/v1/haly-theme, P4). */
test.concurrent.each([['ar', 'comfortable', 18], ['en', 'comfortable', 18], ['ar', undefined, 21], ['en', undefined, 21]] as const)('full order rows at 1920 x 1080, %s, density %s: %i', async (lang, density, rows) => {
  const page = await open(lang, { ...(density && { density }), height: 775 }, { width: 1920, height: 1080 });
  const full = await page.evaluate(() => {
    /* the approved page has its filters above the table; here only the table, its totals and its pages count */
    const parts = [...document.querySelector('.s-DataGrid')!.children].filter(e => !e.matches('.grid-container, .slick-pager, .slick-pg, .s-GridPager'));
    for (const part of parts) (part as HTMLElement).style.display = 'none';
    Object.assign(document.querySelector<HTMLElement>('.s-DataGrid')!.style, { padding: '0', border: '0' });
    (window as unknown as { list: any }).list.slickGrid.resizeCanvas();
    const view = document.querySelector('.slick-viewport.sg-main.sg-body')!.getBoundingClientRect();
    return [...document.querySelectorAll('.slick-row')].filter(r => { const b = r.getBoundingClientRect(); return b.top >= view.top - 1 && b.bottom <= view.bottom + 1; }).length;
  });
  expect(full).toBeGreaterThanOrEqual(rows);
  await page.close();
});

test.each(['ar', 'en'] as const)('on paper every row is there with all its values, %s', async lang => {
  const page = await open(lang, { rows: 60, pinned: true });
  await page.evaluate(() => Promise.all(['/src/Lozema.Core/dist/lozema-print.css', '/_content/Lozema.Bridge/lozema-bridge-print.css'].map(href => new Promise(done => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', media: 'print', href, onload: done }));
  }))));
  const state = () => page.evaluate(() => {
    const box = document.querySelector<HTMLElement>('.slick-container')!;
    return [box.offsetHeight, box.style.blockSize, box.checkVisibility(), document.querySelectorAll('.lz-print-table').length];
  });
  const before = await state();
  expect(await page.locator('.grid-canvas .slick-row').count()).toBeLessThan(120);
  await page.evaluate(() => {
    const seen = Object.assign(window, { drawnAgain: false });
    new MutationObserver(() => { seen.drawnAgain = true; }).observe(document.querySelector('.slick-header-columns')!, { childList: true });
    dispatchEvent(new Event('beforeprint'));
  });
  expect(await page.locator('.lz-print-table').isVisible()).toBe(false);
  await page.setViewportSize({ width: 720, height: 1000 });
  await page.emulateMedia({ media: 'print' });
  expect(await page.locator('.slick-container').isVisible()).toBe(false);
  const shown = await page.evaluate(() => {
    const table = document.querySelector<HTMLTableElement>('.lz-print-table')!;
    const texts = (row: HTMLTableRowElement | undefined) => [...(row?.cells ?? [])].map(cell => cell.textContent.trim());
    return { head: texts(table.tHead?.rows[0]), rows: [...table.tBodies[0]!.rows].map(texts), fits: table.offsetWidth <= innerWidth };
  });
  expect(shown.head).toEqual(['code', 'customer', 'date', 'status', 'count', 'total']);
  expect(shown.rows).toHaveLength(60);
  for (const [i, row] of shown.rows.entries()) expect([row[0], row[1], Number(row[4]), Number(row[5])]).toEqual([`LZ-${10000 + i}`, `Customer ${(i * 7919) % 60}`, i % 9, (i * 137.5) % 9999]);
  expect(shown.fits).toBe(true);
  /* Long enough for the page to measure the grid while paper hides it. */
  await page.waitForTimeout(700);
  await page.emulateMedia({ media: 'screen' });
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.evaluate(() => dispatchEvent(new Event('afterprint')));
  expect(await state()).toEqual(before);
  expect(await page.evaluate(() => (window as unknown as { drawnAgain: boolean }).drawnAgain)).toBe(false);
  /* The column that chooses rows has a name for screen readers only. */
  const heads = await page.evaluate(() => {
    document.querySelector('.slick-header-column .slick-column-name')!.innerHTML = '<span class="check-box"><span class="lz-sr">Choose all</span></span>';
    dispatchEvent(new Event('beforeprint'));
    return [...document.querySelectorAll('.lz-print-table thead th')].map(cell => cell.textContent.trim());
  });
  expect(heads).toEqual(['customer', 'date', 'status', 'count', 'total']);
  await page.close();
});

for (const { lang } of LANGUAGES)
  test.concurrent(`rows in groups: titles, their rows, open and closed with the keyboard, ${lang}`, async () => {
    const page = await open(lang, { rows: 12, width: 1200 });
    const { outputFiles: [script] } = await build({ entryPoints: [path.join(ROOT, 'src/Lozema.Bridge/grid/groups.ts')], bundle: true, write: false, format: 'iife', globalName: 'groups' });
    await page.addScriptTag({ content: script!.text });
    const titles = () => page.locator('.slick-group').evaluateAll(rows => rows.map(row => row.textContent.trim()));
    const group = (fields: string[]) => page.evaluate(names => {
      const { groups, list } = window as unknown as Record<string, any>;
      groups.groupRows(list.slickGrid, names.map(field => ({ field, title: (value: unknown, rows: unknown[]) => `${field} ${value}: ${rows.length}` })));
    }, fields);

    await group(['status', 'count']);
    await page.waitForFunction(() => document.querySelector('.slick-group [role=button]'));
    expect((await titles()).slice(0, 3)).toEqual(['status New: 12', 'count 0: 2', 'count 1: 2']);
    expect(await page.evaluate(() => { const { getRequestSort } = (window as unknown as Record<string, any>)['Serenity'].RemoteView; const { view } = (window as unknown as Record<string, any>)['list']; return getRequestSort(['total desc'], view.getGrouping()); })).toEqual(['status', 'count', 'total desc']);

    const toggle = page.locator('.slick-group [role=button]').nth(1);
    expect(await toggle.getAttribute('aria-expanded')).toBe('true');
    const before = await page.locator('.slick-container').getAttribute('aria-rowcount');
    await toggle.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(rows => document.querySelector('.slick-container')!.getAttribute('aria-rowcount') === String(Number(rows) - 2), before);
    /* The focus stays on the line, although the grid drew it again. */
    expect(await page.evaluate(() => [document.activeElement?.getAttribute('aria-expanded'), document.activeElement?.closest<HTMLElement>('.slick-row')?.dataset['row']])).toEqual(['false', '1']);
    /* The line of a group has one color up to the end of the table. */
    expect(await page.locator('.slick-group').first().evaluate(row => getComputedStyle(row.querySelector('.sg-fill')!).backgroundColor === getComputedStyle(row).backgroundColor)).toBe(true);

    await group([]);
    await page.waitForFunction(() => !document.querySelector('.slick-group'));
    expect(await page.locator('.slick-row').count()).toBe(12);
    await page.close();
  });
