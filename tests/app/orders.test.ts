import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { call, LANGUAGES, open, settled, sql } from './app.ts';

/* WF-3, AD-04.2 and AD-04.3. A person adds a product, an order for it goes its whole way, and after every step the database holds what
   the stock rules of 2026-12-23 say. Most orders are written into the database by the test. One is made in the page for new orders. */
const WORDS = {
  ar: { tabbed: 'تبويبات', classic: 'كلاسيكي', price: 'السعر', stock: 'المخزون', arabic: 'الاسم بالعربية', code: 'رمز المنتج', category: 'الفئة', opening: 'الكمية الافتتاحية', save: 'حفظ', receive: 'استلام بضاعة', quantity: 'الكمية', reason: 'السبب',
    confirm: 'تأكيد الطلب', pack: 'بدء التجهيز', ship: 'شحن', deliver: 'تأكيد التسليم', cancel: 'إلغاء الطلب', back: 'إرجاع إلى: مسودة', record: 'تسجيل مرتجع', arrived: 'وصل المرتجع', inspect: 'تسجيل الفحص', approve: 'موافقة وإعادة إلى المخزون',
    steps: ['مسودة', 'مؤكد', 'قيد التجهيز', 'تم الشحن', 'تم التسليم'], cancelled: 'أُلغي هذا الطلب', missing: 'المتاح من', customer: 'العميل', payment: 'الدفع', choose: 'اختيار المنتجات', saveDraft: 'حفظ المسودة', edit: 'تعديل المسودة' },
  en: { tabbed: 'Tabbed', classic: 'Classic', price: 'Price', stock: 'Stock', arabic: 'Name in Arabic', code: 'Product code', category: 'Category', opening: 'Opening quantity', save: 'Save', receive: 'Receive goods', quantity: 'Quantity', reason: 'Reason',
    confirm: 'Confirm order', pack: 'Start packing', ship: 'Ship', deliver: 'Confirm delivery', cancel: 'Cancel order', back: 'Back to: Draft', record: 'Record a return', arrived: 'It has arrived', inspect: 'Record inspection', approve: 'Approve and restock',
    steps: ['Draft', 'Confirmed', 'Processing', 'Shipped', 'Delivered'], cancelled: 'This order was cancelled', missing: 'available', customer: 'Customer', payment: 'Payment', choose: 'Choose products', saveDraft: 'Save draft', edit: 'Edit draft' },
};
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const levels = (product: number) => sql<string>(`SELECT to_json(sum("OnHand") || ' ' || sum("Reserved")) FROM "WarehouseStock" WHERE "ProductId" = ${product}`);
const addOrder = (product: number, quantity: number) => sql<number>(`
  WITH o AS (INSERT INTO "Orders" ("CustomerName", "OrderDate", "Payment", "Total", "InsertDate", "InsertUserId") VALUES ('عميل الاختبار', now(), 'cash', ${quantity * 11.5}, now(), 0) RETURNING "OrderId"),
  l AS (INSERT INTO "OrderLines" ("OrderId", "ProductId", "Quantity", "Price") SELECT "OrderId", ${product}, ${quantity}, 10 FROM o) SELECT "OrderId" FROM o`);
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first().click();
/** Fills in the only quantity of the open dialog and sends it. */
const answer = async (page: Page, quantity: number, reason?: string) => {
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[inputmode]').fill(String(quantity));
  if (reason) await dialog.locator('textarea').fill(reason);
  await dialog.locator('button[type=submit]').click();
  await dialog.waitFor({ state: 'detached' });
};
const step = (page: Page) => page.locator('[aria-current=step]').evaluate(e => e.querySelector('span:not([aria-hidden])')!.firstChild!.textContent);
const problems = async (page: Page) => {
  await settled(page);
  await page.evaluate(AXE);
  const found = await page.evaluate(async () => (await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run()).violations.map(one => one.id));
  const isWide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  return isWide ? [...found, 'wider than the screen'] : found;
};

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];
  const products: number[] = [];

  test.each(['tabbed', 'classic'] as const)('a product is added in the %s layout, with its first stock', async layout => {
    const page = await open(browser, `app-${lang}`, '/products/new');
    const at = `${lang === 'ar' ? 1 : 2}${layout === 'tabbed' ? 1 : 2}`;
    await page.getByText(w[layout], { exact: true }).click();
    const part = async (name: string) => { if (layout === 'tabbed') await page.getByRole('tab', { name }).click(); };
    await page.getByLabel(w.arabic).fill(`منتج المخزون ${at}`);
    await page.getByLabel(w.code).fill(`OW-97${at}`);
    await page.getByLabel(w.category).selectOption({ index: 1 });
    await part(w.price);
    await page.locator('#product-Price').fill('10');
    await part(w.stock);
    await page.getByLabel(w.opening).fill('6');
    await press(page, w.save);
    await page.waitForURL(/\/products\/\d+/);
    const id = Number(new URL(page.url()).pathname.split('/').at(-1));
    products.push(id);
    expect(levels(id)).toBe('6 0');

    /* Now the stock is a table, and goods come in as a movement of their own. */
    await press(page, w.receive);
    await answer(page, 4);
    await expect.poll(() => page.locator('.host-ask tbody tr').first().innerText()).toMatch(/10\s+0\s+10$/);
    expect(levels(id)).toBe('10 0');
    expect(await problems(page)).toEqual([]);
    await page.context().close();
  });

  test('an order reserves, ships in two parts, is delivered, and a part comes back into the stock', async () => {
    const id = products[0]!;
    const page = await open(browser, `app-${lang}`, `/orders/${addOrder(id, 5)}`);
    await page.locator('.lz-track').waitFor();
    const now = async (name: string, stock: string) => { await expect.poll(() => step(page)).toBe(name); expect(levels(id)).toBe(stock); };
    await now(w.steps[0]!, '10 0');
    await press(page, w.confirm);
    await now(w.steps[1]!, '10 5');
    await press(page, w.back);
    await now(w.steps[0]!, '10 0');
    await press(page, w.confirm);
    await now(w.steps[1]!, '10 5');
    await press(page, w.pack);
    await now(w.steps[2]!, '10 5');
    await press(page, w.ship);
    await answer(page, 2);
    await now(w.steps[2]!, '8 3');
    await press(page, w.ship);
    await answer(page, 3);
    await now(w.steps[3]!, '5 0');

    for (const left of [1, 0]) {
      await press(page, w.deliver);
      await expect.poll(() => page.locator('.host-parcels').first().getByRole('button').count()).toBe(left);
    }
    expect(levels(id)).toBe('5 0');

    await press(page, w.record);
    await answer(page, 3, 'وصل تالفًا');
    await press(page, w.arrived);
    await press(page, w.inspect);
    await answer(page, 2);
    expect(levels(id)).toBe('5 0');
    await press(page, w.approve);
    await page.getByRole('alertdialog').getByRole('button', { name: w.approve }).click();
    await expect.poll(() => levels(id)).toBe('7 0');
    expect(await problems(page)).toEqual([]);

    /* The ledger names every movement of the product, newest first. The damaged one lies apart. */
    await page.goto(`/stock-movements?q=OW-97${lang === 'ar' ? 1 : 2}1`);
    await expect.poll(() => page.locator('.slick-row').count()).toBe(9);
    /* One of the three came back damaged. It lies in quarantine, apart from the stock. */
    expect(sql(`SELECT json_agg("Kind" || ' ' || "OnHandChange" || ' ' || "ReservedChange" || CASE WHEN "QuarantineChange" <> 0 THEN ' ' || "QuarantineChange" ELSE '' END ORDER BY "MovementId") FROM "StockMovements" WHERE "ProductId" = ${id}`))
      .toEqual(['opening 6 0', 'receipt 4 0', 'reserve 0 5', 'release 0 -5', 'reserve 0 5', 'shipment -2 -2', 'shipment -3 -3', 'return 2 0', 'quarantine 0 0 1']);
    expect(await problems(page)).toEqual([]);
    await page.context().close();
  });

  test('more than there is is refused in words, and cancelling a part gives it back, on a phone', async () => {
    const id = products[1]!;
    const page = await open(browser, `app-${lang}`, `/orders/${addOrder(id, 11)}`, { viewport: { width: 390, height: 844 } });
    await press(page, w.confirm);
    await expect.poll(() => page.locator('.host-record').innerText()).toContain(w.missing);
    expect(levels(id)).toBe('10 0');

    await page.goto(`/orders/${addOrder(id, 6)}`);
    await press(page, w.confirm);
    await expect.poll(() => levels(id)).toBe('10 6');
    await press(page, w.cancel);
    await answer(page, 2);
    await expect.poll(() => levels(id)).toBe('10 4');
    expect(await problems(page)).toEqual([]);
    await press(page, w.cancel);
    await answer(page, 4, 'طلب العميل');
    await expect.poll(() => page.locator('.host-record').innerText()).toContain(w.cancelled);
    expect(levels(id)).toBe('10 0');
    await page.context().close();
  });

  test('two people with the same order open: the second one is told, and nothing ships twice', async () => {
    const id = products[1]!;
    const order = addOrder(id, 3);
    const [mine, theirs] = await Promise.all([open(browser, `app-${lang}`, `/orders/${order}`), open(browser, `app-${lang}`, `/orders/${order}`)]);
    await press(mine, w.confirm);
    await expect.poll(() => step(mine)).toBe(w.steps[1]);
    await press(theirs, w.confirm);
    await theirs.locator('.host-record [role=alert], .host-record .lz-callout').first().waitFor();
    expect(levels(id)).toBe('10 3');
    await call(mine, 'Sales/Order/Cancel', { RequestId: crypto.randomUUID(), OrderId: order, Version: sql(`SELECT "Version" FROM "Orders" WHERE "OrderId" = ${order}`) });
    expect(levels(id)).toBe('10 0');
    await Promise.all([mine.context().close(), theirs.context().close()]);
  });

  test.each([[1280, 800], [390, 844]] as const)('an order is written as a draft, changed and confirmed, at %i pixels', async (width, height) => {
    const id = products[1]!;
    /* Only what is on sale can be chosen. */
    sql(`WITH u AS (UPDATE "Products" SET "Status" = 'active' WHERE "ProductId" = ${id} RETURNING 1) SELECT count(*) FROM u`);
    const page = await open(browser, `app-${lang}`, '/orders', { viewport: { width, height } });
    await page.locator('a[href$="/orders/new"]').filter({ visible: true }).click();
    await page.locator('#CustomerName').fill('منى');
    await press(page, w.saveDraft);
    /* The summary names the payment and the products. */
    await expect.poll(() => page.locator('.lz-errors a, [role=alert] a').count()).toBeGreaterThanOrEqual(2);
    expect(await problems(page)).toEqual([]);
    await page.locator('#Payment').selectOption('card');
    await press(page, w.choose);
    const dialog = page.getByRole('dialog');
    await dialog.locator('input[type=search], input[type=text]').first().fill(`منتج المخزون ${lang === 'ar' ? 1 : 2}2`);
    await expect.poll(() => dialog.locator('tbody tr').count()).toBe(1);
    await dialog.locator('tbody input').check();
    await dialog.locator('footer .lz-btn-main, .lz-dialog-foot .lz-btn-main').first().click();
    await page.locator(`#quantity-${id}`).fill('3');
    expect(await problems(page)).toEqual([]);
    const before = levels(id);
    await press(page, w.saveDraft);
    await page.waitForURL(/\/orders\/\d+$/);
    const order = Number(new URL(page.url()).pathname.split('/').at(-1));
    const stored = () => sql<string>(`SELECT to_json(concat_ws(' ', o."CustomerName", o."Status", o."Payment", o."Total", l."Quantity", l."Price")) FROM "Orders" o JOIN "OrderLines" l USING ("OrderId") WHERE "OrderId" = ${order}`);
    expect(stored()).toBe('منى new card 34.50 3 10.00');
    expect(levels(id)).toBe(before);

    await page.getByRole('link', { name: w.edit }).click();
    await page.locator(`#quantity-${id}`).fill('2');
    await press(page, w.saveDraft);
    await page.waitForURL(/\/orders\/\d+$/);
    expect(stored()).toBe('منى new card 23.00 2 10.00');
    await press(page, w.confirm);
    await expect.poll(() => step(page)).toBe(w.steps[1]);
    expect(await page.getByRole('link', { name: w.edit }).count()).toBe(0);
    await call(page, 'Sales/Order/Cancel', { RequestId: crypto.randomUUID(), OrderId: order, Version: sql(`SELECT "Version" FROM "Orders" WHERE "OrderId" = ${order}`) });
    expect(levels(id)).toBe(before);
    await page.context().close();
  });
});
