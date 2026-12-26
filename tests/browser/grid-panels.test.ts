import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-GRD-08 to 11, 20 and 22: what a person does with a list as a whole, without the admin framework. */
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
  ar: { columns: 'الأعمدة', name: 'المنتج', code: 'الرمز', price: 'السعر', stock: 'المخزون', later: 'تأخير الرمز', earlier: 'تقديم الرمز', pin: 'تثبيت السعر في البداية', pinEnd: 'تثبيت السعر في النهاية', wider: 'توسيع الرمز', usual: 'الأعمدة الأصلية', moved: 'الرمز: المكان 3 من 4', width: 'عرض الرمز: 180 بكسل', onPage: 'المحدد في هذه الصفحة: 2', onAll: 'كل النتائج محددة: 42', all: 'تحديد كل النتائج (42)', none: 'إلغاء التحديد', hide: 'إخفاء من المتجر', reason: 'رف خشبي: عليه طلبات مفتوحة.', refused: 'لم يتم ذلك في 1', done: 'تم 1 من 2', cards: 'بطاقات', export: 'تصدير', list: 'تصدير القائمة', chosen: 'الصفوف المحددة (0)', page: 'هذه الصفحة (5)', pick: 'اختيار الأعمدة', every: 'تحديد الكل', need: 'اختر عمودًا واحدًا على الأقل.', totals: 'صف بالإجماليات في النهاية', failed: 'الخادم لا يرد.', most: '20,000', menu: 'إجراءات كرسي قابل للطي', remove: 'حذف', chair: 'كرسي قابل للطي' },
  en: { columns: 'Columns', name: 'Product', code: 'Code', price: 'Price', stock: 'Stock', later: 'Move Code later', earlier: 'Move Code earlier', pin: 'Pin Price to the start', pinEnd: 'Pin Price to the end', wider: 'Make Code wider', usual: 'Usual columns', moved: 'Code: place 3 of 4', width: 'Width of Code: 180 pixels', onPage: 'Selected on this page: 2', onAll: 'All results are selected: 42', all: 'Select all results (42)', none: 'Clear the selection', hide: 'Hide from the shop', reason: 'Wooden shelf: It has open orders.', refused: 'Not done for 1', done: '1 of 2 done', cards: 'Cards', export: 'Export', list: 'Export the list', chosen: 'Selected rows (0)', page: 'This page (5)', pick: 'Choose columns', every: 'Select all', need: 'Choose at least one column.', totals: 'A row with totals at the end', failed: 'The server does not answer.', most: '20,000', menu: 'Actions of Folding chair', remove: 'Delete', chair: 'Folding chair' },
} as const;

const columnsOf = async (page: Page) => (await page.locator('[data-columns]').getAttribute('data-columns'))!;
const headings = (page: Page) => page.getByRole('columnheader').allInnerTexts().then(all => all.map(one => one.trim()).filter(Boolean));
const choose = async (page: Page, ...rows: number[]) => { for (const row of rows) await page.locator('tbody [data-choose]').nth(row).check({ force: true }); };

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'grid-panels', options = {}) => openExample(browser, server, name, lang, { viewport: { width: 1100, height: 800 }, ...options });

  test('columns are shown, hidden and moved with the keyboard alone, and the focus stays with the column', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.columns, exact: true }).press('Enter');
    const box = page.getByRole('checkbox', { name: w.code, exact: true });
    await box.focus();
    await page.keyboard.press('ArrowDown');
    expect(await columnsOf(page)).toBe('name price code stock-');
    await expect.poll(() => page.locator('output.lz-sr').allInnerTexts()).toContain(w.moved);
    await expect.poll(() => box.evaluate(one => one === document.activeElement)).toBe(true);
    await page.keyboard.press('Space');
    expect(await columnsOf(page)).toBe('name price code- stock-');
    expect((await headings(page)).join()).not.toContain(w.code);
    /* The name of the record cannot be hidden. */
    await page.getByRole('checkbox', { name: w.name, exact: true }).press('Space');
    expect([await columnsOf(page), await page.getByRole('checkbox', { name: w.name, exact: true }).isChecked()]).toEqual(['name price code- stock-', true]);
    await page.close();
  });

  test('each column has named buttons to move, pin and size it, and the usual look comes back with one press', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.columns, exact: true }).click();
    await page.getByRole('button', { name: w.later }).click();
    await page.getByRole('button', { name: w.pin }).click();
    expect(await columnsOf(page)).toBe('price+ name code stock-');
    /* What is pinned stands first, and the first of the others cannot go before it. */
    expect(await page.getByRole('button', { name: w.pin }).getAttribute('aria-pressed')).toBe('true');
    const earlier = page.getByRole('button', { name: w.earlier });
    await earlier.press('Enter');
    expect(await earlier.getAttribute('aria-disabled')).toBe('true');
    await earlier.press('Enter');
    expect(await columnsOf(page)).toBe('price+ code name stock-');
    /* One of the two ends at a time, and a second press lets it go. */
    await page.getByRole('button', { name: w.pinEnd }).click();
    expect([await columnsOf(page), await page.getByRole('button', { name: w.pin }).getAttribute('aria-pressed')]).toEqual(['code name stock- price>', 'false']);
    await page.getByRole('button', { name: w.pinEnd }).click();
    expect(await columnsOf(page)).toBe('code name stock- price');
    await page.getByRole('button', { name: w.wider }).click();
    await expect.poll(() => page.locator('output.lz-sr').allInnerTexts()).toContain(w.width);
    await page.getByRole('button', { name: w.usual }).click();
    expect([await columnsOf(page), await page.locator('[data-widths]').getAttribute('data-widths')]).toEqual(['name code price stock-', '{}']);
    await page.close();
  });

  test('the bar says whether the page or all results are chosen, takes no focus, and Escape in it clears', async ({ expect }) => {
    const page = await open();
    await choose(page, 0, 1);
    const bar = page.locator('.lz-chosen');
    expect(await bar.locator('output').innerText()).toBe(w.onPage);
    expect(await page.evaluate(() => document.activeElement?.matches('[data-choose]'))).toBe(true);
    await bar.getByRole('button', { name: w.all }).click();
    expect(await bar.locator('output').innerText()).toBe(w.onAll);
    expect(await bar.getByRole('button', { name: w.all }).count()).toBe(0);
    await bar.getByRole('button', { name: w.hide }).focus();
    await page.keyboard.press('Escape');
    expect([await bar.isVisible(), await page.locator('tbody [data-choose]:checked').count()]).toEqual([false, 0]);
    await page.close();
  });

  test('an action shows how far it is, and names each record that was refused with the reason', async ({ expect }) => {
    const page = await open();
    await choose(page, 0, 2);
    /* Each step stands for a moment only, so the page keeps what the bar said and whether the action could be pressed then. */
    await page.locator('.lz-chosen').evaluate((bar, hide) => {
      const steps: Record<string, boolean> = {};
      Object.assign(window, { steps });
      new MutationObserver(() => {
        const canPress = [...bar.querySelectorAll('button')].some(one => one.textContent.trim() === hide);
        for (const one of bar.querySelectorAll('*')) if (!one.childElementCount && one.textContent) steps[one.textContent.trim()] = canPress;
      }).observe(bar, { subtree: true, childList: true, characterData: true });
    }, w.hide);
    await page.getByRole('button', { name: w.hide }).click();
    const problem = page.locator('.lz-callout[role=alert]');
    await problem.waitFor();
    expect(await page.evaluate(() => (window as unknown as { steps: Record<string, boolean> }).steps)).toMatchObject({ [w.done]: false });
    expect(await problem.innerText()).toContain(w.refused);
    expect(await problem.getByRole('listitem').allInnerTexts()).toEqual([w.reason]);
    await page.close();
  });

  test('chosen rows stay chosen when the list turns into cards', async ({ expect }) => {
    const page = await open();
    await choose(page, 0, 1);
    await page.getByRole('radio', { name: w.cards }).check({ force: true });
    expect([await page.getByRole('table').count(), await page.locator('[data-choose]:checked').count()]).toEqual([0, 2]);
    await page.close();
  });

  test('a file is asked for with its rows, columns, type and totals; a failure is told and keeps the choices', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.export }).click();
    const dialog = page.getByRole('dialog', { name: w.list });
    expect(await dialog.getByRole('radio', { name: w.chosen }).isDisabled()).toBe(true);
    await dialog.getByRole('radio', { name: w.page }).check();
    await dialog.getByRole('radio', { name: w.pick }).check();
    const all = dialog.getByRole('checkbox', { name: w.every });
    await all.click();
    await all.click();
    const send = dialog.getByRole('button', { name: w.export });
    await send.click();
    expect(await dialog.getByText(w.need).isVisible()).toBe(true);
    await dialog.getByRole('checkbox', { name: w.stock }).check();
    await dialog.getByRole('checkbox', { name: w.name }).check();
    await dialog.getByRole('checkbox', { name: w.totals }).check();
    await dialog.getByRole('radio', { name: 'CSV' }).check();
    await send.click();
    await dialog.getByRole('alert').getByText(w.failed).waitFor();
    expect(await dialog.getByRole('checkbox', { name: w.stock }).isChecked()).toBe(true);
    await dialog.getByRole('radio', { name: 'Excel' }).check();
    await send.click();
    await dialog.waitFor({ state: 'detached' });
    expect(JSON.parse((await page.locator('[data-made]').getAttribute('data-made'))!)).toEqual({ rows: 'page', columns: ['name', 'stock'], format: 'xlsx', hasTotals: true });
    await page.close();
  });

  test('a cancelled file is not made', async ({ expect }) => {
    const page = await open();
    /* The clock of the page stands still, so that the file cannot be ready before Escape, however slow the machine is. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    const made = () => page.locator('[data-made]').getAttribute('data-made');
    const ask = async () => {
      await page.getByRole('button', { name: w.export }).click();
      await page.getByRole('dialog').getByRole('button', { name: w.export }).click();
    };
    await ask();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.clock.runFor(1000);
    expect(await made()).toBe('');
    /* The same time is enough for one that nobody cancels. */
    await ask();
    await page.clock.runFor(1000);
    await expect.poll(made).toContain('xlsx');
    await page.close();
  });

  test('more rows than a file holds are refused before anything is sent', async ({ expect }) => {
    const page = await open('grid-panels-export');
    expect(await page.getByRole('dialog').innerText()).toContain(w.most);
    expect(await page.getByRole('dialog').getByRole('button', { name: w.export }).getAttribute('aria-disabled')).toBe('true');
    await page.close();
  });

  test('a right press on a row opens its actions there, and the arrows and Escape work in it', async ({ expect }) => {
    const page = await open();
    const row = page.locator('tbody tr').nth(1);
    const { x, y } = (await row.boundingBox())!;
    await page.mouse.click(x + 300, y + 12, { button: 'right' });
    const menu = page.getByRole('menu', { name: w.menu });
    const box = (await menu.boundingBox())!;
    /* Its corner is where the pointer was. */
    expect(Math.min(Math.abs(box.x - x - 300), Math.abs(box.x + box.width - x - 300))).toBeLessThan(12);
    await page.keyboard.press('Escape');
    expect(await menu.count()).toBe(0);
    await page.mouse.click(x + 300, y + 12, { button: 'right' });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await expect.poll(() => page.getByText(w.chair).count()).toBe(0);
    await page.close();
  });
});
