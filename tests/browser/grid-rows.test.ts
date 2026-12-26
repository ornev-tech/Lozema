import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* Inside the grid of the framework (IM-04.4): editing LZ-GRD-16, endless lists LZ-GRD-17, trees LZ-GRD-18. On the real grid, with a server that is played here. */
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

type Kind = 'edit' | 'endless' | 'tree' | 'tree-table';
type Lang = 'ar' | 'en';
interface Asked { Skip?: number; Take?: number; Sort?: string[] }
const TOTAL = 1050;

/** `asked` holds the requests for rows. The third one fails once when `isWeak`. */
async function open(lang: Lang, kind: Kind, isWeak = false): Promise<{ page: Page; asked: Asked[] }> {
  const url = `/rows-${lang}-${kind}-${isWeak}`;
  const html = scenes(ROOT).find(one => one.name === 'bridge-fields')!.html(lang).replace('data-part="fields"', 'data-part=""');
  const map = '<script type="importmap">{"imports":{"@lozema/core":"/src/Lozema.Core/dist/lozema-core.js"}}</script>';
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly">${map}${html}<script type="module">import * as rows from '/src/Lozema.Bridge/dist/lozema-bridge-rows.js'; window.rows = rows;</script></html>`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const asked: Asked[] = [];
  await page.route('**/Demo/Order/List', async route => {
    const request = route.request().postDataJSON() as Asked;
    asked.push(request);
    if (isWeak && asked.length === 3) return route.fulfill({ status: 500, contentType: 'application/json', body: '{"Error":{"Message":"no"}}' });
    const from = request.Skip ?? 0;
    const down = request.Sort?.[0]?.endsWith(' DESC');
    /* One record came twice, as when another one was added above it. */
    const Entities = Array.from({ length: Math.max(0, Math.min(request.Take ?? 0, TOTAL - from)) }, (_, at) => (from === 200 && at === 0 && !down ? 199 : from + at)).map(at => ({ id: down ? TOTAL - at : at + 1, code: `LZ-${at + 1}`, price: at }));
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ Entities, TotalCount: TOTAL, Skip: from, Take: request.Take }) });
  });
  await page.goto(server.url + url);
  await page.evaluate(async which => {
    await document.fonts.ready;
    const { Serenity: S, rows } = window as unknown as Record<string, any>;
    const isTree = which.startsWith('tree');
    class List extends (S.EntityGrid as new (props: object) => any) {
      getIdProperty() { return 'id'; }
      getService() { return 'Demo/Order'; }
      getInitialTitle() { return 'Products'; }
      usePager() { return false; }
      createColumns() {
        return [['code', 300], ['price', 160], ['status', 160], ['date', 160]].map(([field, width]) => ({ id: field, field, name: field, width, sortable: true }));
      }
      getSlickOptions() { return { ...super.getSlickOptions(), enableCellNavigation: which !== 'tree-table' }; }
      populateWhenVisible() { return false; }
      initialPopulate() {}
    }
    const box = document.querySelector<HTMLElement>('[data-at="grid"]')!;
    box.style.blockSize = '420px';
    const list = new List({ element: box });
    Object.assign(window, { list, sent: [], answer: null });
    if (which === 'endless') {
      rows.loadWhileScrolling(list);
      list.slickGrid.resizeCanvas();
      list.refresh();
      return;
    }
    if (isTree) Object.assign(window, { tree: new S.TreeGridMixin({ grid: list, getParentId: (item: any) => item.parent, toggleField: 'code' }) });
    if (isTree) rows.adaptTree(list);
    if (which === 'edit')
      Object.assign(window, { editing: rows.editCells(list, {
        columns: {
          code: { kind: 'text', required: true, maxLength: 10 },
          price: { kind: 'number', decimals: 2, min: 0 },
          status: { kind: 'choice', items: [{ value: 'new', text: 'New' }, { value: 'done', text: 'Done' }] },
          date: { kind: 'date' },
        },
        isLocked: (item: any) => item.id === 3,
        onSave: async (changes: any[]) => {
          const box2 = window as unknown as { sent: object[]; answer: any };
          box2.sent.push(changes.map(({ id, values }) => ({ id, values })));
          await new Promise(done => setTimeout(done, 30));
          if (typeof box2.answer === 'string') throw new Error(box2.answer);
          return box2.answer;
        },
      }) });
    const items = isTree
      ? [[1, null], [2, 1], [3, 2], [4, 1], [5, null], [6, 5]].map(([id, parent]) => ({ id, parent, code: `Group ${id}` }))
      : Array.from({ length: 40 }, (_, at) => ({ id: at + 1, code: `LZ-${at + 1}`, price: 10 + at, status: 'new', date: '2026-12-22T00:00:00' }));
    list.view.setSortingLocal?.(true);
    list.view.addData({ Entities: items, TotalCount: items.length, Skip: 0, Take: 0 });
    list.slickGrid.resizeCanvas();
  }, kind);
  await page.waitForFunction(() => document.querySelector('.slick-row[role]'));
  return { page, asked };
}
const cell = (page: Page, row: number, column: number) => page.locator(`.slick-row[data-row="${row}"] .slick-cell`).nth(column);
const faults = async (page: Page) => {
  await page.evaluate(axe);
  return page.evaluate(async () => {
    const { violations } = await (window as unknown as { axe: { run: (at: string) => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run('.slick-container');
    return violations.map(one => `${one.id}: ${one.nodes[0]?.html}`);
  });
};
const words = {
  ar: { save: 'حفظ', undo: 'التراجع عن آخر تعديل', discard: 'تجاهل التعديلات', count: 'خلايا معدّلة لم تُحفظ: 2', number: 'اكتب رقمًا.', required: 'اكتب قيمة.', saved: 'حُفظت التعديلات', shown: 'المعروض 399 من 1,050', again: 'المحاولة مرة أخرى', open: 'ArrowLeft', close: 'ArrowRight' },
  en: { save: 'Save', undo: 'Undo the last change', discard: 'Discard the changes', count: 'Changed cells, not saved: 2', number: 'Enter a number.', required: 'Enter a value.', saved: 'The changes were saved', shown: '399 of 1,050 shown', again: 'Try again', open: 'ArrowRight', close: 'ArrowLeft' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const type = async (page: Page, row: number, column: number, text: string) => {
    await cell(page, row, column).click();
    await page.keyboard.press('Enter');
    await page.locator('.lz-cell-input').fill(text);
    await page.keyboard.press('Enter');
  };
  const changed = (page: Page) => page.locator('.lz-cell-changed').count();
  const sent = (page: Page) => page.evaluate(() => (window as unknown as { sent: object[] }).sent);

  test('cells are edited by key, all changes are saved at once, and only what changed is sent', async () => {
    const { page } = await open(lang, 'edit');
    await type(page, 0, 1, '١٢٫٥');
    await type(page, 1, 0, 'Desk');
    await page.locator('.lz-savebar').getByText(w.count).waitFor();
    expect(await changed(page)).toBe(2);
    expect(await faults(page)).toEqual([]);
    await page.keyboard.press('Control+s');
    await page.locator('.lz-savebar').waitFor({ state: 'detached' });
    expect(await sent(page)).toEqual([[{ id: 1, values: { price: 12.5 } }, { id: 2, values: { code: 'Desk' } }]]);
    expect(await changed(page)).toBe(0);
    expect(await cell(page, 0, 1).innerText()).toBe('12.5');
    expect(await page.locator('.s-DataGrid output.lz-sr, [data-at="grid"] output.lz-sr').first().textContent()).toBe(w.saved);
    await page.close();
  });

  test('an open cell keeps what is typed when the grid is measured again', async () => {
    const { page } = await open(lang, 'edit');
    await cell(page, 1, 0).click();
    await page.keyboard.press('Enter');
    await page.locator('.lz-cell-input').fill('Desk');
    /* As the framework does when the window changes. */
    await page.evaluate(() => {
      document.querySelector<HTMLElement>('[data-at="grid"]')!.style.blockSize = '260px';
      const { slickGrid } = (window as any).list;
      slickGrid.resizeCanvas();
      /* Its layout for a narrow window, and back. */
      for (const autoHeight of [true, false]) {
        slickGrid.setOptions({ autoHeight });
        slickGrid.resizeCanvas();
      }
    });
    expect(await page.locator('.lz-cell-input').evaluate((input: HTMLInputElement) => [input.value, input === document.activeElement])).toEqual(['Desk', true]);
    await page.keyboard.press('Enter');
    expect(await cell(page, 1, 0).innerText()).toBe('Desk');
    expect(await changed(page)).toBe(1);
    /* The grid draws its last row anew each time. */
    const last = await page.evaluate(() => {
      const { slickGrid } = (window as any).list;
      slickGrid.scrollRowIntoView(slickGrid.getDataLength() - 1);
      return slickGrid.getDataLength() - 1;
    });
    await cell(page, last, 0).dblclick();
    await page.locator('.lz-cell-input').fill('Lamp');
    await page.evaluate(() => (window as any).list.slickGrid.resizeCanvas());
    expect(await page.locator('.lz-cell-input').inputValue()).toBe('Lamp');
    await page.keyboard.press('Escape');
    await page.evaluate(() => (window as any).list.slickGrid.scrollRowIntoView(0));
    /* A row that is gone takes its open cell along. */
    await cell(page, 2, 1).click();
    await cell(page, 3, 1).dblclick();
    await page.locator('.lz-cell-input').waitFor();
    await page.evaluate(() => { const { view } = (window as any).list; view.setItems(view.getItems().slice(0, 2)); });
    await page.waitForFunction(() => document.querySelectorAll('.slick-row').length === 2);
    expect(await page.locator('.lz-cell-input').count()).toBe(0);
    await cell(page, 0, 1).dblclick();
    expect(await page.locator('.lz-cell-input').count()).toBe(1);
    await page.close();
  });

  test('a wrong value is explained and not taken, and Escape leaves the cell as it was', async () => {
    const { page } = await open(lang, 'edit');
    await type(page, 0, 1, 'many');
    await page.locator('.lz-cell-problem').getByText(w.number).waitFor();
    expect(await page.locator('.lz-cell-input').getAttribute('aria-invalid')).toBe('true');
    expect(await faults(page)).toEqual([]);
    await page.keyboard.press('Escape');
    await page.locator('.lz-cell-problem').waitFor({ state: 'hidden' });
    expect(await cell(page, 0, 1).innerText()).toBe('10');
    await type(page, 0, 0, '  ');
    await page.locator('.lz-cell-problem').getByText(w.required).waitFor();
    await page.keyboard.press('Escape');
    /* A row that this person may not change does not open. */
    await cell(page, 2, 0).click();
    await page.keyboard.press('Enter');
    expect(await page.locator('.lz-cell-input').count()).toBe(0);
    expect(await page.locator('.lz-savebar').count()).toBe(0);
    await page.close();
  });

  test('what is wrong stays told beside its cell while the list measures itself or scrolls', async () => {
    const { page } = await open(lang, 'edit');
    await type(page, 0, 1, 'many');
    const problem = page.locator('.lz-cell-problem');
    await problem.getByText(w.number).waitFor();
    const gap = () => page.evaluate(() => Math.round(document.querySelector('.lz-cell-problem')!.getBoundingClientRect().top - document.querySelector('.lz-cell-input')!.closest('.slick-cell')!.getBoundingClientRect().bottom));
    const scroll = (top: number) => page.evaluate(async to => {
      const { slickGrid: grid } = (window as any).list;
      const told = new Promise<void>(done => { grid.onScroll.subscribe(() => done()); });
      grid.getCanvasNode().closest('.slick-viewport').scrollTop = to;
      await told;
    }, top);
    const before = await gap();
    /* The grid tells of scrolling each time it measures itself, although nothing moved. */
    await page.evaluate(() => (window as any).list.slickGrid.resizeCanvas());
    expect(await problem.isVisible()).toBe(true);
    await scroll(12);
    expect(await problem.isVisible()).toBe(true);
    expect(await gap()).toBe(before);
    /* A cell out of sight has nothing beside it. The message comes back with it. */
    await scroll(300);
    expect(await problem.isVisible()).toBe(false);
    await scroll(0);
    expect(await problem.isVisible()).toBe(true);
    expect(await gap()).toBe(before);
    /* Another value has another answer. */
    await page.locator('.lz-cell-input').fill('7');
    expect(await problem.isVisible()).toBe(false);
    await page.evaluate(() => (window as any).list.slickGrid.resizeCanvas());
    expect(await problem.isVisible()).toBe(false);
    await page.close();
  });

  test('undo goes back step by step, and discard gives everything back', async () => {
    const { page } = await open(lang, 'edit');
    await type(page, 0, 1, '99');
    await type(page, 0, 1, '98');
    await page.keyboard.press('Control+z');
    expect(await cell(page, 0, 1).innerText()).toBe('99');
    await button(page, w.undo).click();
    expect(await cell(page, 0, 1).innerText()).toBe('10');
    await page.locator('.lz-savebar').waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.activeElement!.classList.contains('slick-cell'))).toBe(true);
    await cell(page, 1, 2).click();
    await page.keyboard.press('Enter');
    await page.locator('.lz-cell-input').selectOption('done');
    await page.keyboard.press('Enter');
    expect(await cell(page, 1, 2).innerText()).toBe('done');
    await button(page, w.discard).click();
    expect(await cell(page, 1, 2).innerText()).toBe('new');
    await page.close();
  });

  test('changes stay when the order changes and when saving fails, and a refused row says why', async () => {
    const { page } = await open(lang, 'edit');
    await type(page, 0, 1, '500');
    await type(page, 1, 1, '600');
    await page.evaluate(() => (window as any).list.slickGrid.setSortColumns([{ columnId: 'price', sortAsc: false }]));
    await page.evaluate(() => (window as any).list.view.sort?.((a: any, b: any) => b.price - a.price));
    expect(await changed(page)).toBe(2);
    await page.evaluate(() => { (window as any).answer = 'offline'; });
    await button(page, w.save).click();
    await page.locator('.lz-savebar').getByText('offline').waitFor();
    expect(await changed(page)).toBe(2);
    await page.evaluate(() => { (window as any).answer = [{ id: 1, field: 'price', message: 'Too high' }]; });
    await button(page, w.save).click();
    await page.locator('.lz-savebar').getByText('Too high').waitFor();
    expect(await changed(page)).toBe(1);
    await page.locator('.lz-cell-wrong').click();
    await page.locator('.lz-cell-problem').getByText('Too high').waitFor();
    await page.close();
  });

  test('a long list loads while it is scrolled, tells its whole size, and asks for each part once', async () => {
    const { page, asked } = await open(lang, 'endless');
    expect(await page.locator('.slick-container').getAttribute('aria-rowcount')).toBe(String(TOTAL + 1));
    expect(asked.map(one => [one.Skip ?? 0, one.Take])).toEqual([[0, 200]]);
    const scroll = (row: number) => page.evaluate(to => (window as any).list.slickGrid.scrollRowIntoView(to), row);
    await scroll(190);
    /* A record that came twice stands there once. */
    await page.locator('.lz-grid-more').getByText(w.shown).waitFor();
    expect(asked.map(one => one.Skip ?? 0)).toEqual([0, 200]);
    expect(await page.locator('.slick-container').getAttribute('aria-rowcount')).toBe(String(TOTAL + 1));
    expect(await page.evaluate(() => (window as any).list.slickGrid.getViewport().top)).toBeGreaterThan(150);
    /* A new order starts again at the top. */
    await page.locator('.slick-column-name').first().click();
    await page.waitForFunction(() => (window as any).list.view.getItems().length === 200);
    expect(asked.at(-1)!.Skip ?? 0).toBe(0);
    expect(await faults(page)).toEqual([]);
    await page.close();
  });

  test('when the next rows fail, the ones that are there stay, and a button asks again', async () => {
    const { page, asked } = await open(lang, 'endless', true);
    const scroll = (row: number) => page.evaluate(to => (window as any).list.slickGrid.scrollRowIntoView(to), row);
    await scroll(195);
    await page.locator('.lz-grid-more').getByText(w.shown).waitFor();
    await scroll(395);
    await button(page, w.again).waitFor();
    expect(await page.evaluate(() => (window as any).list.view.getItems().length)).toBe(399);
    await scroll(300);
    expect(asked).toHaveLength(3);
    await button(page, w.again).click();
    await page.waitForFunction(() => (window as any).list.view.getItems().length === 599);
    expect(asked.at(-1)!.Skip).toBe(400);
    await page.close();
  });

  test('a tree is opened and closed with the arrows, and each row tells its level', async () => {
    const { page } = await open(lang, 'tree');
    const row = (at: number) => page.locator(`.slick-row[data-row="${at}"]`);
    expect(await page.locator('.slick-row').evaluateAll(all => all.map(one => `${one.getAttribute('aria-level')} ${one.getAttribute('aria-expanded')}`))).toEqual(['1 true', '2 true', '3 null', '2 null', '1 true', '2 null']);
    await cell(page, 2, 0).click();
    /* Out to the parent, close it, out again. */
    await page.keyboard.press(w.close);
    await page.waitForFunction(() => document.activeElement!.closest('.slick-row')?.getAttribute('data-row') === '1');
    await page.keyboard.press(w.close);
    await page.waitForFunction(() => document.querySelectorAll('.slick-row').length === 5);
    expect(await row(1).getAttribute('aria-expanded')).toBe('false');
    expect(await page.evaluate(() => document.activeElement!.closest('.slick-row')?.getAttribute('data-row'))).toBe('1');
    await page.keyboard.press(w.open);
    await page.waitForFunction(() => document.querySelectorAll('.slick-row').length === 6);
    /* An open branch lets the arrow go on to the next cell. */
    await page.keyboard.press(w.open);
    expect(await page.evaluate(() => document.activeElement === document.querySelectorAll('.slick-row[data-row="1"] .slick-cell')[1])).toBe(true);
    expect(await faults(page)).toEqual([]);
    await page.close();
  });

  test('in a plain table the mark of a branch is a button', async () => {
    const { page } = await open(lang, 'tree-table');
    const mark = page.getByRole('button', { name: 'Group 1' });
    expect(await mark.getAttribute('aria-expanded')).toBe('true');
    await mark.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelectorAll('.slick-row').length === 3);
    expect(await mark.evaluate(element => element === document.activeElement && element.getAttribute('aria-expanded'))).toBe('false');
    expect(await faults(page)).toEqual([]);
    await page.close();
  });
});
