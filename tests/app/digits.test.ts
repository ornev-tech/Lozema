import fs from 'node:fs';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, open, sql, type Person } from './app.ts';
import { check } from './check.ts';

/* Which digits a person reads (Phase 2, section 4). They are for showing only: the order, the conditions, the sums, what is typed and what is exported stay the same numbers. */
const person = 'digits-ar' as Person;
const LATIN = 'app-ar';
const PRICES = [9.5, 10.25, 1000.75, 200, 99.99, 0.1, 0.2];
let browser: Browser;
let ids: number[] = [];
beforeAll(async () => {
  browser = await launch();
  sql(`WITH u AS (
      INSERT INTO "Users" ("Username", "NormalizedUsername", "Language", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
      SELECT '${person}', upper('${person}'), 'ar', 'سعيد', "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive" FROM "Users" WHERE "Username" = 'app-ar' RETURNING "UserId"),
    r AS (INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM u, "UserRoles" r JOIN "Users" o ON o."UserId" = r."UserId" WHERE o."Username" = 'app-ar')
    SELECT count(*) FROM u`);
});
afterAll(async () => { await browser?.close(); });

const LATIN_DIGIT = /\d/;
const latin = (text: string) => text.replaceAll(/[٠-٩]/g, digit => String(digit.charCodeAt(0) - 0x660)).replaceAll('٬', ',').replaceAll('٫', '.');
const ready = (page: Page) => page.locator('.slick-row').first().waitFor();
/** What each row of the list says, in its order. */
const rows = (page: Page) => page.locator('.slick-row[role]').evaluateAll(all => all.map(one => (one as HTMLElement).innerText.replaceAll(/[\s\u200e\u200f\u061c\u2066-\u2069]+/g, ' ').trim()));

test('the choice is made on the page of the look, saved at once, and followed by every list', async () => {
  const page = await open(browser, person, '/account/appearance');
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  const saved = page.waitForResponse('**/Settings/Preference/Update');
  await page.getByRole('radio', { name: /أرقام عربية/ }).check();
  expect((await saved).status()).toBe(200);
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });

  await page.goto('/orders');
  await ready(page);
  await expect.poll(() => page.locator('.slick-pg-stat').innerText()).toMatch(/^السجلات من ١ إلى ١٠٠ من [٠-٩٬]+$/);
  await page.locator('.slick-footerrow-column strong').first().waitFor();
  for (const place of ['.slick-footerrow-column strong', '.slick-pg-total', '.slick-pg-size option:checked', '.host-tabs label:first-child']) {
    const text = await page.locator(place).first().textContent();
    expect([place, LATIN_DIGIT.test(text!), /[٠-٩]/.test(text!)]).toEqual([place, false, true]);
  }
  /* The number of an order is its name. It is typed, searched and read aloud, so it stays as it is. */
  expect(await page.locator('.slick-row a').first().innerText()).toMatch(/^\d+$/);

  /* The framework reads the page that somebody types, in either digits. */
  const field = page.locator('.slick-pg-current');
  for (const [typed, from] of [['٢', '١٠١'], ['3', '٢٠١']] as const) {
    await field.fill(typed);
    await field.press('Enter');
    await expect.poll(() => page.locator('.slick-pg-stat').innerText()).toContain(`من ${from} إلى`);
  }
  await expect.poll(() => field.evaluate(input => Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')!.get!.call(input) as string)).toBe('٣');
  expect(errors).toEqual([]);
  await page.context().close();
});

test('order, conditions, sums, prices that are typed and files are the same numbers in both digits', async () => {
  const [arabic, plain] = [await open(browser, person, '/dashboard'), await open(browser, LATIN, '/dashboard')];
  await call(arabic, 'Settings/Preference/Update', { Choices: { Digits: 'arab' } });
  const category = sql<number>('SELECT to_json(min("CategoryId")) FROM "Categories"');
  for (const [at, Price] of PRICES.entries()) ids.push((await call<{ EntityId: number }>(plain, 'Sales/Product/Create', { Entity: { Code: `DG-90010${at}`, ArabicName: `رقم ${'أبتثجحخ'[at]}`, EnglishName: `Digit ${at}`, CategoryId: category, Price } })).EntityId);
  const both = async (address: string) => {
    const [first, second] = await Promise.all([arabic, plain].map(async page => {
      await page.goto(address);
      await ready(page);
      await page.waitForLoadState('networkidle');
      return rows(page);
    }));
    expect(first!.join()).toMatch(/[٠-٩]/);
    expect(first!.map(latin)).toEqual(second);
    return first!;
  };
  /* 9.5 stands before 10.25 and 99.99 before 200, as numbers and not as texts. */
  const order = (texts: string[]) => texts.map(text => PRICES[Number(/DG-90010(\d)/.exec(text)![1])]);
  await both('/products?q=DG-90010');
  const header = arabic.locator('.slick-header-column', { hasText: 'السعر' });
  for (const page of [arabic, plain]) {
    const answered = page.waitForResponse('**/Sales/Product/List');
    await page.locator('.slick-header-column', { hasText: 'السعر' }).click();
    await answered;
  }
  await header.locator('.slick-sort-indicator-asc').waitFor();
  await expect.poll(async () => order(await rows(arabic))).toEqual(PRICES.toSorted((a, b) => a - b));

  /* A condition that is typed in Arabic digits finds the same products. */
  const found = await Promise.all([[arabic, 'DG-90010 السعر>=١٠٫٢٥'], [plain, 'DG-90010 السعر>=10.25']].map(async ([page, text]) => {
    const answered = (page as Page).waitForResponse('**/Sales/Product/List');
    await (page as Page).locator('.lz-query input').fill(text as string);
    await (page as Page).keyboard.press('Enter');
    return ((await (await answered).json()) as { Entities: { Price: number }[] }).Entities.map(({ Price }) => Price).toSorted((a, b) => a - b);
  }));
  expect(found).toEqual([[10.25, 99.99, 200, 1000.75], [10.25, 99.99, 200, 1000.75]]);

  /* What is typed into the list is stored as the number, and the cell shows it in the digits of the person. */
  await arabic.goto('/products?q=DG-900105');
  await expect.poll(() => arabic.locator('.slick-row[role]').count()).toBe(1);
  await arabic.waitForLoadState('networkidle');
  await arabic.locator('.slick-row .slick-cell', { hasText: '٠٫١٠' }).dblclick();
  await arabic.locator('.lz-cell-input').fill('١٬٢٣٤٫٥٦');
  await arabic.keyboard.press('Enter');
  expect(latin((await rows(arabic))[0]!)).toContain('1,234.56');
  await arabic.getByRole('button', { name: 'حفظ', exact: true }).click();
  await expect.poll(() => sql<number>(`SELECT to_json("Price") FROM "Products" WHERE "Code" = 'DG-900105'`)).toBe(1234.56);

  /* The two files are the same, letter by letter. */
  const files = await Promise.all([arabic, plain].map(async page => {
    await page.goto('/products?q=DG-90010');
    await ready(page);
    await page.getByRole('button', { name: 'تصدير', exact: true }).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('radio', { name: /^CSV/ }).check();
    const saved = page.waitForEvent('download');
    await dialog.getByRole('button', { name: 'تصدير', exact: true }).click();
    return fs.readFileSync(await (await saved).path(), 'utf8');
  }));
  expect(files[0]).toContain('1234.56');
  expect(files[0]).not.toMatch(/[٠-٩]/);
  expect(files[0]).toBe(files[1]);

  /* The sums below the orders come from the same answer of the server. */
  const sums = await Promise.all([arabic, plain].map(async page => {
    await page.goto('/orders');
    await page.locator('.slick-footerrow-column strong').last().waitFor();
    return latin((await page.locator('.slick-footerrow-column strong').allInnerTexts()).join(' '));
  }));
  expect(sums[0]).toMatch(/\d/);
  expect(sums[0]).toBe(sums[1]);
  await call(plain, 'Sales/Product/Delete', { ProductIds: ids });
  ids = [];
  for (const page of [arabic, plain]) await page.context().close();
});
