import fs from 'node:fs';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql, type Person } from './app.ts';
import { check } from './check.ts';

/* Columns, cards, export, chosen rows and the menu of a row in the real lists. The look of a list is kept with the account, so these people belong to this file. */
const W = {
  ar: { columns: 'الأعمدة', cards: 'بطاقات', usual: 'الأعمدة الأصلية', export: 'تصدير', chosen: 'المحدد في هذه الصفحة: 1', all: 'كل النتائج محددة', selectAll: 'تحديد كل النتائج', none: 'إلغاء التحديد', csv: /^CSV/, chosenRows: /الصفوف المحددة/, page: /هذه الصفحة/, status: 'تغيير الحالة', open: 'فتح المنتج', code: 'رمز المنتج', price: 'السعر', failed: 'تعذّر تحميل القائمة', again: 'إعادة المحاولة', products: 'منتجات الطلب' },
  en: { columns: 'Columns', cards: 'Cards', usual: 'Usual columns', export: 'Export', chosen: 'Selected on this page: 1', all: 'All results are selected', selectAll: 'Select all results', none: 'Clear the selection', csv: /^CSV/, chosenRows: /Selected rows/, page: /This page/, status: 'Change status', open: 'Open the product', code: 'Product code', price: 'Price', failed: 'The list could not be loaded', again: 'Try again', products: 'Items of order' },
};
let browser: Browser;
beforeAll(async () => {
  browser = await launch();
  sql(`WITH u AS (
      INSERT INTO "Users" ("Username", "NormalizedUsername", "Language", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
      SELECT 'panels-' || l, upper('panels-' || l), l, 'Panels ' || l, "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive" FROM "Users", unnest(ARRAY['ar', 'en']) l WHERE "Username" = 'app-ar' RETURNING "UserId"),
    r AS (INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM u, "UserRoles" r JOIN "Users" o ON o."UserId" = r."UserId" WHERE o."Username" = 'app-ar')
    SELECT count(*) FROM u`);
});
afterAll(async () => { await browser?.close(); });

const headers = (page: Page) => page.locator('.slick-header-column:visible .slick-column-name').evaluateAll(all => all.map(one => one.textContent.trim()).filter(Boolean));
/* The rows are there before anybody sees them: the page shows the table together with the tools above it (host.css). Until then a header or a name reads as empty. */
const ready = (page: Page) => page.locator('.slick-row').first().waitFor();
/* The menu of a row and the keys that choose rows come with a part that is loaded beside the list, and a slow browser shows the rows before it. The part brings the bar of the chosen rows, hidden until one is chosen. */
const readyToChoose = async (page: Page) => { await ready(page); await page.locator('.lz-chosen').waitFor({ state: 'attached' }); };
const errorsOf = (page: Page) => { const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); return errors; };
const lines = (file: string) => fs.readFileSync(file, 'utf8').replace(/^\uFEFF/, '').trim().split(/\r?\n/);

describe.each(LANGUAGES)('%s', lang => {
  const w = W[lang];
  const person = `panels-${lang}` as Person;

  test('orders: the number below a column is chosen by the person, comes from the server and is there on the next visit', async () => {
    const page = await open(browser, person, '/orders');
    const errors = errorsOf(page);
    await ready(page);
    const choice = page.getByRole('combobox', { name: lang === 'ar' ? 'الرقم أسفل عمود الإجمالي' : 'Number below Total' });
    await choice.waitFor();
    /* With the table each part of it comes into sight by itself, a moment apart in Safari. A number that is there and not in sight yet reads as empty. */
    const number = async (key: string) => {
      await choice.selectOption(key);
      const shown = page.locator('.slick-footerrow-column').filter({ has: choice }).locator('strong');
      await shown.waitFor();
      return Number((await shown.innerText()).replaceAll(/[^\d.]/g, '').replace(/\.$/, ''));
    };
    /* Other files sell while this one runs, and the page may ask for the numbers more than once: what is shown has to be the last answer of the server.
       The page is left first, so no answer to the page before is counted. */
    await page.goto('about:blank');
    const answers: Record<string, number>[] = [];
    page.on('response', response => { if (response.url().endsWith('/Sales/Order/Sum')) void response.json().then((sum: Record<string, number>) => answers.push(sum), () => {}); });
    await page.goto('/orders');
    await choice.waitFor();
    await expect.poll(() => answers.length).toBeGreaterThan(0);
    /* The largest distance between the numbers shown and the last ones of the server. Less than half a hundredth is the same number. */
    const apart = async (keys: string[], wanted: (sum: Record<string, number>) => number[]) => {
      const shown: number[] = [];
      for (const key of keys) shown.push(await number(key));
      return Math.max(...wanted(answers.at(-1)!).map((value, at) => Math.abs(value - shown[at]!)));
    };
    const same = (keys: string[], wanted: (sum: Record<string, number>) => number[]) => expect.poll(() => apart(keys, wanted), { timeout: 10_000 }).toBeLessThan(0.005);
    await same(['sum', 'min', 'max'], sum => [sum['Total']!, sum['Smallest']!, sum['Largest']!]);
    await same(['perItem'], sum => [sum['Total']! / sum['Lines']!]);
    const kept = page.waitForResponse('**/Settings/SavedView/SetLayout');
    await same(['average'], sum => [sum['Average']!]);
    expect((await kept).status()).toBe(200);
    await page.reload();
    await choice.waitFor();
    expect(await choice.inputValue()).toBe('average');
    await check(page, errors);
  });

  test('products: a star and a flag are put on in the panel, stand in the row, and filter the list', async () => {
    const page = await open(browser, person, '/products');
    const errors = errorsOf(page);
    await ready(page);
    const [favorite, flag] = lang === 'ar' ? ['مفضل', 'علامة متابعة'] : ['Favorite', 'Flag'];
    const row = page.locator('.slick-row').nth(1);
    const name = await row.locator('.host-open').innerText();
    await row.locator('.host-open').click();
    const panel = page.getByRole('dialog', { name });
    await panel.getByRole('button', { name: favorite, exact: true }).click();
    await panel.locator('.lz-mark-toggle-favorite[aria-pressed="true"]').waitFor();
    await row.locator('.lz-mark-favorite').waitFor();
    /* A mark that the server did not keep goes back. */
    await page.route('**/Marks/RecordMark/Set', route => route.abort());
    await panel.getByRole('button', { name: flag, exact: true }).click();
    await panel.locator('.lz-mark-toggle-flag[aria-pressed="false"]').waitFor();
    await page.getByRole('tooltip', { name: lang === 'ar' ? 'لم يُحفظ التغيير. حاول مرة أخرى.' : 'The change was not saved. Try again.' }).waitFor();
    await page.unroute('**/Marks/RecordMark/Set');
    expect(await row.locator('.lz-mark-flagged').count()).toBe(0);
    await check(page, errors.filter(text => !text.includes('fetch')));

    await page.goto('/products?marks=favorite');
    await ready(page);
    expect(await page.locator('.host-open').allInnerTexts()).toEqual([name]);
    await page.locator('.host-open').click();
    await panel.getByRole('button', { name: favorite, exact: true }).click();
    await page.locator('.slick-row').waitFor({ state: 'detached' });
    await page.close();
  });

  test('products: the columns and the cards of a person are there again on the next visit', async () => {
    const page = await open(browser, person, '/products');
    const errors = errorsOf(page);
    await ready(page);
    const before = await headers(page);
    expect(before).toContain(w.code);
    await page.getByRole('button', { name: w.columns, exact: true }).click();
    const kept = page.waitForResponse('**/Settings/SavedView/SetLayout');
    await page.getByRole('checkbox', { name: w.code }).uncheck();
    expect((await kept).status()).toBe(200);
    await page.reload();
    await ready(page);
    /* The kept columns arrive after the list was drawn, and for a moment its head is empty. */
    await expect.poll(() => headers(page), { timeout: 10_000 }).toEqual(before.filter(name => name !== w.code));

    const cardsKept = page.waitForResponse('**/Settings/SavedView/SetLayout');
    await page.getByRole('radio', { name: w.cards }).check({ force: true });
    await cardsKept;
    await page.reload();
    const card = page.locator('.lz-row-cards > li').first();
    await card.waitFor();
    /* Each part of a card is its own, not the last one of the row again. */
    const partsOf = () => card.locator('> div').allInnerTexts();
    await expect.poll(async () => new Set((await partsOf()).map(part => part.split('\n').at(-1))).size).toBeGreaterThan(3);
    const parts = await partsOf();
    expect(parts.join()).not.toContain(w.code);
    await check(page, errors);
    await page.context().close();

    const again = await open(browser, person, '/products');
    await again.locator('.lz-row-cards > li').first().waitFor();
    const usual = again.waitForResponse('**/Settings/SavedView/SetLayout');
    await again.getByRole('button', { name: w.columns, exact: true }).click();
    await again.getByRole('button', { name: w.usual }).click();
    await usual;
    await expect.poll(() => again.locator('.lz-row-cards > li').first().innerText()).toContain(w.code);
    const table = again.waitForResponse('**/Settings/SavedView/SetLayout');
    await again.keyboard.press('Escape');
    await again.getByRole('radio').first().check({ force: true });
    await table;
    expect(await headers(again)).toEqual(before);
    await again.context().close();
  });

  test('products: chosen rows, all results, and a file with only them', async () => {
    /* Other files add products of their own while this one runs. Nobody adds one whose code starts with KI. */
    const page = await open(browser, person, '/products?q=KI-', { acceptDownloads: true });
    await ready(page);
    await page.locator('.slick-row').first().locator('.slick-cell').first().click();
    await page.getByText(w.chosen).waitFor();
    await page.getByRole('button', { name: w.export, exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: w.chosenRows }).check();
    await dialog.getByRole('radio', { name: w.csv }).check();
    const saved = page.waitForEvent('download');
    await dialog.getByRole('button', { name: w.export, exact: true }).click();
    const rows = lines(await (await saved).path());
    expect(rows).toHaveLength(2);
    expect(rows[0]).toContain(w.code);
    await dialog.waitFor({ state: 'hidden' });

    const total = sql<number>(`SELECT to_json(count(*)) FROM "Products" WHERE "Code" LIKE 'KI-%'`);
    await page.getByRole('button', { name: w.selectAll }).click();
    await page.getByText(w.all).waitFor();
    expect(await page.locator('.lz-chosen').innerText()).toContain(String(total));
    await page.getByRole('button', { name: w.none }).click();
    await page.locator('.lz-chosen').waitFor({ state: 'hidden' }).catch(() => {});
    expect(await page.getByText(w.all).count()).toBe(0);
    await page.context().close();
  });

  test('products: Shift with the arrows takes rows along', async () => {
    const page = await open(browser, person, '/products');
    await readyToChoose(page);
    await page.locator('.slick-row .slick-cell[tabindex="0"]').focus();
    await page.keyboard.press('Shift+ArrowDown');
    await page.keyboard.press('Shift+ArrowDown');
    await expect.poll(() => page.locator('.slick-row .select-item.checked').count()).toBe(3);
    await page.keyboard.press('Shift+ArrowUp');
    await expect.poll(() => page.evaluate(() => document.activeElement?.closest('.slick-row')?.getAttribute('data-row'))).toBe('1');
    await page.context().close();
  });

  test('products: a right press offers what can be done with the row', async () => {
    const page = await open(browser, person, '/products');
    await readyToChoose(page);
    const row = page.locator('.slick-row').nth(1);
    const name = await row.locator('.host-open').innerText();
    await row.locator('.slick-cell').nth(3).click({ button: 'right' });
    const menu = page.getByRole('menu', { name, exact: true });
    expect(await menu.getByRole('menuitem').first().innerText()).toBe(w.open);
    expect(await menu.getByRole('menuitem', { name: w.status }).count()).toBe(1);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await row.locator('.slick-cell').nth(3).click({ button: 'right' });
    await menu.getByRole('menuitem', { name: w.open }).click();
    await page.getByRole('dialog').getByText(name).first().waitFor();
    await page.context().close();
  });

  test('orders: the products of an order open below it, and an order beside the list leaves the columns alone', async () => {
    const page = await open(browser, person, '/orders', { viewport: { width: 1440, height: 900 } });
    const errors = errorsOf(page);
    await ready(page);
    /* The list opens without the style of a table, which it needs only here. */
    const styles = page.locator('head > link[href*="lozema-simple-table.css"]');
    expect(await styles.count()).toBe(0);
    const toggle = page.getByRole('button', { name: new RegExp(`^${w.products}`) }).first();
    await toggle.press('Enter');
    const table = page.getByRole('group', { name: new RegExp(`^${w.products}`) }).getByRole('table');
    await table.waitFor();
    expect(await table.getByRole('row').count()).toBeGreaterThan(1);
    expect(await styles.count()).toBe(1);
    /* Without the style of the package a cell has the padding of the browser, 1 pixel. */
    expect(await table.getByRole('cell').first().evaluate(cell => Number.parseFloat(getComputedStyle(cell).paddingInlineStart))).toBeGreaterThan(4);
    expect(await toggle.getAttribute('aria-expanded')).toBe('true');
    await check(page, errors);
    await page.setViewportSize({ width: 1440, height: 900 });

    const before = await headers(page);
    const kept: string[] = [];
    page.on('request', request => { if (request.url().includes('SetLayout')) kept.push(request.postData()!); });
    await page.locator('.slick-row a').first().click();
    await expect.poll(async () => (await headers(page)).length).toBe(3);
    await page.goBack();
    await expect.poll(() => headers(page)).toEqual(before);
    await page.waitForTimeout(800);
    expect(kept).toEqual([]);
    await page.context().close();
  });

  test('a list that the server refuses says so in its place and is read again', async () => {
    const page = await open(browser, person, '/orders');
    await ready(page);
    await page.route('**/Sales/Order/List', route => route.fulfill({ status: 500, contentType: 'application/json', body: '{"Error":{"Message":"No room"}}' }));
    await page.locator('.slick-pg-reload').first().click();
    await page.getByText(w.failed).waitFor();
    await page.unroute('**/Sales/Order/List');
    await page.getByRole('button', { name: w.again }).click();
    await page.getByText(w.failed).waitFor({ state: 'hidden' });
    await page.context().close();
  });
});
