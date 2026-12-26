import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql, type Person } from './app.ts';
import { check } from './check.ts';

/* CX-04 and CX-05 in the list of orders: which filters stand above it, a period that moves with the days, columns that belong to a view, favorites, and
   views that were saved before. What a person arranged is kept with the account, so these people belong to this file. */
const W = {
  ar: { views: 'طرق العرض: ', standard: 'العرض الأساسي', changed: ' (معدّل)', saveNew: 'حفظ كعرض جديد', name: /^اسم العرض/, save: 'حفظ', star: 'إضافة إلى المفضلة', favorites: 'المفضلة', choose: 'اختيار الفلاتر', customer: 'العميل', date: 'التاريخ', last: 'آخر', columns: 'الأعمدة', total: 'الإجمالي', count: /^العدد|^عدد/, undo: 'التراجع عن التغييرات' },
  en: { views: 'Views: ', standard: 'Standard view', changed: ' (Changed)', saveNew: 'Save as a new view', name: /^Name of the view/, save: 'Save', star: 'Add to the favorites', favorites: 'Favorites', choose: 'Choose filters', customer: 'Customer', date: 'Date', last: 'Last', columns: 'Columns', total: 'Total', count: /^Number|^Count/, undo: 'Undo the changes' },
};
let browser: Browser;
beforeAll(async () => {
  browser = await launch();
  sql(`WITH u AS (
      INSERT INTO "Users" ("Username", "NormalizedUsername", "Language", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
      SELECT 'views-' || l, upper('views-' || l), l, 'Views ' || l, "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive" FROM "Users", unnest(ARRAY['ar', 'en']) l WHERE "Username" = 'app-ar' RETURNING "UserId"),
    r AS (INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT u."UserId", r."RoleId" FROM u, "UserRoles" r JOIN "Users" o ON o."UserId" = r."UserId" WHERE o."Username" = 'app-ar')
    SELECT count(*) FROM u`);
});
afterAll(async () => { await browser?.close(); });

const headers = (page: Page) => page.locator('.slick-header-column:visible .slick-column-name').evaluateAll(all => all.map(one => one.textContent.trim()).filter(Boolean));
const ready = (page: Page) => page.locator('.slick-row').first().waitFor();
const contentOf = (id: number) => sql<Record<string, unknown>>(`SELECT to_json("Content"::json) FROM "SavedViews" WHERE "SavedViewId" = ${id}`);

describe.each(LANGUAGES)('%s', lang => {
  const w = W[lang];
  const person = `views-${lang}` as Person;
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const choose = async (page: Page, menu: string, item: string) => { await button(page, menu).click(); await page.getByRole('menuitem', { name: item, exact: true }).or(page.getByRole('menuitemradio', { name: item, exact: true })).click(); };

  test('a view keeps a moving period, the filters above the list and its own columns, and the arrangement of the person stays', async () => {
    const page = await open(browser, person, '/orders', { viewport: { width: 1440, height: 900 } });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    await ready(page);
    const usual = await headers(page);
    const filters = page.locator('.lz-filter-set');
    /* The search, the period and the payment stand on one line. */
    const tops = await filters.locator('.lz-filters :is(.lz-btn-icon, select, .lz-filter-button)').evaluateAll(all => all.slice(0, 3).map(one => Math.round(one.getBoundingClientRect().top)));
    expect(Math.max(...tops) - Math.min(...tops)).toBeLessThanOrEqual(1);
    await button(page, w.choose).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('checkbox', { name: w.customer }).check();
    const kept = page.waitForResponse('**/Settings/SavedView/SetLayout');
    await dialog.getByRole('button', { name: w.save, exact: true }).click();
    expect((await kept).status()).toBe(200);
    /* Which filters stand there is the arrangement of the person, so the standard view is not changed by it. */
    await button(page, w.views + w.standard).waitFor();

    const asked = page.waitForRequest('**/Sales/Order/List');
    await filters.locator('select').first().selectOption('last');
    expect(JSON.stringify((await asked).postDataJSON())).toContain('OrderDate');
    await expect.poll(() => new URL(page.url()).searchParams.get('period')).toBe('{"kind":"last","count":7,"unit":"day"}');
    await button(page, w.columns).click();
    await page.getByRole('checkbox', { name: w.total, exact: true }).uncheck();
    await page.keyboard.press('Escape');
    await choose(page, w.views + w.standard + w.changed, w.saveNew);
    await dialog.getByLabel(w.name).fill('V1');
    await dialog.getByRole('button', { name: w.save, exact: true }).click();
    await button(page, `${w.views}V1`).waitFor();
    const id = Number(new URL(page.url()).searchParams.get('view'));
    const stored = contentOf(id);
    expect(stored).toMatchObject({ version: 1, dates: { period: { kind: 'last', count: 7, unit: 'day' } }, shown: ['period', 'Payment', 'CustomerName'] });
    expect((stored['columns'] as { id: string; isShown: boolean }[]).find(one => one.id === 'Total')?.isShown).toBe(false);

    /* A column shown again changes the view, and undoing brings it back. */
    await button(page, w.columns).click();
    await page.getByRole('checkbox', { name: w.total, exact: true }).check();
    await page.keyboard.press('Escape');
    await choose(page, `${w.views}V1${w.changed}`, w.undo);
    await expect.poll(() => headers(page)).toEqual(usual.filter(name => name !== w.total));
    await button(page, `${w.views}V1`).waitFor();

    await choose(page, `${w.views}V1`, w.star);
    await button(page, `${w.views}V1`).click();
    await page.getByText(w.favorites, { exact: true }).waitFor();
    await page.keyboard.press('Escape');
    await check(page, errors);

    /* A reload opens the view as it is. The check left the page as wide as a phone. */
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await ready(page);
    await button(page, `${w.views}V1`).waitFor();
    await expect.poll(() => headers(page)).toEqual(usual.filter(name => name !== w.total));
    await page.context().close();
  });

  test('a view from before the versions opens as it did, and a shared one leaves out what is no longer there', async () => {
    const owner = `(SELECT "UserId" FROM "Users" WHERE "Username" = 'views-${lang}')`;
    const add = (name: string, content: string) => sql<number>(`WITH v AS (INSERT INTO "SavedViews" ("List", "UserId", "Name", "Shared", "Content") VALUES ('orders', ${owner}, '${name}', false, '${content}') RETURNING "SavedViewId") SELECT to_json("SavedViewId") FROM v`);
    const old = add('Old', 'q=Total%3E1&from=2020-01-01&sort=Total+desc');
    const gone = add('Gone', '{"version":1,"filters":[{"field":"Secret","operator":"more","value":1}],"sort":["Secret desc"]}');
    const page = await open(browser, person, `/orders?view=${old}`, { viewport: { width: 1440, height: 900 } });
    await ready(page);
    await button(page, `${w.views}Old`).waitFor();
    const request = page.waitForRequest('**/Sales/Order/List');
    await page.reload();
    const sent = (await request).postDataJSON() as { Sort: string[]; Criteria: unknown };
    expect(sent.Sort).toEqual(['Total desc']);
    expect(JSON.stringify(sent.Criteria)).toMatch(/OrderDate.*2019-12-31.*Total/);
    await page.goto(`/orders?view=${gone}`);
    await ready(page);
    await page.locator('.lz-toast').first().waitFor();
    await page.context().close();
  });
});
