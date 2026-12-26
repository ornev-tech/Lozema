import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open } from './app.ts';
import { check } from './check.ts';

/* The tree of categories: read once, then searched, sorted, opened and closed in the page. Other tests add categories too, so this one looks only at its own. */
const W = {
  ar: { add: 'إضافة فئة', arabic: 'الاسم بالعربية', within: 'ضمن فئة', save: 'حفظ', closeAll: 'إغلاق الكل', openAll: 'فتح الكل', none: 'لا توجد نتائج' },
  en: { add: 'Add category', arabic: 'Name in Arabic', within: 'Within category', save: 'Save', closeAll: 'Close all', openAll: 'Open all', none: 'No results' },
};
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const errorsOf = (page: Page) => { const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); return errors; };
const rowOf = (page: Page, name: string) => page.locator('.slick-row').filter({ has: page.getByRole('button', { name, exact: true }) });
/** The other tests add categories too, so the list can be longer than its box, and then only the rows in sight are in the page. */
const bring = (page: Page, name: string) => expect.poll(async () => {
  if (await rowOf(page, name).count()) return true;
  await page.evaluate(() => {
    const box = document.querySelector('.slick-row')!.closest('.slick-viewport')!;
    box.scrollTop = box.scrollTop + box.clientHeight >= box.scrollHeight - 1 ? 0 : box.scrollTop + box.clientHeight / 2;
  });
  return false;
}, { timeout: 15_000 }).toBe(true);
/* In the order that is seen: the grid keeps a row that stays in its place, and adds the others after it. */
const inOrder = (page: Page, part: string) => page.locator('.slick-row').evaluateAll((rows, one) => (rows as HTMLElement[]).toSorted((a, b) => Number(a.dataset['row']) - Number(b.dataset['row'])).map(row => row.querySelector<HTMLElement>(one)!.innerText), part);
const names = (page: Page) => inOrder(page, '.host-open');
const create = async (page: Page, name: string, parent?: number) => (await call(page, 'Sales/Category/Create', { Entity: { ArabicName: name, ...(parent ? { ParentId: parent } : {}) } }) as { EntityId: number }).EntityId;

describe.each(LANGUAGES)('%s', lang => {
  const w = W[lang];
  const own = (name: string) => `${name} ${lang}7`;

  test('the tree is searched, sorted and opened without the server', async () => {
    const page = await open(browser, `app-${lang}`, '/categories');
    const errors = errorsOf(page);
    const top = await create(page, own('شجرة'));
    const middle = await create(page, own('غصن'), top);
    const leaf = await create(page, own('ورقة'), middle);
    await create(page, own('برعم'), middle);
    const number = 700 + LANGUAGES.indexOf(lang);
    for (const [at, category] of [[0, middle], [1, leaf], [2, leaf]] as const) await call(page, 'Sales/Product/Create', { Entity: { Code: `CT-${number}${at}`, ArabicName: `منتج الشجرة ${at}`, CategoryId: category, Price: 5 } });
    await page.reload();
    await rowOf(page, own('شجرة')).waitFor();

    const asked: string[] = [];
    page.on('request', request => { if (request.url().includes('/Services/')) asked.push(request.url()); });
    const search = page.getByRole('searchbox');
    /* Without the hamza and in another order, as the lists of the server read it. A leaf brings the rows above it along. */
    await search.fill(`${lang}7 ورقه`);
    await expect.poll(() => names(page)).toEqual([own('شجرة'), own('غصن'), own('ورقة')]);
    expect(await rowOf(page, own('ورقة')).getAttribute('aria-level')).toBe('3');
    /* A branch brings what is below it. */
    await search.fill(own('غصن'));
    await expect.poll(() => names(page)).toEqual([own('شجرة'), own('غصن'), own('برعم'), own('ورقة')]);
    /* Its own products, and with those below. */
    expect(await rowOf(page, own('شجرة')).locator('.lz-num').allInnerTexts()).toEqual(['0', '3']);
    expect(await rowOf(page, own('غصن')).locator('.lz-num').allInnerTexts()).toEqual(['1', '3']);

    /* Sorting keeps each row below its parent. */
    await page.locator('.slick-header-column[data-id="Products"]').click();
    await page.locator('.slick-header-column[data-id="Products"]').click();
    await expect.poll(() => names(page)).toEqual([own('شجرة'), own('غصن'), own('ورقة'), own('برعم')]);

    await search.fill('');
    await bring(page, own('ورقة'));
    await page.getByRole('button', { name: w.closeAll }).click();
    await expect.poll(() => rowOf(page, own('غصن')).count()).toBe(0);
    /* A search opens the way to what it finds, and afterwards the branches are closed again. */
    await search.fill(own('ورقة'));
    await rowOf(page, own('ورقة')).waitFor();
    await search.fill('');
    await expect.poll(() => rowOf(page, own('غصن')).count()).toBe(0);
    await search.fill('xyzq');
    await page.getByText(w.none).first().waitFor();
    await search.fill('');
    await page.getByRole('button', { name: w.openAll }).click();
    await bring(page, own('ورقة'));
    expect(asked).toEqual([]);

    /* With the keys: the arrow against the text closes a branch, the other one opens it. */
    await rowOf(page, own('غصن')).locator('.slick-cell').nth(1).click();
    await page.keyboard.press(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft');
    await page.keyboard.press(lang === 'ar' ? 'ArrowRight' : 'ArrowLeft');
    await expect.poll(() => rowOf(page, own('ورقة')).count()).toBe(0);
    expect(await rowOf(page, own('غصن')).getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    await rowOf(page, own('ورقة')).waitFor();
    await check(page, errors);
  });

  test('a category is added and moved with those below it, and branches stay closed after that', async () => {
    const page = await open(browser, `app-${lang}`, '/categories');
    const errors = errorsOf(page);
    await rowOf(page, own('غصن')).waitFor();
    await page.getByRole('button', { name: w.add }).click();
    const panel = page.getByRole('dialog');
    await panel.getByRole('textbox', { name: w.arabic }).fill(own('جذر'));
    await panel.getByRole('button', { name: w.save }).click();
    await rowOf(page, own('جذر')).waitFor();
    await panel.waitFor({ state: 'hidden' });

    await rowOf(page, own('شجرة')).locator('.s-TreeToggle').click();
    await expect.poll(() => rowOf(page, own('غصن')).count()).toBe(0);
    await page.getByRole('button', { name: own('شجرة'), exact: true }).click();
    const parent = panel.getByRole('combobox', { name: w.within });
    await parent.fill(`${lang}7`);
    /* Not itself, and nothing below it. */
    await expect.poll(() => page.getByRole('option').allInnerTexts()).toEqual([own('جذر')]);
    await page.getByRole('option').click();
    await panel.getByRole('button', { name: w.save }).click();
    await panel.waitFor({ state: 'hidden' });
    await expect.poll(() => rowOf(page, own('شجرة')).getAttribute('aria-level')).toBe('2');
    expect(await rowOf(page, own('غصن')).count()).toBe(0);
    await check(page, errors);
  });

  test('a person who may only read sees the tree without the ways to change it, and on a phone each category is a card', async () => {
    const page = await open(browser, 'demo-viewer', '/categories', { viewport: { width: 390, height: 844 } });
    await page.locator('.slick-row .s-TreeToggle').first().waitFor();
    expect(await page.locator('.host-open').count()).toBe(0);
    expect(await page.getByRole('button', { name: W.ar.add }).or(page.getByRole('button', { name: W.en.add })).count()).toBe(0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390);
    await page.close();
  });

  test('warehouses are searched and sorted in the page too', async () => {
    const page = await open(browser, `app-${lang}`, '/warehouses');
    const errors = errorsOf(page);
    for (const [code, name, english] of [['B', 'يمين', 'Right side'], ['A', 'أمام', 'Front side'], ['C', 'منتصف', undefined]] as const)
      await call(page, 'Inventory/Warehouse/Create', { Entity: { Code: `LC-${lang}${code}`, ArabicName: `${name} ${lang}8`, ...(english ? { EnglishName: `${english} ${lang}8` } : {}) } });
    await page.reload();
    await page.locator('.slick-row').first().waitFor();
    const asked: string[] = [];
    page.on('request', request => { if (request.url().includes('/Services/')) asked.push(request.url()); });
    const codes = () => inOrder(page, '[dir="ltr"]');
    const search = page.getByRole('searchbox');
    const codesOf = (...letters: string[]) => letters.map(letter => `LC-${lang.toUpperCase()}${letter}`);
    /* By the shown name: one without an English name stands with its Arabic one, after the others. */
    await search.fill(`lc-${lang}`);
    await expect.poll(codes).toEqual(lang === 'ar' ? codesOf('A', 'C', 'B') : codesOf('A', 'B', 'C'));
    await page.locator('.slick-header-column[data-id="Code"]').click();
    await page.locator('.slick-header-column[data-id="Code"]').click();
    await expect.poll(codes).toEqual(codesOf('C', 'B', 'A'));
    await search.fill(`امام ${lang}8`);
    await expect.poll(codes).toEqual(codesOf('A'));
    await search.fill('xyzq');
    await page.getByText(w.none).first().waitFor();
    expect(asked).toEqual([]);
    await check(page, errors);
  });
});
