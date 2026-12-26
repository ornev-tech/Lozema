import fs from 'node:fs';
import { createRequire } from 'node:module';
import { build } from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* What a person changes in a list, on the real grid: its columns (LZ-GRD-10, 11), cards (LZ-GRD-19), rows that open (LZ-GRD-15), the menu of a row and the message when it fails. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/* The framework is on the page already, as in the application. */
const onPage = { name: 'framework', setup(to: any) {
  to.onResolve({ filter: /^@serenity-is\// }, ({ path: name }: { path: string }) => ({ path: name, namespace: 'global' }));
  to.onLoad({ filter: /.*/, namespace: 'global' }, ({ path: name }: { path: string }) => ({ contents: `module.exports = ${name.endsWith('sleekgrid') ? 'Slick' : 'Serenity'}`, loader: 'js' }));
} };
const entry = `export * from './src/Lozema.Bridge/list-parts.ts'; export * from './src/Lozema.Bridge/list-keys.ts'; export * from './src/Lozema.Bridge/list-summaries.ts'; export { ListGrid } from './src/Lozema.Bridge/list-grid.ts'; export { groupRows } from './src/Lozema.Bridge/grid/groups.ts'; export { GridRowSelectionMixin } from '@serenity-is/corelib';`;
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
let script: string;
beforeAll(async () => {
  [browser, server, script] = await Promise.all([launch(), bridgeFolders(ROOT).then(folders => serve(ROOT, folders)),
    build({ stdin: { contents: entry, resolveDir: ROOT, loader: 'ts' }, bundle: true, write: false, format: 'iife', globalName: 'parts', plugins: [onPage] }).then(({ outputFiles }) => outputFiles[0]!.text)]);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

type Lang = 'ar' | 'en';
interface Setup { lang?: Lang; content?: string | null; details?: boolean; chosen?: boolean; keys?: boolean; footer?: boolean; failing?: boolean; wide?: boolean; rows?: number; touch?: boolean; less?: boolean; early?: (() => void) | undefined }
/* At the start of a run many pages open at once, and on a slow machine Safari's engine then tells a page of its movement only after ten seconds and more. */
const LATE = process.env.LZ_BROWSER ? { timeout: 60_000 } : {};
const both = describe.concurrent.each(['ar', 'en'] as const);
const W = {
  ar: { details: 'تفاصيل', loading: 'جارٍ تحميل التفاصيل', again: 'إعادة المحاولة', choose: 'اختيار', failed: 'تعذّر تحميل القائمة' },
  en: { details: 'Details of', loading: 'Loading the details', again: 'Try again', choose: 'Select', failed: 'The list could not be loaded' },
};

/** `failing` makes the server refuse the list. */
async function open({ lang = 'en', content = null, details = false, chosen = false, keys = false, footer = false, failing = false, wide = false, rows = 60, touch = false, less = false, early }: Setup = {}) {
  const url = `/parts-${lang}`;
  const html = scenes(ROOT).find(one => one.name === 'bridge-fields')!.html(lang).replace('data-part="fields"', 'data-part=""');
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly"><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-grid-panels.css">${html}</html>`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, hasTouch: touch, ...(less ? { reducedMotion: 'reduce' as const } : {}) });
  if (early) await page.addInitScript(early);
  const state = { isFailing: failing, rows, isSlow: false, asked: [] as string[] };
  await page.route('**/Demo/Order/List', async route => {
    if (state.isFailing) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"Error":{"Message":"No room"}}' });
    const { Skip = 0, Take = 20, ContainsText: text = '' } = route.request().postDataJSON() as { Skip?: number; Take?: number; ContainsText?: string };
    state.asked.push(text);
    if (state.isSlow) await new Promise(done => { setTimeout(done, text === 'old' ? 900 : 100); });
    const Entities = Array.from({ length: Math.max(0, Math.min(Take, state.rows - Skip)) }, (_, at) => Skip + at + 1).map(id => ({ id, code: `LZ-${id}`, customer: `Customer ${text || id}`, status: 'New', total: id * 10 }));
    /* The list may have asked something else in the meantime. */
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ Entities, TotalCount: state.rows, Skip, Take }) }).catch(() => {});
  });
  await page.goto(server.url + url);
  await page.addScriptTag({ content: script });
  await page.evaluate(async setup => {
    await document.fonts.ready;
    const w = window as unknown as Record<string, any>;
    const { parts } = w;
    class List extends (parts.ListGrid as new (props: object) => any) {
      getIdProperty() { return 'id'; }
      getService() { return 'Demo/Order'; }
      getInitialTitle() { return 'Orders'; }
      toRequest(filters: { q?: string }) { return filters.q ? { ContainsText: filters.q } : {}; }
      phoneLines() { return [['code', 'status']]; }
      getSlickOptions() { return { ...super.getSlickOptions(), enableCellNavigation: setup.keys, showFooterRow: setup.footer }; }
      createColumns() {
        const columns = [['code', 220], ['customer', 420], ['status', 300], ['total', 400], ...(setup.wide ? ['city', 'country', 'phone', 'seller', 'note', 'source'].map(field => [field, 200] as const) : [])].map(([field, width]) => ({ id: field, field, name: `Name of ${field}`, width, minWidth: 100, sortable: true, ...(field === 'code' ? { togglable: false } : {}) }));
        return setup.chosen ? [parts.GridRowSelectionMixin.createSelectColumn({ width: 44, nameFormat: () => 'All' }), ...columns] : columns;
      }
      getViewOptions() { return { ...super.getViewOptions(), rowsPerPage: 20 }; }
    }
    const box = document.querySelector<HTMLElement>('[data-at="grid"]')!;
    box.style.blockSize = '520px';
    box.style.inlineSize = '900px';
    w['kept'] = [];
    const list = new List({ element: box, filters: {}, layout: { content: setup.content, keep: (text: string | null) => w['kept'].push(text) } });
    if (setup.chosen) w['selection'] = new parts.GridRowSelectionMixin(list);
    Object.assign(window, { list, loads: [], refuse: false, wait: null });
    if (setup.details) w['rows'] = parts.openRows(list, {
      name: (row: { code: string }) => row.code,
      has: (row: { id: number }) => row.id !== 2,
      render: async (row: { id: number; code: string }, place: HTMLElement) => {
        w['loads'].push(row.id);
        await w['wait'];
        if (w['refuse']) throw new Error('no');
        place.innerHTML = `<strong>Lines of ${row.code}</strong><p>One</p><p>Two</p><p>Three</p><input aria-label="Note"><button type="button">Print</button>`;
      },
    });
    if (setup.failing) parts.tellProblem(list);
    list.slickGrid.resizeCanvas();
  }, { content, details, chosen, keys, footer, failing, wide });
  await page.waitForSelector(failing ? '.lz-grid-problem:not([hidden])' : '.slick-row[role] .slick-cell');
  return { page, server: state };
}
const get = <T>(page: Page, code: string): Promise<T> => page.evaluate<T>(code);
const headers = (page: Page) => page.locator('.slick-header-column:visible').evaluateAll(all => all.map(one => [one.getBoundingClientRect().x, one.textContent.replace('Name of ', '').trim()] as const).toSorted((a, b) => a[0] - b[0]).map(one => one[1]));
const arrange = (page: Page, columns: [string, boolean?, (boolean | 'end')?][]) => page.evaluate(all => { const { parts, list } = window as unknown as Record<string, any>; parts.arrangeColumns(list, all.map(([id, isShown = true, isPinned = false]) => ({ id, isShown, isPinned }))); }, columns);
const inOrder = (lang: Lang, names: string[]) => (lang === 'ar' ? names.toReversed() : names);
const violations = async (page: Page) => {
  await page.evaluate(axe);
  return page.evaluate(async () => {
    const { violations: found } = await (window as unknown as { axe: { run(at: Element): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run(document.querySelector('[data-at="grid"]')!);
    return found.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 160)}`);
  });
};

both('columns, %s', lang => {
  test('are moved and hidden, stay so for the next visit, and come back as they were', async ({ expect: is }) => {
    const { page } = await open({ lang });
    is(await headers(page)).toEqual(inOrder(lang, ['code', 'customer', 'status', 'total']));
    await arrange(page, [['total'], ['code', false], ['customer', false], ['status']]);
    /* The name of the record stays, whatever is asked for. */
    is(await headers(page)).toEqual(inOrder(lang, ['total', 'code', 'status']));
    is(await page.locator('.slick-row').first().locator('[role="cell"]').count()).toBe(3);
    const kept = await get<string>(page, 'kept.at(-1)');

    const { page: next } = await open({ lang, content: kept });
    is(await headers(next)).toEqual(inOrder(lang, ['total', 'code', 'status']));
    is(await get(next, 'parts.arrangedColumns(list).map(one => [one.id, one.isShown])')).toEqual([['total', true], ['code', true], ['customer', false], ['status', true]]);
    is(await get(next, 'parts.shownRows(list)')).toEqual({ columns: ['total', 'code', 'status'], page: { skip: 0, take: 20, count: 20 }, total: 60 });
    await get(next, 'list.usualColumns()');
    is(await headers(next)).toEqual(inOrder(lang, ['code', 'customer', 'status', 'total']));
    is(await get(next, 'kept.at(-1)')).toBeNull();
  });

  test('that are pinned stay in sight while the others scroll', async ({ expect: is }) => {
    const { page } = await open({ lang });
    await arrange(page, [['customer', true, true], ['code'], ['status'], ['total']]);
    const xOf = (name: string) => page.locator('.slick-header-column', { hasText: name }).evaluate(one => Math.round(one.getBoundingClientRect().x));
    const before = [await xOf('customer'), await xOf('total')];
    await page.locator('.slick-viewport.sg-body[tabindex="0"]').focus();
    for (let i = 0; i < 12; i += 1) await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await page.waitForFunction(x => Math.abs([...document.querySelectorAll('.slick-header-column')].find(one => one.textContent.includes('total'))!.getBoundingClientRect().x - x) > 100, before[1]!);
    is(await xOf('customer')).toBe(before[0]);
    is(await violations(page)).toEqual([]);

    const { page: next } = await open({ lang, content: await get<string>(page, 'kept.at(-1)') });
    is(await get(next, 'parts.arrangedColumns(list).filter(one => one.isPinned).map(one => one.id)')).toEqual(['customer']);
  });

  test('move sideways undisturbed: the grid does not write their own place back to them', async ({ expect: is }) => {
    /* That ended the movement in Safari's engine, and a press of an arrow key moved the list a few pixels only. */
    const { page } = await open({ lang, early: () => {
      const usual = Object.getOwnPropertyDescriptor(Element.prototype, 'scrollLeft')!;
      const w = window as unknown as { needless: number };
      w.needless = 0;
      Object.defineProperty(Element.prototype, 'scrollLeft', { ...usual, set(left: number) {
        if ((this as Element).matches('.slick-viewport') && left === usual.get!.call(this)) w.needless += 1;
        usual.set!.call(this, left);
      } });
    } });
    await arrange(page, [['customer', true, true], ['code'], ['status'], ['total']]);
    await get(page, 'window.needless = 0');
    const part = page.locator('.slick-viewport.sg-body[tabindex="0"]');
    await part.evaluate((one, way) => { one.scrollBy(way, 0); }, lang === 'ar' ? -200 : 200);
    const lefts = () => page.evaluate(() => ['.slick-viewport.sg-body[tabindex="0"]', '.slick-header.sg-main'].map(one => Math.abs(document.querySelector(one)!.scrollLeft)));
    /* The titles follow, so the grid has heard of it. */
    await is.poll(lefts, LATE).toEqual([200, 200]);
    is(await get(page, 'window.needless')).toBe(0);
  });

  test('that are pinned at both edges stay there, by mouse, by key and on the next visit', async ({ expect: is }) => {
    const { page } = await open({ lang, keys: true, footer: true, chosen: true, wide: true });
    await arrange(page, [['seller', true, 'end'], ['code', true, true], ['customer'], ['status'], ['total'], ['country'], ['phone', true, 'end']]);
    const order = () => get(page, 'list.slickGrid.getColumns().map(one => one.id)');
    const all = ['__select__', 'code', 'customer', 'status', 'total', 'country', 'seller', 'phone'];
    is((await order() as string[]).slice(1)).toEqual(all.slice(1));
    /* The place on the screen, measured from the start of the list. */
    const places = () => page.evaluate(() => {
      const box = document.querySelector('.slick-container, .s-DataGrid .slick-viewport')!.closest('[data-at="grid"]')!.getBoundingClientRect();
      const isRtl = document.dir === 'rtl';
      return Object.fromEntries(['code', 'customer', 'seller', 'phone'].map(name => {
        const rects = [[...document.querySelectorAll('.slick-header-column')].find(one => one.textContent.includes(name))!, document.querySelector(`.slick-row[data-row="0"] .slick-cell.${CSS.escape(`l${(window as any).list.slickGrid.getColumns().findIndex((one: any) => one.id === name)}`)}`)].map(one => one?.getBoundingClientRect());
        return [name, rects.map(one => one && Math.round(isRtl ? box.right - one.right : one.left - box.left))];
      }));
    });
    const before = await places();
    /* Each cell stands below its header, and both edges are in the box. */
    for (const [head, cell] of Object.values(before)) is(Math.abs(head! - cell!)).toBeLessThanOrEqual(1);
    is(before['code']![0]).toBeLessThan(100);
    is(before['seller']![0]).toBeLessThan(before['phone']![0]!);
    is(before['phone']![0]).toBeLessThan(900);
    await page.locator('.slick-viewport.sg-main.sg-body').evaluate(one => { one.scrollLeft = document.dir === 'rtl' ? -300 : 300; });
    await is.poll(async () => (await places())['customer']![0], LATE).toBeLessThan(before['customer']![0]! - 200);
    const after = await places();
    is([after['code']![0], after['seller']![0], after['phone']![0]]).toEqual([before['code']![0], before['seller']![0], before['phone']![0]]);

    /* The arrows go through all three parts, and End and Home to the two edges. */
    await page.locator('.slick-row[data-row="0"] .slick-cell').nth(1).click();
    const column = () => get(page, 'list.slickGrid.getColumns()[list.slickGrid.getActiveCell().cell].id');
    await page.keyboard.press('End');
    is(await column()).toBe('phone');
    const seen: unknown[] = [];
    for (let i = 0; i < 6; i += 1) { await page.keyboard.press(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft'); seen.push(await column()); }
    is(seen).toEqual(['seller', 'country', 'total', 'status', 'customer', 'code']);
    is(await page.evaluate(() => document.activeElement!.matches('.slick-cell'))).toBe(true);
    is(await page.locator('.slick-row[data-row="0"] [role="gridcell"]').evaluateAll(every => every.map(one => Number(one.ariaColIndex)).toSorted((a, b) => a - b))).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    is(await violations(page)).toEqual([]);
    /* On paper the parts are one table again. */
    await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); });
    is(await page.locator('.lz-print-table thead th').allTextContents()).toEqual(['All', ...all.slice(1).map(name => `Name of ${name}`)]);
    await page.evaluate(() => { dispatchEvent(new Event('afterprint')); });

    const { page: next } = await open({ lang, wide: true, content: await get<string>(page, 'kept.at(-1)') });
    is(await get(next, 'parts.arrangedColumns(list).filter(one => one.isPinned).map(one => [one.id, one.isPinned])')).toEqual(is.arrayContaining([['code', true], ['seller', 'end'], ['phone', 'end']]));
  });

  test('get wider by steps, not narrower than they may be, and by dragging outward', async ({ expect: is }) => {
    const { page } = await open({ lang });
    is(await get(page, `parts.widenColumn(list, 'code', 1)`)).toBe(await get<number>(page, `list.slickGrid.getColumns()[0].width`));
    const wide = await get<number>(page, `list.slickGrid.getColumns()[0].width`);
    is(Math.round((await page.locator('.slick-header-column').first().boundingBox())!.width)).toBe(wide);
    is(await get(page, `Array.from({ length: 30 }, () => parts.widenColumn(list, 'code', -1)).at(-1)`)).toBe(100);
    is(await get<string>(page, 'kept.at(-1)')).toContain('"width":100');
    const edge = (await page.locator('.slick-header-column').first().locator('.slick-resizable-handle').boundingBox())!;
    const out = lang === 'ar' ? -80 : 80;
    await page.mouse.move(edge.x + edge.width / 2, edge.y + edge.height / 2);
    await page.mouse.down();
    await page.mouse.move(edge.x + edge.width / 2 + out, edge.y + edge.height / 2, { steps: 4 });
    await page.mouse.up();
    is(Math.abs(await get<number>(page, `list.slickGrid.getColumns()[0].width`) - 180)).toBeLessThan(4);
  });
});

both('cards, %s', lang => {
  test('show the same rows and columns, and what is chosen stays chosen', async ({ expect: is }) => {
    const { page } = await open({ lang, chosen: true });
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['cards'] = w['parts'].cardsOf(w['list'], { title: 'customer', selection: w['selection'] }); w['cards'].show(true); });
    is(await page.locator('.slick-row').first().isVisible()).toBe(false);
    const cards = page.locator('.lz-row-cards > li');
    is(await cards.count()).toBe(20);
    /* Safari draws a new card with the next frame, and until then its text reads as empty. */
    await is.poll(() => cards.first().locator('> div').allInnerTexts()).toEqual(['Customer 1', 'Name of code\nLZ-1', 'Name of status\nNew', 'Name of total\n10']);
    await page.getByRole('checkbox', { name: `${W[lang].choose} Customer 3`, exact: true }).check();
    is(await get(page, 'selection.getSelectedKeys()')).toEqual(['3']);
    is(await violations(page)).toEqual([]);

    await arrange(page, [['code'], ['customer'], ['total'], ['status', false]]);
    await get(page, 'cards.draw()');
    await is.poll(() => cards.nth(2).locator('> div').allInnerTexts()).toEqual(['Customer 3', 'Name of code\nLZ-3', 'Name of total\n30']);
    /* The next page is made of cards too, and going back finds the choice. */
    await get(page, 'list.view.setPagingOptions({ page: 2 })');
    await page.waitForFunction(() => document.querySelector('.lz-row-cards')!.textContent.includes('Customer 21'));
    await get(page, 'list.view.setPagingOptions({ page: 1 })');
    await page.waitForFunction(() => document.querySelector('.lz-row-cards')!.textContent.includes('Customer 20'));
    is(await page.getByRole('checkbox', { name: `${W[lang].choose} Customer 3`, exact: true }).isChecked()).toBe(true);

    await get(page, 'cards.show(false)');
    is(await cards.count()).toBe(0);
    is(await page.locator('.slick-row').first().isVisible()).toBe(true);
    is(await get(page, 'selection.getSelectedKeys()')).toEqual(['3']);
  });
});

both('chosen with the keys, %s', lang => {
  test('Shift with the arrows takes the rows along, and passes over what is open below one', async ({ expect: is }) => {
    const { page } = await open({ lang, chosen: true, keys: true, details: true });
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['parts'].chooseWithArrows(w['list'], w['selection']); });
    await page.locator('button.lz-detail-toggle').first().click();
    await page.getByText('Lines of LZ-1').waitFor();
    await page.evaluate(() => { const { slickGrid } = (window as unknown as Record<string, any>)['list']; slickGrid.setActiveCell(0, 2); slickGrid.getActiveCellNode().focus(); });
    const keys = () => get(page, 'selection.getSelectedKeys().sort()');
    const focused = () => page.evaluate(() => document.activeElement!.textContent.trim());
    await page.keyboard.press('Shift+ArrowDown');
    is(await keys()).toEqual(['1', '2']);
    is(await focused()).toBe('Customer 2');
    await page.keyboard.press('Shift+ArrowDown');
    is(await keys()).toEqual(['1', '2', '3']);
    is(await page.locator('.slick-row .select-item.checked').count()).toBe(3);
    /* Without Shift only the focus goes on. */
    await page.keyboard.press('ArrowDown');
    is(await focused()).toBe('Customer 4');
    is(await keys()).toEqual(['1', '2', '3']);
    await page.keyboard.press('Shift+ArrowDown');
    is(await keys()).toEqual(['1', '2', '3', '4', '5']);
    is(await violations(page)).toEqual([]);
  });
});

describe.concurrent('cards of a list that', () => {
  test('is in groups: a group closes and opens with the keyboard, and keeps the focus', async ({ expect: is }) => {
    const { page } = await open();
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['parts'].groupRows(w['list'].slickGrid, [{ field: 'status', title: (value: unknown, rows: unknown[]) => `${value}: ${rows.length}` }]); w['parts'].cardsOf(w['list']).show(true); });
    const group = page.locator('.lz-row-cards [role="button"]');
    await group.waitFor();
    is(await page.locator('.lz-row-cards > li').count()).toBe(21);
    await group.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.lz-row-cards > li').length === 1);
    is(await group.evaluate(one => [one === document.activeElement, one.getAttribute('aria-expanded')])).toEqual([true, 'false']);
    await page.keyboard.press(' ');
    await page.waitForFunction(() => document.querySelectorAll('.lz-row-cards > li').length === 21);
  });
  test('has nothing to press: the list takes the focus and the keys scroll it', async ({ expect: is }) => {
    const { page } = await open();
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['parts'].cardsOf(w['list']).show(true); (document.querySelector('.lz-row-cards') as HTMLElement).style.blockSize = '300px'; });
    const cards = page.locator('.lz-row-cards');
    await cards.focus();
    is(await cards.evaluate(one => one === document.activeElement)).toBe(true);
    await page.keyboard.press('End');
    await page.waitForFunction(() => document.querySelector('.lz-row-cards')!.scrollTop > 0);
  });
  test('is empty: it says so after the answer, not while it waits and not after a failure', async ({ expect: is }) => {
    const { page, server: at } = await open({ failing: true });
    const words = page.locator('.lz-row-cards');
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['cards'] = w['parts'].cardsOf(w['list']); w['cards'].show(true); });
    is(await words.textContent()).toBe('');
    at.isFailing = false;
    at.rows = 0;
    /* Looked at in the same step, while the question is on its way. */
    is(await get(page, `list.refresh(), cards.draw(), document.querySelector('.lz-row-cards').textContent`)).toBe('');
    await page.waitForFunction(() => document.querySelector('.lz-row-cards')!.textContent === 'No results');
  });
  test('has rows that open: the details stand in the card, and go back below the row of the table', async ({ expect: is }) => {
    const { page } = await open({ details: true });
    await page.locator('button.lz-detail-toggle').first().click();
    await page.getByText('Lines of LZ-1').waitFor();
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['cards'] = w['parts'].cardsOf(w['list'], { title: 'customer' }); w['cards'].show(true); });
    const cards = page.locator('.lz-row-cards > li');
    is(await cards.count()).toBe(20);
    is(await cards.first().getByText('Lines of LZ-1').isVisible()).toBe(true);
    /* What is typed there survives when another card opens. */
    await cards.first().getByLabel('Note').fill('Call first');
    const third = page.getByRole('button', { name: 'Details of LZ-3', exact: true });
    await third.focus();
    await page.keyboard.press('Enter');
    await cards.nth(2).getByText('Lines of LZ-3').waitFor();
    is(await cards.count()).toBe(20);
    is(await third.evaluate(one => [one === document.activeElement, one.getAttribute('aria-expanded')])).toEqual([true, 'true']);
    is(await cards.first().getByLabel('Note').inputValue()).toBe('Call first');
    const [card, inside] = await Promise.all([cards.nth(2).boundingBox(), cards.nth(2).locator('.lz-detail').boundingBox()]);
    is(inside!.width).toBeLessThan(card!.width);
    is(inside!.x).toBeGreaterThan(card!.x);
    is(await violations(page)).toEqual([]);
    await page.keyboard.press('Enter');
    await cards.nth(2).getByText('Lines of LZ-3').waitFor({ state: 'detached' });

    await get(page, 'cards.show(false)');
    await page.locator('.slick-row').getByText('Lines of LZ-1').waitFor();
    is(await page.getByLabel('Note').inputValue()).toBe('Call first');
    /* As many empty rows as the details need, and the next record right below them. */
    await is.poll(() => page.evaluate(() => {
      const [below, next] = [document.querySelector('.lz-detail')!, [...document.querySelectorAll('.slick-row')].find(row => row.textContent.includes('LZ-2'))!];
      const gap = next.getBoundingClientRect().top - below.getBoundingClientRect().bottom;
      return gap >= -1 && gap < 40;
    })).toBe(true);
  });
  test('has totals: they stand after the cards, and follow the page and the columns', async ({ expect: is }) => {
    const { page } = await open({ footer: true });
    await page.evaluate(() => {
      const w = window as unknown as Record<string, any>;
      w['parts'].showTotals(w['list'], { label: 'Total of this page', columns: { total: (sum: number) => `${sum} SAR` } });
      w['cards'] = w['parts'].cardsOf(w['list'], { title: 'customer' });
      w['cards'].show(true);
    });
    /* Firefox and Safari draw the words of a card, and tell them here, only when it is in sight. */
    const totals = async () => { await page.locator('.lz-row-cards-totals').scrollIntoViewIfNeeded(); return page.locator('.lz-row-cards-totals > div').allInnerTexts(); };
    await is.poll(totals).toEqual(['Total of this page', 'Name of total\n2100 SAR']);
    is(await page.locator('.lz-row-cards > li').last().getAttribute('class')).toContain('lz-row-cards-totals');
    await get(page, 'list.view.setPagingOptions({ page: 2 })');
    await is.poll(totals).toEqual(['Total of this page', 'Name of total\n6100 SAR']);
    is(await page.locator('.lz-row-cards-totals').count()).toBe(1);
    is(await violations(page)).toEqual([]);
  });
});

both('read in order, %s', lang => {
  test('each column of an order says its place and direction', async ({ expect: is }) => {
    const { page } = await open({ lang });
    await get(page, 'parts.readInOrder(list)');
    const name = (id: string) => page.locator(`.slick-header-column[data-id="${id}"] .slick-column-name`);
    const said = () => Promise.all(['code', 'status', 'total'].map(id => name(id).getAttribute('aria-description')));
    const w = lang === 'ar' ? { order: 'الترتيب', up: 'تصاعدي', down: 'تنازلي' } : { order: 'Order', up: 'ascending', down: 'descending' };
    await name('status').click();
    /* One column says it with `aria-sort`, and needs no more. */
    is(await said()).toEqual([null, null, null]);
    await name('total').focus();
    await page.keyboard.press('Shift+Enter');
    await is.poll(said).toEqual([null, `${w.order} 1, ${w.up}`, `${w.order} 2, ${w.up}`]);
    await page.keyboard.press('Shift+Enter');
    await is.poll(said).toEqual([null, `${w.order} 1, ${w.up}`, `${w.order} 2, ${w.down}`]);
    is(await page.locator('.slick-header-column[aria-sort]').count()).toBe(1);
    is((await page.locator('.slick-sort-indicator sub').allTextContents()).filter(Boolean)).toEqual(['1', '2']);
    is(await violations(page)).toEqual([]);
    await name('code').click();
    await is.poll(said).toEqual([null, null, null]);
  });
});

both('one title over several columns, %s', lang => {
  test('stands exactly over them, is named for screen readers, and is divided when one of them is pinned', async ({ expect: is }) => {
    const { page } = await open({ lang });
    await page.evaluate(() => {
      const { slickGrid } = (window as unknown as Record<string, any>)['list'];
      slickGrid.setColumns(slickGrid.getColumns().map((column: { id: string }) => ({ ...column, headerGroups: ['customer', 'status'].includes(column.id) ? [{ name: 'Deal' }] : [] })));
    });
    const titles = page.locator('.slick-header-group:not(.slick-header-group-empty)');
    const edges = () => page.evaluate(() => {
      const of = (selector: string) => { const { left, right } = document.querySelector(selector)!.getBoundingClientRect(); return [left, right]; };
      const [title, first, last] = [of('.slick-header-group:not(.slick-header-group-empty)'), of('.slick-header-column[data-id="customer"]'), of('.slick-header-column[data-id="status"]')];
      return [Math.abs(title[0]! - Math.min(first[0]!, last[0]!)) < 1, Math.abs(title[1]! - Math.max(first[1]!, last[1]!)) < 1];
    });
    is(await titles.allTextContents()).toEqual(['Deal']);
    is(await edges()).toEqual([true, true]);
    is(await page.getByRole('columnheader', { name: 'Deal' }).getAttribute('aria-colindex')).toBe('2');
    is(await page.locator('.slick-header-columns[role="row"]').first().getAttribute('aria-rowindex')).toBe('2');
    is(await violations(page)).toEqual([]);
    await arrange(page, [['code', true, true], ['customer', true, true], ['status'], ['total']]);
    await is.poll(() => titles.allTextContents()).toEqual(['Deal', 'Deal']);
  });
});

describe.concurrent('rows of a list that is scrolled', () => {
  test('fill the box again in the same moment when a change of theme makes it taller or lower', async ({ expect: is }) => {
    /* The framework measures a moment later. Until then a strip without rows stood at the lower edge. */
    const { page } = await open();
    const gaps = await page.evaluate(async () => {
      const [box, rows] = ['.slick-container', '.slick-viewport.sg-main.sg-body'].map(one => document.querySelector<HTMLElement>(one)!) as [HTMLElement, HTMLElement];
      const gap = () => Math.round(rows.getBoundingClientRect().bottom - box.getBoundingClientRect().bottom);
      const found = [gap()];
      document.head.insertAdjacentHTML('beforeend', '<style>[data-lz-theme="azure-classic"] [data-at="grid"] { block-size: 560px !important } [data-lz-theme="azure-dark"] [data-at="grid"] { block-size: 480px !important }</style>');
      for (const theme of ['azure-classic', 'azure-dark']) {
        document.documentElement.dataset['lzTheme'] = theme;
        await new Promise(requestAnimationFrame);
        await new Promise(requestAnimationFrame);
        found.push(gap());
      }
      return found;
    });
    is(gaps).toEqual([gaps[0], gaps[0], gaps[0]]);
  });
  test('and the title above them has its new height at once, also for people who ask for less motion', async ({ expect: is }) => {
    /* The framework gives every element a transition of 1 ms for them. The rows were measured before the title had its height. */
    const { page } = await open({ less: true });
    is(await page.evaluate(() => {
      const title = document.querySelector('.grid-title')!;
      title.insertAdjacentHTML('beforeend', '<svg style="inline-size: 1em; block-size: 20px"></svg>');
      const picture = title.lastElementChild as SVGElement;
      picture.getBoundingClientRect();
      picture.style.blockSize = '60px';
      return [picture.getBoundingClientRect().height, matchMedia('(prefers-reduced-motion: reduce)').matches];
    })).toEqual([60, true]);
  });

  test('stand in the page as they are seen, and the focus stays where it is', async ({ expect: is }) => {
    const { page } = await open({ keys: true });
    await get(page, 'parts.readInOrder(list)');
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['list'].view.setPagingOptions({ rowsPerPage: 60 }); });
    await page.waitForFunction(() => (window as unknown as Record<string, any>)['list'].view.getLength() === 60);
    const rows = () => page.evaluate(() => [...document.querySelectorAll<HTMLElement>('.slick-viewport.sg-main.sg-body .slick-row')].map(row => Number(row.dataset['row'])));
    const isInOrder = async () => { const now = await rows(); return now.length > 5 && now.every((row, at) => !at || now[at - 1]! < row); };
    await get(page, 'list.slickGrid.scrollRowIntoView(59)');
    await page.waitForSelector('.slick-row[data-row="59"]');
    await page.evaluate(() => { const { slickGrid } = (window as unknown as Record<string, any>)['list']; slickGrid.setActiveCell(55, 0); slickGrid.getActiveCellNode().focus(); });
    /* A little up: rows come in above the one with the focus. */
    const got = await page.evaluate(async () => {
      const { slickGrid } = (window as unknown as Record<string, any>)['list'];
      const first = () => Math.min(...[...document.querySelectorAll<HTMLElement>('.slick-row')].map(row => Number(row.dataset['row'])));
      const before = first();
      let lost = 0;
      slickGrid.getActiveCellNode().addEventListener('blur', () => { lost += 1; });
      (window as unknown as Record<string, any>)['lost'] = () => lost;
      slickGrid.scrollRowIntoView(before - 1);
      document.querySelector('.slick-viewport.sg-main.sg-body')!.scrollTop -= 60;
      await new Promise(done => { setTimeout(done, 150); });
      return first() < before;
    });
    is(got).toBe(true);
    await is.poll(isInOrder).toBe(true);
    is(await get(page, 'lost()')).toBe(0);
    is(await page.evaluate(() => document.activeElement!.textContent)).toBe('LZ-56');
  });
});

describe.concurrent('a list for one row', () => {
  test('exactly one row is chosen, with the pointer and with the keys', async ({ expect: is }) => {
    const { page } = await open({ keys: true });
    await page.evaluate(() => {
      const w = window as unknown as Record<string, any>;
      w['list'].slickGrid.setOptions({ multiSelect: false });
      w['list'].slickGrid.setSelectionModel(new w['Slick'].RowSelectionModel());
    });
    const chosen = () => get(page, 'list.slickGrid.getSelectedRows()');
    const cell = (row: number) => page.locator(`.slick-row[data-row="${row}"] .slick-cell`).nth(1);
    await cell(1).click();
    is(await chosen()).toEqual([1]);
    await cell(4).click({ modifiers: ['ControlOrMeta'] });
    is(await chosen()).toEqual([4]);
    await cell(6).click({ modifiers: ['Shift'] });
    is(await chosen()).toEqual([6]);
    await page.keyboard.press('ArrowDown');
    is(await chosen()).toEqual([7]);
    await is.poll(() => page.locator('.slick-row[aria-selected="true"]').evaluateAll(all => all.map(row => row.getAttribute('data-row')))).toEqual(['7']);
    is(await page.locator('[aria-multiselectable="true"]').count()).toBe(0);
  });
});

both('rows that open, %s', lang => {
  const w = W[lang];
  const toggle = (page: Page, id: number) => page.getByRole('button', { name: `${w.details} LZ-${id}`, exact: true });
  const detail = (page: Page, id: number) => page.getByRole('group', { name: `${w.details} LZ-${id}`, exact: true });

  test('load what they show when they are opened, once, and stay open after a refresh', async ({ expect: is }) => {
    const { page } = await open({ lang, details: true });
    is(await get(page, 'loads')).toEqual([]);
    is(await toggle(page, 2).count()).toBe(0);
    await page.evaluate(() => { const win = window as unknown as Record<string, any>; win['wait'] = new Promise(done => { win['go'] = done; }); });
    await toggle(page, 1).focus();
    await page.keyboard.press('Enter');
    is(await toggle(page, 1).getAttribute('aria-expanded')).toBe('true');
    is(await detail(page, 1).innerText()).toBe(w.loading);
    is(await detail(page, 1).getAttribute('aria-busy')).toBe('true');
    await get(page, 'go()');
    await detail(page, 1).getByText('Lines of LZ-1').waitFor();
    is(await page.evaluate(() => document.activeElement?.className)).toBe('lz-detail-toggle');

    /* It has its room: the next record stands below it. */
    await page.waitForFunction(() => { const [box, next] = [document.querySelector('.lz-detail')!, [...document.querySelectorAll('.slick-row')].find(row => row.textContent.includes('LZ-2') && !row.className.includes('lz-detail-part'))!]; return next && Math.abs(next.getBoundingClientRect().top - box.getBoundingClientRect().bottom) < 40 && next.getBoundingClientRect().top >= box.getBoundingClientRect().bottom - 1; });
    const [inner, outer] = [(await detail(page, 1).boundingBox())!, (await page.locator('.slick-viewport.sg-body:visible').first().boundingBox())!];
    is(Math.abs(inner.x - outer.x) + Math.abs(inner.width - outer.width)).toBeLessThan(20);
    is(await violations(page)).toEqual([]);

    /* Typing in it is no matter of the grid, and what was typed stays while the list scrolls. */
    await detail(page, 1).getByRole('textbox').fill('abc');
    await page.mouse.move(outer.x + 200, outer.y + 200);
    /* How far one turn of the wheel goes is a matter of the browser. */
    const turn = async (by: number) => { await page.mouse.wheel(0, by); return page.locator('.lz-detail').count(); };
    await is.poll(() => turn(700)).toBe(0);
    await is.poll(() => turn(-900)).toBe(1);
    await detail(page, 1).waitFor();
    is(await detail(page, 1).getByRole('textbox').inputValue()).toBe('abc');
    is(await get(page, 'loads')).toEqual([1]);

    await get(page, 'list.refresh()');
    await page.waitForFunction(() => (window as unknown as { loads: number[] }).loads.length === 2);
    await detail(page, 1).getByText('Lines of LZ-1').waitFor();
    is(await toggle(page, 1).getAttribute('aria-expanded')).toBe('true');

    await toggle(page, 1).click();
    is(await detail(page, 1).count()).toBe(0);
    is(await get(page, 'list.view.getItems().length')).toBe(20);
  });

  test('say when it failed, and try again', async ({ expect: is }) => {
    const { page } = await open({ lang, details: true });
    await get(page, 'refuse = true');
    await toggle(page, 3).click();
    await detail(page, 3).getByRole('alert').waitFor();
    await get(page, 'refuse = false');
    await detail(page, 3).getByRole('button', { name: w.again }).click();
    await detail(page, 3).getByText('Lines of LZ-3').waitFor();
    is(await page.evaluate(() => document.activeElement?.className)).toBe('lz-detail');
    /* Two at once, and all closed together. */
    await toggle(page, 1).click();
    await detail(page, 1).getByText('Lines of LZ-1').waitFor();
    is(await get(page, '[...rows.keys]')).toEqual(['3', '1']);
    await get(page, 'rows.closeAll()');
    is(await page.locator('.lz-detail').count()).toBe(0);
    is(await get(page, 'list.view.getItems().length')).toBe(20);
  });

  test('beside pinned columns and between chosen rows', async ({ expect: is }) => {
    const { page } = await open({ lang, details: true, chosen: true });
    await arrange(page, [['code', true, true], ['customer'], ['status'], ['total']]);
    await get(page, 'rows.adapt()');
    await toggle(page, 1).click();
    await detail(page, 1).getByText('Lines of LZ-1').waitFor();
    const box = (await detail(page, 1).boundingBox())!;
    const pinned = (await page.locator('.slick-header-column', { hasText: 'code' }).boundingBox())!;
    if (lang === 'ar') is(box.x + box.width).toBeLessThanOrEqual(pinned.x + 2);
    else is(box.x).toBeGreaterThanOrEqual(pinned.x + pinned.width - 2);
    is(await violations(page)).toEqual([]);
  });
});

both('totals, %s', lang => {
  test('say what they cover, follow the pages and the columns, and an open row is not added up twice', async ({ expect: is }) => {
    const { page } = await open({ lang, footer: true, details: true });
    const footer = () => page.locator('.slick-footerrow-column:visible').evaluateAll(all => all.map(one => one.textContent.trim()).filter(Boolean));
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['again'] = w['parts'].showTotals(w['list'], { label: 'Total of this page', columns: { total: (sum: number) => `${sum} SAR` } }); });
    await page.waitForFunction(() => document.querySelector('.slick-footerrow')!.parentElement!.textContent.includes('SAR'));
    is(await footer()).toEqual(['Total of this page', '2100 SAR']);
    await page.locator('button.lz-detail-toggle').first().click();
    await page.getByText('Lines of LZ-1').waitFor();
    await get(page, 'again()');
    is(await footer()).toEqual(['Total of this page', '2100 SAR']);

    await get(page, 'list.view.setPagingOptions({ page: 2 })');
    await page.waitForFunction(() => document.body.textContent.includes('6100 SAR'));
    /* The label stands under the first column that has no total. */
    await arrange(page, [['total'], ['code'], ['customer', false], ['status']]);
    await page.waitForFunction(() => document.querySelector('.slick-footerrow-column')!.textContent.includes('6100 SAR'));
    is(await footer()).toEqual(['6100 SAR', 'Total of this page']);
    is(await violations(page)).toEqual([]);
  });

  test('of all results come from the server, and a late answer of an older search does not count', async ({ expect: is }) => {
    const { page } = await open({ lang, footer: true });
    await page.evaluate(() => {
      const w = window as unknown as Record<string, any>;
      w['answers'] = [];
      w['again'] = w['parts'].showTotals(w['list'], { label: 'Total of all results', columns: { total: String }, read: () => new Promise((done, fail) => { w['answers'].push({ done, fail }); }) });
      w['again']();
      w['answers'][1].done({ total: 18300 });
      w['answers'][0].done({ total: 5 });
    });
    await page.getByText('18300').waitFor();
    is(await page.locator('.slick-footerrow-column strong:visible').allInnerTexts()).toEqual(['18300']);
    /* It fails: no number is better than an old one. */
    await get(page, 'again(), answers[2].fail(new Error())');
    await page.getByText('18300').waitFor({ state: 'hidden' });
  });

  test('are reached with the arrow down from the last row, and left with the arrow up', async ({ expect: is }) => {
    const { page } = await open({ lang, footer: true, keys: true });
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['parts'].showTotals(w['list'], { label: 'Total of this page', columns: { total: String } }); w['parts'].reachTotals(w['list']); });
    await page.locator('.slick-footerrow-column strong:visible').waitFor();
    const at = () => page.evaluate(() => { const one = document.activeElement!; return [one.closest('.slick-footerrow') ? 'total' : one.closest('.slick-row')?.getAttribute('data-row'), one.textContent.trim()]; });
    await page.evaluate(() => { const { slickGrid } = (window as unknown as Record<string, any>)['list']; slickGrid.scrollRowIntoView(18); slickGrid.setActiveCell(18, 2); slickGrid.getActiveCellNode().focus(); });
    await page.keyboard.press('ArrowDown');
    is(await at()).toEqual(['19', 'New']);
    await page.keyboard.press('ArrowDown');
    is(await at()).toEqual(['total', '']);
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    is(await at()).toEqual(['total', '2100']);
    is(await page.evaluate(() => { const box = document.activeElement!.getBoundingClientRect(); const list = document.querySelector('[data-at="grid"]')!.getBoundingClientRect(); return box.left >= list.left - 1 && box.right <= list.right + 1; })).toBe(true);
    is(await violations(page)).toEqual([]);
    /* There is nothing further on this side. */
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    is(await at()).toEqual(['total', '2100']);
    await page.keyboard.press('ArrowUp');
    is(await at()).toEqual(['19', '200']);
  });

  test('can be an average, a count, the smallest, the largest or an own formula, and the choice is kept', async ({ expect: is }) => {
    const summaries = (page: Page, read = false) => page.evaluate(fromServer => {
      const w = window as unknown as Record<string, any>;
      const { parts, list } = w;
      parts.showSummaries(list, {
        label: 'This page', choose: (column: string) => `Number of ${column}`, chosen: list.wantedSummaries, onChoose: (next: object) => list.keepSummaries(next),
        columns: {
          code: { count: { name: 'Count', of: 'count' } },
          total: {
            sum: { name: 'Sum', of: 'sum' }, average: { name: 'Average', of: 'average' }, min: { name: 'Smallest', of: 'min' }, max: { name: 'Largest', of: 'max' },
            own: { name: 'Average with tax', of: (figure: any) => figure('sum', 'total') * 1.15 / figure('count', 'code'), format: (value: number) => value.toFixed(2) },
          },
        },
        ...(fromServer ? { read: async () => ({ total: { sum: 18300, average: 305, min: null } }) } : {}),
      });
      parts.reachTotals(list);
    }, read);
    const { page } = await open({ lang, footer: true, keys: true, details: true });
    await summaries(page);
    const choice = page.locator('.slick-footerrow-column select');
    await choice.waitFor();
    /* The arrow scrolls nothing away, and what is open below a row is not counted. */
    await page.locator('button.lz-detail-toggle').first().click();
    await page.getByText('Lines of LZ-1').waitFor();
    const footer = () => page.locator('.lz-summary').evaluateAll(all => all.map(one => [one.querySelector('select')?.selectedOptions[0]!.text ?? '', one.querySelector('strong')!.textContent, one.childElementCount]));
    is(await footer()).toEqual([['', '20', 2], ['Sum', '2100', 2]]);
    is(await choice.getAttribute('aria-label')).toBe('Number of Name of total');
    const seen: unknown[] = [];
    for (const key of ['average', 'min', 'max', 'own']) { await choice.selectOption(key); seen.push(await page.locator('.lz-summary strong').last().textContent()); }
    is(seen).toEqual(['105', '10', '200', '120.75']);
    await page.evaluate(() => { dispatchEvent(new Event('beforeprint')); });
    is(await page.locator('.lz-print-table tfoot').evaluate(foot => [foot.querySelector('select')!.selectedOptions[0]!.text, foot.querySelectorAll('strong')[1]!.textContent])).toEqual(['Average with tax', '120.75']);
    await page.evaluate(() => { dispatchEvent(new Event('afterprint')); });
    /* The arrows of the list leave those of the choice alone. */
    await choice.focus();
    await page.keyboard.press('ArrowUp');
    is([await choice.inputValue(), await page.evaluate(() => document.activeElement!.tagName)]).toEqual(['max', 'SELECT']);
    is(await violations(page)).toEqual([]);
    await get(page, 'list.view.setPagingOptions({ page: 2 })');
    await is.poll(async () => (await footer()).at(-1)).toEqual(['Largest', '400', 2]);

    const { page: next } = await open({ lang, footer: true, keys: true, content: await get<string>(page, 'kept.at(-1)') });
    await summaries(next, true);
    /* The server did not say what the largest is. Nothing is more honest than a sum in its place. */
    await next.locator('.lz-summary select').waitFor();
    is(await next.locator('.lz-summary').evaluateAll(all => all.map(one => [one.querySelector('select')?.value, one.querySelector('strong')!.textContent]))).toEqual([[undefined, '–'], ['max', '–']]);
    await next.locator('.lz-summary select').selectOption('average');
    is(await next.locator('.lz-summary strong').last().textContent()).toBe('305');
  });

  test('in the line of a group are those of its loaded rows', async ({ expect: is }) => {
    const { page } = await open({ lang });
    await page.evaluate(() => { const w = window as unknown as Record<string, any>; w['parts'].groupRows(w['list'].slickGrid, [{ field: 'status', title: (value: unknown, rows: unknown[]) => w['parts'].withTotals(`${value}: ${rows.length}`, rows, [{ name: 'Total', of: (row: { total: number }) => row.total }]) }]); });
    is((await page.locator('.slick-group').first().innerText()).replaceAll(/\s+/g, ' ')).toContain('New: 20');
    is(await page.locator('.lz-group-total').first().innerText()).toBe('Total: 2100');
  });
});

both('around the rows, %s', lang => {
  test('a right press and the menu key tell the row, and Shift leaves the menu of the browser', async ({ expect: is }) => {
    const { page } = await open({ lang, keys: true });
    await page.evaluate(() => { const win = window as unknown as Record<string, any>; win['told'] = []; win['stop'] = win['parts'].hearRowMenu(win['list'], (press: any) => { win['told'].push([press.row.id, press.at.x, press.at.y]); win['last'] = press; }); });
    const cell = page.locator('.slick-row').nth(2).locator('.slick-cell').nth(1);
    const box = (await cell.boundingBox())!;
    await cell.click({ button: 'right', position: { x: 10, y: 10 } });
    const [[id, x, y]] = await get<[number, number, number][]>(page, 'told') as [[number, number, number]];
    is([id, Math.abs(x - box.x - 10) < 2, Math.abs(y - box.y - 10) < 2]).toEqual([3, true, true]);
    await cell.click();
    await page.keyboard.press('Shift+F10');
    await cell.click({ button: 'right', modifiers: ['Shift'] });
    is(await get<unknown[]>(page, 'told.length')).toBeLessThanOrEqual(2);
    await get(page, 'document.activeElement.blur(), last.back()');
    is(await page.evaluate(() => document.activeElement?.closest('.slick-row')?.textContent)).toContain('LZ-3');
    await get(page, 'stop()');
    const before = await get<number>(page, 'told.length');
    await cell.click({ button: 'right' });
    is(await get(page, 'told.length')).toBe(before);
  });

  test('a list that could not be loaded says why, keeps its rows and tries again', async ({ expect: is }) => {
    const { page, server: at } = await open({ lang });
    await get(page, 'parts.tellProblem(list)');
    at.isFailing = true;
    await get(page, 'list.refresh()');
    const box = page.locator('.lz-grid-problem');
    await box.waitFor();
    is(await box.innerText()).toMatch(new RegExp(`${W[lang].failed}\\s+No room`));
    is(await page.locator('.slick-row').count()).toBeGreaterThan(5);
    is(await violations(page)).toEqual([]);
    at.isFailing = false;
    await box.getByRole('button', { name: W[lang].again }).click();
    await box.waitFor({ state: 'hidden' });
  });
  test('a list whose first request was on its way already says so as well', async ({ expect: is }) => {
    const { page, server: at } = await open({ lang, failing: true });
    const box = page.locator('.lz-grid-problem');
    is(await box.innerText()).toContain('No room');
    at.isFailing = false;
    await box.getByRole('button', { name: W[lang].again }).click();
    await box.waitFor({ state: 'hidden' });
    is(await page.locator('.slick-row').count()).toBeGreaterThan(5);
  });
});

both('a list with pages, %s', lang => {
  test('goes back one page when the last row of the last page is gone', async ({ expect: is }) => {
    const { page, server: at } = await open({ lang, rows: 41 });
    await get(page, 'list.view.setPagingOptions({ page: 3 })');
    await is.poll(() => page.locator('.slick-row').count()).toBe(1);
    at.rows = 40;
    await get(page, 'list.refresh()');
    await page.getByText('LZ-21', { exact: true }).waitFor();
    is(await page.locator('.slick-pg-current').inputValue()).toBe('2');
  });

  test('never shows an old answer that comes after a newer one', async ({ expect: is }) => {
    const { page, server: at } = await open({ lang });
    at.isSlow = true;
    await get(page, `list.filterBy({ q: 'old' })`);
    await is.poll(() => at.asked.at(-1)).toBe('old');
    await get(page, `list.filterBy({ q: 'new' })`);
    await page.getByText('Customer new').first().waitFor();
    await page.waitForTimeout(1200);
    is(await page.getByText('Customer old').count()).toBe(0);
    is(at.asked.slice(-2)).toEqual(['old', 'new']);
  });

  test('ten columns and 500 rows are reached with the keys, and only the list scrolls sideways', async ({ expect: is }) => {
    const { page } = await open({ lang, rows: 500, keys: true, wide: true });
    await get(page, 'list.view.setPagingOptions({ page: 1, rowsPerPage: 500 })');
    await is.poll(() => get(page, 'list.slickGrid.getDataLength()')).toBe(500);
    is(await page.locator('.slick-header.sg-main .slick-header-column').count()).toBe(10);
    await page.locator('.slick-row[role] .slick-cell').first().click();
    const at = () => get<[number, number]>(page, '(({ row, cell }) => [row, cell])(list.slickGrid.getActiveCell())');
    for (let step = 0; step < 9; step += 1) await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    is(await at()).toEqual([0, 9]);
    const box = (await page.locator('.slick-cell.active').boundingBox())!;
    const list = (await page.locator('.slick-viewport.sg-main.sg-body').boundingBox())!;
    is(box.x >= list.x - 1 && box.x + box.width <= list.x + list.width + 1).toBe(true);
    await page.keyboard.press('Home');
    is(await at()).toEqual([0, 0]);
    await page.keyboard.press('End');
    is(await at()).toEqual([0, 9]);
    await page.keyboard.press('PageDown');
    is((await at())[0]).toBeGreaterThan(5);
    await page.keyboard.press('Control+End');
    is(await at()).toEqual([499, 9]);
    is(await page.locator('.slick-cell.active').isVisible()).toBe(true);
    await page.keyboard.press('Control+Home');
    is(await at()).toEqual([0, 9]);
    is(await page.evaluate(() => document.activeElement?.classList.contains('active'))).toBe(true);
    is(await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth)).toBe(true);
  });
});
