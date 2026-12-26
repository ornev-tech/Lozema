import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { call, LANGUAGES, open, settled, sql, type Person } from './app.ts';

/* Refunds and order adjustments, by the rules of 2026-12-23 in docs/development/order-rules.md. An order with a discount and shipping is written,
   paid, cancelled in part and returned in part with damaged goods. After every step the page and the database hold the same sums. */
const WORDS = {
  ar: { saveDraft: 'حفظ المسودة', confirm: 'تأكيد الطلب', pack: 'بدء التجهيز', ship: 'شحن', deliver: 'تأكيد التسليم', cancel: 'إلغاء الطلب', record: 'تسجيل مرتجع', arrived: 'وصل المرتجع', inspect: 'تسجيل الفحص', takeBack: 'موافقة وإعادة إلى المخزون',
    pay: 'تسجيل دفعة', approve: 'موافقة', refuse: 'رفض', complete: 'تسجيل رد المبلغ', undo: 'إلغاء التسجيل', ask: 'طلب استرداد',
    original: 'الإجمالي الأصلي', adjusted: 'الإجمالي بعد التسويات', paid: 'دفع العميل', refunded: 'رُدّ للعميل', left: 'المتبقي على العميل', willRefund: 'يُطلب استرداده للعميل', lowers: 'يقل إجمالي الطلب' },
  en: { saveDraft: 'Save draft', confirm: 'Confirm order', pack: 'Start packing', ship: 'Ship', deliver: 'Confirm delivery', cancel: 'Cancel order', record: 'Record a return', arrived: 'It has arrived', inspect: 'Record inspection', takeBack: 'Approve and restock',
    pay: 'Record a payment', approve: 'Approve', refuse: 'Refuse', complete: 'Record as paid back', undo: 'Void', ask: 'Request a refund',
    original: 'Original total', adjusted: 'Adjusted total', paid: 'Paid by the customer', refunded: 'Paid back to the customer', left: 'Still to be paid', willRefund: 'A refund is requested for', lowers: 'The order total goes down by' },
};
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');
const PHONE = { viewport: { width: 390, height: 844 } };

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).first().click();
/** Closes the messages of the last step, which lie above the buttons of a dialog on a phone. */
const clear = async (page: Page) => { while (await page.locator('.lz-toast').count()) await page.locator('.lz-toast button').last().click(); };
const send = async (page: Page) => {
  await clear(page);
  const dialog = page.locator('dialog[open]').last();
  await dialog.locator('button[type=submit], .lz-btn-main, .lz-btn-danger').last().click();
  await dialog.waitFor({ state: 'detached' });
};
/** An amount beside its name, as a number. */
const amount = async (page: Page, name: string) => {
  const found = await page.locator('dl > div').evaluateAll((rows, wanted) => rows.find(row => row.querySelector('dt')?.textContent === wanted)?.querySelector('dd')?.textContent ?? null, name);
  return found === null ? null : Number(/[\d,]+\.\d\d/.exec(found)?.[0].replaceAll(',', ''));
};
const shows = async (page: Page, sums: Record<string, number>) => { for (const [name, value] of Object.entries(sums)) await expect.poll(() => amount(page, name), { message: name }).toBe(value); };
const problems = async (page: Page) => {
  await settled(page);
  await page.evaluate(AXE);
  const found = await page.evaluate(async () => (await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run()).violations.map(one => one.id));
  const isWide = await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth);
  return isWide ? [...found, 'wider than the screen'] : found;
};
const totalOf = (order: number) => sql<number>(`SELECT to_json("Total") FROM "Orders" WHERE "OrderId" = ${order}`);
const refundsOf = (order: number) => sql<string[]>(`SELECT COALESCE(json_agg("Amount" || ' ' || "Status" ORDER BY "RefundId"), '[]') FROM "OrderRefunds" WHERE "OrderId" = ${order}`);
const historyOf = (order: number, page: Page) => call<{ Money: { History: { Kind: string; Amount: number }[] } }>(page, 'Sales/Order/State', { OrderId: order }).then(now => now.Money.History.map(one => `${one.Kind} ${one.Amount}`).toReversed());
const stock = (product: number) => sql<string>(`SELECT to_json(sum("OnHand") || ' ' || sum("Reserved") || ' ' || sum("Quarantined")) FROM "WarehouseStock" WHERE "ProductId" = ${product}`);

describe.each([['ar', undefined], ['en', PHONE]] as const)('%s', (lang, device) => {
  const w = WORDS[lang];
  const other: Person = lang === 'ar' ? 'app-en' : 'app-ar';
  const theirs = WORDS[lang === 'ar' ? 'en' : 'ar'];
  let product = 0;
  let order = 0;

  test('a draft has a discount and shipping, and its sums are those of the server', async () => {
    const page = await open(browser, `app-${lang}`, '/orders/new', device);
    const category = sql<number>('SELECT min("CategoryId") FROM "Categories"');
    const warehouse = sql<number>('SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault"');
    product = (await call<{ EntityId: number }>(page, 'Sales/Product/Create', { Entity: { Code: `RF-98000${lang === 'ar' ? 1 : 2}`, ArabicName: `منتج الاسترداد ${lang}`, EnglishName: `Refund product ${lang}`, CategoryId: category, Price: 100, Status: 'active' } })).EntityId;
    await call(page, 'Inventory/Stock/Receive', { RequestId: crypto.randomUUID(), ProductId: product, WarehouseId: warehouse, Quantity: 10 });
    order = (await call<{ OrderId: number }>(page, 'Sales/Order/SaveDraft', { RequestId: crypto.randomUUID(), CustomerName: 'عميل الاسترداد', CustomerLanguage: lang, Payment: 'transfer', Lines: [{ ProductId: product, Quantity: 4 }] })).OrderId;
    await page.goto(`/orders/${order}/edit`);
    await page.locator('#Discount').fill('500');
    await press(page, w.saveDraft);
    await expect.poll(() => page.locator('[role=alert] a[href="#Discount"], .lz-errors a[href="#Discount"]').count()).toBe(1);
    await page.locator('#Discount').fill('40');
    await page.locator('#Shipping').fill('23');
    /* 400 less 40 is 360, with 54 of tax and 23 of shipping. */
    await expect.poll(() => page.locator('.host-facts dd').last().innerText()).toMatch(/437\.00/);
    expect(await problems(page)).toEqual([]);
    await press(page, w.saveDraft);
    await page.waitForURL(/\/orders\/\d+$/);
    expect(totalOf(order)).toBe(437);
    await page.context().close();
  });

  test('what is not paid lowers the balance, what is paid makes a request, and a second person approves it', async () => {
    const page = await open(browser, `app-${lang}`, `/orders/${order}`, device);
    await press(page, w.confirm);
    await shows(page, { [w.original]: 437, [w.paid]: 0, [w.left]: 437 });

    /* One of four, not paid: 100 less 10, with 13.50 of tax. */
    await press(page, w.cancel);
    await page.getByRole('dialog').locator('input[inputmode]').fill('1');
    await expect.poll(() => amount(page, w.lowers)).toBe(103.5);
    await shows(page, { [w.willRefund]: 0 });
    expect(await problems(page)).toEqual([]);
    await send(page);
    await shows(page, { [w.original]: 437, [w.adjusted]: 333.5, [w.left]: 333.5 });
    expect(refundsOf(order)).toEqual([]);

    /* A payment written down by mistake is voided, and both stay in the history. */
    await press(page, w.pay);
    await page.getByRole('dialog').locator('input[inputmode]').first().fill('33.5');
    await send(page);
    await shows(page, { [w.paid]: 33.5, [w.left]: 300 });
    await press(page, w.undo);
    await page.getByRole('dialog').locator('textarea').fill('دفعة طلب آخر');
    await send(page);
    await shows(page, { [w.paid]: 0, [w.left]: 333.5 });
    await press(page, w.pay);
    await send(page);
    await shows(page, { [w.paid]: 333.5, [w.left]: 0 });

    await press(page, w.cancel);
    await page.getByRole('dialog').locator('input[inputmode]').fill('1');
    await shows(page, { [w.willRefund]: 103.5 });
    await send(page);
    await shows(page, { [w.original]: 437, [w.adjusted]: 230, [w.left]: 0 });
    expect(refundsOf(order)).toEqual(['103.50 requested']);
    /* Whoever asked for it does not approve it. */
    expect(await page.getByRole('button', { name: w.approve, exact: true }).count()).toBe(0);
    const id = sql<number>(`SELECT max("RefundId") FROM "OrderRefunds" WHERE "OrderId" = ${order}`);
    const { Version } = sql<{ Version: number }>(`SELECT json_build_object('Version', "Version") FROM "Orders" WHERE "OrderId" = ${order}`);
    await expect(call(page, 'Sales/OrderMoney/ApproveRefund', { RequestId: crypto.randomUUID(), OrderId: order, Version, RefundId: id })).rejects.toThrow('NeedsSecondPerson');
    expect(await problems(page)).toEqual([]);

    const second = await open(browser, other, '/refunds?status=requested', device);
    const row = second.locator('.slick-row', { hasText: '103.50' }).filter({ has: second.locator('.host-open', { hasText: String(id) }) });
    await row.locator('.host-open').click();
    await second.waitForURL(new RegExp(`refund=${id}`));
    const panel = second.getByRole('dialog');
    await panel.getByRole('button', { name: theirs.approve, exact: true }).waitFor();
    expect(await problems(second)).toEqual([]);
    await panel.getByRole('button', { name: theirs.approve, exact: true }).click();
    await second.getByRole('alertdialog').getByRole('button', { name: theirs.approve, exact: true }).click();
    await expect.poll(() => refundsOf(order)).toEqual(['103.50 approved']);
    /* It has left the list of open requests, and the panel shows the next step. */
    await expect.poll(() => row.count()).toBe(0);
    await panel.getByRole('button', { name: theirs.complete, exact: true }).click();
    const paying = second.getByRole('dialog').last();
    await clear(second);
    await paying.locator('button[type=submit]').click();
    /* Without the number of the transfer nothing is written down. */
    await expect.poll(() => paying.locator('[aria-invalid=true]').count()).toBe(1);
    expect(await problems(second)).toEqual([]);
    await paying.locator('input[maxlength="100"]').fill(`TR-${lang}-1`);
    await paying.locator('button[type=submit]').click();
    await expect.poll(() => refundsOf(order)).toEqual(['103.50 completed']);
    await second.context().close();

    await page.reload();
    await shows(page, { [w.original]: 437, [w.adjusted]: 230, [w.refunded]: 103.5, [w.left]: 0 });
    expect(await historyOf(order, page)).toEqual(['cancel -103.5', 'payment 33.5', 'void -33.5', 'payment 333.5', 'cancel -103.5', 'requested -103.5', 'approved -103.5', 'completed -103.5']);
    expect(await page.locator('[aria-labelledby=money-history] li').count()).toBe(8);
    expect(totalOf(order)).toBe(437);
    await page.context().close();
  });

  test('a return is received, inspected and approved: what is damaged goes into quarantine, and nothing is refunded twice', async () => {
    const page = await open(browser, `app-${lang}`, `/orders/${order}`, device);
    await press(page, w.pack);
    await press(page, w.ship);
    await send(page);
    await press(page, w.deliver);
    await press(page, w.record);
    await page.getByRole('dialog').locator('input[inputmode]').fill('2');
    await page.getByRole('dialog').locator('textarea').fill('وصل تالفًا');
    await send(page);
    expect(stock(product)).toBe('8 0 0');
    await press(page, w.arrived);
    await press(page, w.inspect);
    await page.getByRole('dialog').locator('input[inputmode]').fill('1');
    await send(page);
    expect(stock(product)).toBe('8 0 0');
    expect(refundsOf(order)).toHaveLength(1);
    await press(page, w.takeBack);
    const deciding = page.getByRole('alertdialog');
    await expect.poll(() => amount(page, w.willRefund)).toBeGreaterThanOrEqual(207);
    expect(await problems(page)).toEqual([]);
    const back = (await amount(page, w.willRefund))!;
    await clear(page);
    await deciding.getByRole('button', { name: w.takeBack }).click();
    await expect.poll(() => stock(product)).toBe('9 0 1');
    expect(refundsOf(order)).toEqual(['103.50 completed', `${back.toFixed(2)} requested`]);
    await shows(page, { [w.original]: 437, [w.adjusted]: 230 - back, [w.left]: 0 });

    /* The request is refused, so the amount is owed without a request, and can be asked for again, but not more of it. */
    await press(page, w.refuse);
    await page.getByRole('dialog').locator('textarea').fill('ينقص رقم الحساب');
    await send(page);
    await press(page, w.ask);
    const asking = page.getByRole('dialog');
    await asking.locator('input[inputmode]').fill(String(back + 1));
    await asking.locator('textarea').fill('وصل رقم الحساب');
    await clear(page);
    await asking.locator('button[type=submit]').click();
    await expect.poll(() => asking.locator('[aria-invalid=true]').count()).toBe(1);
    await asking.locator('input[inputmode]').fill(String(back));
    await send(page);
    expect(refundsOf(order)).toEqual(['103.50 completed', `${back.toFixed(2)} refused`, `${back.toFixed(2)} requested`]);
    expect(await page.getByRole('button', { name: w.ask, exact: true }).count()).toBe(0);
    expect(await problems(page)).toEqual([]);
    await page.context().close();
  });

  test('damaged goods leave quarantine back into the stock or out of the books', async () => {
    const page = await open(browser, `app-${lang}`, `/products/${product}`, device);
    /* Another test may have chosen the other layout for this person. It has no tabs. */
    const toStock = async () => {
      const tab = page.getByRole('tab', { name: lang === 'ar' ? 'المخزون' : 'Stock' });
      await page.locator('#product-Price, [role=tab]').first().waitFor({ state: 'attached' });
      if (await tab.count()) await tab.click();
    };
    await toStock();
    const card = page.locator('.host-ask', { has: page.locator('table') });
    await card.locator('table').waitFor();
    expect(await card.locator('tfoot tr, tbody tr').last().innerText()).toMatch(/9\s+0\s+9\s+1/);
    /* Receive, count and, with a second warehouse, move come first. */
    const act = async (place: number, reason: string) => {
      await card.locator('.host-actions button').nth(place).click();
      const dialog = page.getByRole('dialog');
      await dialog.locator('input[inputmode]').fill('1');
      await dialog.locator('button[type=submit]').click();
      await expect.poll(() => dialog.locator('[aria-invalid=true], [role=alert]').count()).toBeGreaterThan(0);
      expect(await problems(page)).toEqual([]);
      await dialog.locator('textarea').fill(reason);
      await dialog.locator('button[type=submit]').click();
      await dialog.waitFor({ state: 'detached' });
    };
    await act(-2, 'خدش في الغلاف فقط');
    await expect.poll(() => stock(product)).toBe('10 0 0');
    expect(await card.locator('thead th').count()).toBe(4);
    sql(`WITH u AS (UPDATE "WarehouseStock" SET "OnHand" = "OnHand" - 1, "Quarantined" = 1 WHERE "ProductId" = ${product} AND "OnHand" > 0 RETURNING 1) SELECT count(*) FROM u`);
    await page.reload();
    await toStock();
    await card.locator('table').waitFor();
    await act(-1, 'مكسور');
    await expect.poll(() => stock(product)).toBe('9 0 0');
    await page.goto(`/stock-movements?q=RF-98000${lang === 'ar' ? 1 : 2}`);
    expect(sql(`SELECT json_agg("Kind" || ' ' || "OnHandChange" || ' ' || "QuarantineChange" ORDER BY "MovementId") FROM (SELECT * FROM "StockMovements" WHERE "ProductId" = ${product} ORDER BY "MovementId" DESC LIMIT 4) m`)).toEqual(['return 1 0', 'quarantine 0 1', 'restore 1 -1', 'scrap 0 -1']);
    await expect.poll(() => page.locator('.slick-row').count()).toBeGreaterThan(4);
    expect(await problems(page)).toEqual([]);
    await page.context().close();
  });
});

test('the list of refunds is for people with a right to the money', async () => {
  const page = await open(browser, 'demo-viewer', '/orders');
  expect((await page.goto('/refunds'))!.status()).toBe(403);
  await page.goto('/orders');
  expect(await page.locator('a[href$="/refunds"]').count()).toBe(0);
  await page.context().close();
});

test.each(LANGUAGES)('the list of refunds has no barriers and fits a phone, in %s', async lang => {
  for (const device of [undefined, PHONE]) {
    const page = await open(browser, `app-${lang}`, '/refunds', device);
    await page.locator('.slick-row').first().waitFor();
    expect(await problems(page)).toEqual([]);
    await page.context().close();
  }
});
