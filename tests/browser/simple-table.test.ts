import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-GRD-02, 03, 08, 14, 15 and 22 without the admin framework. */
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
  ar: { customer: 'العميل', amount: 'المبلغ', choose: 'اختيار', all: 'اختيار كل الصفوف الظاهرة', details: 'تفاصيل', none: 'لا توجد تفاصيل', failed: 'تعذّر تحميل التفاصيل', retry: 'إعادة المحاولة', refresh: 'تحديث', cards: 'بطاقات أو جدول', product: 'منتج 1', notes: 'ملاحظات منتج 1', total: 'إجمالي هذه الصفحة', next: 'الصفحة التالية', last: 'الصفحة الأخيرة', size: 'عدد الصفوف في الصفحة', range: ['1–10 من 21', '21–21 من 21', '11–20 من 20'], remove: 'حذف آخر طلب', sorted: 'رُتبت حسب المبلغ، تصاعدي', sort: 'الترتيب', up: 'المبلغ، تصاعدي', empty: 'لا صفوف' },
  en: { customer: 'Customer', amount: 'Amount', choose: 'Select', all: 'Select all visible rows', details: 'Details of', none: 'There are no details', failed: 'The details could not be loaded', retry: 'Try again', refresh: 'Refresh', cards: 'Cards or table', product: 'Product 1', notes: 'Notes on Product 1', total: 'Total of this page', next: 'Next page', last: 'Last page', size: 'Rows per page', range: ['1–10 of 21', '21–21 of 21', '11–20 of 20'], remove: 'Delete the last order', sorted: 'Sorted by Amount, ascending', sort: 'Sort', up: 'Amount, ascending', empty: 'No rows' },
} as const;

const ids = (page: Page) => page.locator('[data-row^="10"]:not([data-row*="-"])').evaluateAll(rows => rows.map(row => Number((row as HTMLElement).dataset['row'])));
const selected = async (page: Page) => (await page.locator('[data-selected]').getAttribute('data-selected'))!.split(' ').filter(Boolean).toSorted();

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'simple-table', options = {}) => openExample(browser, server, name, lang, { viewport: { width: 1100, height: 800 }, ...options });

  test('it is a real table: a name, headings for columns and rows, and a total that says what it covers', async ({ expect }) => {
    const page = await open();
    const table = page.getByRole('table').first();
    expect(await table.locator('caption').innerText()).toBe(lang === 'ar' ? 'أحدث الطلبات' : 'Latest orders');
    expect(await table.getByRole('rowheader').first().innerText()).toBe('1001');
    expect(await table.locator('tfoot').innerText()).toContain(w.total);
    /* The start of the row is on the right in Arabic. */
    const box = async (name: string) => (await table.getByRole('columnheader', { name }).boundingBox())!.x;
    expect((await box(w.customer)) > (await box(w.amount))).toBe(lang === 'ar');
    await page.close();
  });

  test('a press on a heading sorts up, then down, then not at all, and says so', async ({ expect }) => {
    const page = await open();
    const heading = page.getByRole('columnheader', { name: w.amount });
    const usual = await ids(page);
    await heading.getByRole('button').focus();
    await page.keyboard.press('Enter');
    expect([await heading.getAttribute('aria-sort'), await ids(page)]).toEqual(['ascending', [1001, 1005, 1002, 1006, 1003, 1004]]);
    await expect.poll(() => page.locator('output.lz-sr').allInnerTexts()).toContain(w.sorted);
    await page.keyboard.press('Space');
    /* The order without an amount stays last. */
    expect([await heading.getAttribute('aria-sort'), await ids(page)]).toEqual(['descending', [1003, 1006, 1002, 1005, 1001, 1004]]);
    await page.keyboard.press('Enter');
    expect([await heading.getAttribute('aria-sort'), await ids(page)]).toEqual([null, usual]);
    await page.close();
  });

  test('rows are chosen one by one, with Shift, with the arrows, and all together but not those that cannot be', async ({ expect }) => {
    const page = await open();
    const box = (id: number) => page.getByRole('checkbox', { name: `${w.choose} ${id}` });
    await box(1001).check({ force: true });
    await box(1003).click({ modifiers: ['Shift'], force: true });
    expect(await selected(page)).toEqual(['1001', '1002', '1003']);
    await box(1002).click({ force: true });
    expect(await selected(page)).toEqual(['1001', '1003']);
    await box(1003).focus();
    await page.keyboard.press('Shift+ArrowDown');
    /* 1005 cannot be chosen, so the next box is that of 1006. */
    await page.keyboard.press('Shift+ArrowDown');
    expect(await selected(page)).toEqual(['1001', '1003', '1004', '1006']);
    const all = page.getByRole('checkbox', { name: w.all });
    expect(await all.evaluate(one => (one as HTMLInputElement).indeterminate)).toBe(true);
    await all.click({ force: true });
    expect(await selected(page)).toEqual(['1001', '1002', '1003', '1004', '1006']);
    await all.click({ force: true });
    expect(await selected(page)).toEqual([]);
    expect(await box(1005).isDisabled()).toBe(true);
    await page.close();
  });

  test('a row opens with the keys: loading, nothing there, a failure that is tried again, and a table inside', async ({ expect }) => {
    const page = await open();
    const toggle = (id: number) => page.getByRole('button', { name: `${w.details} ${id}`, exact: true });
    /* That it loads is to be seen for a moment only, so the page keeps whether it was there. */
    await page.evaluate(() => {
      new MutationObserver(() => { if (document.querySelector('.lz-table-details .lz-spin')?.checkVisibility()) document.body.dataset['wasLoading'] = ''; }).observe(document.body, { subtree: true, childList: true });
    });
    await toggle(1001).focus();
    await page.keyboard.press('Enter');
    expect(await toggle(1001).getAttribute('aria-expanded')).toBe('true');
    await page.getByText(w.none).waitFor();
    expect(await page.locator('body').getAttribute('data-was-loading')).toBe('');
    await toggle(1002).click();
    await page.getByText(w.failed).waitFor();
    await page.getByRole('button', { name: w.retry }).click();
    const inner = page.locator('[data-row="1002-1"]');
    await inner.waitFor();
    /* A row in a row. */
    await inner.getByRole('button').click();
    await page.getByText(w.notes).waitFor();
    /* A row stays open after a refresh, and one that opens again asks for nothing. */
    await page.getByRole('button', { name: w.refresh }).click();
    expect(await inner.count()).toBe(1);
    await toggle(1002).click();
    expect(await inner.count()).toBe(0);
    await toggle(1002).click();
    expect(await inner.count()).toBe(1);
    expect(await toggle(1004).count()).toBe(0);
    await page.close();
  });

  test('cards show the same rows, order and choice as the table', async ({ expect }) => {
    const page = await open();
    await page.getByRole('checkbox', { name: `${w.choose} 1002` }).check({ force: true });
    await page.getByRole('columnheader', { name: w.amount }).getByRole('button').click();
    const order = await ids(page);
    await page.getByRole('button', { name: w.cards }).click();
    expect(await page.getByRole('table').count()).toBe(0);
    expect(await ids(page)).toEqual(order);
    expect(await page.getByRole('checkbox', { name: `${w.choose} 1002` }).isChecked()).toBe(true);
    const card = page.locator('[data-row="1003"]');
    await card.getByRole('button', { name: `${w.details} 1003` }).click();
    await card.getByText(w.product).first().waitFor();
    await page.close();
  });

  test('on a phone each row is a card, the page does not scroll sideways, and the order can still be chosen', async ({ expect }) => {
    for (const width of [320, 390]) {
      const page = await open('simple-table', { viewport: { width, height: 800 } });
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(width);
      await page.getByRole('button', { name: w.sort, exact: true }).click();
      await page.getByRole('menuitemradio', { name: w.up }).click();
      expect(await ids(page)).toEqual([1001, 1005, 1002, 1006, 1003, 1004]);
      await page.close();
    }
  });

  test('the pages: the first row stays in sight with another size, and an empty last page goes back', async ({ expect }) => {
    const page = await open('simple-table-paged');
    const range = page.locator('.lz-pager output');
    expect(await range.innerText()).toBe(w.range[0]);
    expect(await page.getByRole('button', { name: w.last }).getAttribute('aria-disabled')).toBe(null);
    await page.getByRole('button', { name: w.last }).click();
    expect([await range.innerText(), (await ids(page)).length, await page.getByRole('button', { name: w.next }).getAttribute('aria-disabled')]).toEqual([w.range[1], 1, 'true']);
    await page.getByRole('button', { name: w.remove }).click();
    await expect.poll(() => range.innerText()).toBe(w.range[2]);
    await page.getByLabel(w.size).selectOption('25');
    expect((await ids(page)).length).toBe(20);
    await page.close();
  });

  test('loading, nothing there, a failure, and rows that are read again', async ({ expect }) => {
    const page = await open('simple-table-states');
    const state = (name: string) => page.locator(`[data-state="${name}"]`);
    expect(await state('loading').locator('.lz-bone').count()).toBeGreaterThan(5);
    expect(await state('empty').getByRole('heading').count()).toBe(1);
    expect(await state('error').getByRole('button', { name: w.retry }).count()).toBe(1);
    expect([await state('again').locator('tbody tr').count(), await state('again').locator('[aria-busy="true"]').count()]).toEqual([2, 1]);
    expect(await page.locator('.lz-pager output').innerText()).toBe(w.empty);
    await page.close();
  });
});

test('a wide table scrolls in its own box, with the keys too, and the first column stays in sight', async ({ expect }) => {
  const page = await openExample(browser, server, 'simple-table', 'ar', { viewport: { width: 780, height: 700 } });
  await page.addStyleTag({ content: '.lz-table { inline-size: 24rem; }' });
  const name = page.getByRole('rowheader').first();
  const before = (await name.boundingBox())!.x;
  await page.locator('.lz-table').first().focus();
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowLeft');
  await expect.poll(() => page.locator('.lz-table').first().evaluate(box => Math.abs(box.scrollLeft))).toBeGreaterThan(100);
  const after = (await name.boundingBox())!.x;
  const box = (await page.locator('.lz-table').first().boundingBox())!;
  expect(after).toBeGreaterThanOrEqual(before);
  expect(after).toBeGreaterThan(box.x + box.width / 2);
  await page.close();
});
