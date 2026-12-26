import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page, Request } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { isChromium, launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';
import { findings, narrow, rest, walk } from './barriers.ts';

/* QA-03.2: an order from its confirmation to a refund that was paid back, with the keyboard alone. Every dialog on the way is measured like a page,
   closed with Escape, opened again and sent. A step often takes away the button that was pressed, and the focus must not be lost with it. */
const NUMBERS = path.join(ROOT, 'artifacts/order-keyboard.jsonl');
const WORDS = {
  ar: { confirm: 'تأكيد الطلب', cancel: 'إلغاء الطلب', pay: 'تسجيل دفعة', undo: 'إلغاء التسجيل', pack: 'بدء التجهيز', ship: 'شحن', deliver: 'تأكيد التسليم', record: 'تسجيل مرتجع', arrived: 'وصل المرتجع', inspect: 'تسجيل الفحص', takeBack: 'موافقة وإعادة إلى المخزون', refuse: 'رفض', ask: 'طلب استرداد', approve: 'موافقة', complete: 'تسجيل رد المبلغ' },
  en: { confirm: 'Confirm order', cancel: 'Cancel order', pay: 'Record a payment', undo: 'Void', pack: 'Start packing', ship: 'Ship', deliver: 'Confirm delivery', record: 'Record a return', arrived: 'It has arrived', inspect: 'Record inspection', takeBack: 'Approve and restock', refuse: 'Refuse', ask: 'Request a refund', approve: 'Approve', complete: 'Record as paid back' },
};
const VIEW = { width: 1280, height: 800 };

let browser: Browser;
beforeAll(async () => { browser = await launch(); fs.mkdirSync(path.dirname(NUMBERS), { recursive: true }); fs.rmSync(NUMBERS, { force: true }); });
afterAll(async () => { await browser?.close(); });

describe.runIf(isChromium).each(LANGUAGES)('%s', lang => {
  test('an order, a return and its refund with the keyboard alone', { timeout: 240_000 }, async () => {
    const w = WORDS[lang];
    const theirs = WORDS[lang === 'ar' ? 'en' : 'ar'];
    const faults: string[] = [];
    let dialogs = 0;

    const page = await open(browser, `app-${lang}`, '/orders', { viewport: VIEW });
    const category = sql<number>('SELECT min("CategoryId") FROM "Categories"');
    const warehouse = sql<number>('SELECT "WarehouseId" FROM "Warehouses" WHERE "IsDefault"');
    const product = (await call<{ EntityId: number }>(page, 'Sales/Product/Create', { Entity: { Code: `KB-97000${lang === 'ar' ? 1 : 2}`, ArabicName: `منتج لوحة المفاتيح ${lang}`, EnglishName: `Keyboard product ${lang}`, CategoryId: category, Price: 100, Status: 'active' } })).EntityId;
    await call(page, 'Inventory/Stock/Receive', { RequestId: crypto.randomUUID(), ProductId: product, WarehouseId: warehouse, Quantity: 10 });
    const order = (await call<{ OrderId: number }>(page, 'Sales/Order/SaveDraft', { RequestId: crypto.randomUUID(), CustomerName: 'عميل لوحة المفاتيح', CustomerLanguage: lang, Payment: 'transfer', Lines: [{ ProductId: product, Quantity: 4 }] })).OrderId;
    await page.goto(`/orders/${order}`);

    /** What is wrong is written down, so that one run names everything. */
    const kept = async (on: Page, name: string) => {
      await on.waitForLoadState('networkidle');
      await rest(on);
      if (await on.evaluate(() => !document.activeElement || document.activeElement === document.body)) faults.push(`${name}: the focus is lost after it`);
    };
    const press = async (on: Page, name: string) => {
      const button = on.getByRole('button', { name, exact: true }).first();
      await button.focus();
      await on.keyboard.press('Enter');
      return button;
    };
    /** A step without a dialog. */
    const step = async (name: string) => {
      const before = sql<number>(`SELECT "Version" FROM "Orders" WHERE "OrderId" = ${order}`);
      const asked: string[] = [];
      const note = (request: Request) => { if (request.method() === 'POST') asked.push(new URL(request.url()).pathname); };
      page.on('request', note);
      await press(page, name);
      /* How fast a page answers has a test of its own. A press that did nothing names what the page asked for and where the focus is. */
      try { await expect.poll(() => sql<number>(`SELECT "Version" FROM "Orders" WHERE "OrderId" = ${order}`), { timeout: 10_000 }).not.toBe(before); } catch {
        const seen = await page.evaluate(() => `${document.activeElement?.outerHTML.slice(0, 200)} ${document.querySelector('.lz-callout')?.textContent ?? ''}`);
        throw new Error(`${name} changed nothing. Asked: ${asked.join() || 'nothing'}. Focus: ${seen}`);
      }
      page.off('request', note);
      await kept(page, name);
    };
    const dialog = async (on: Page, name: string, fill: Record<string, string> = {}) => {
      /* On a phone the message of the last step may lie over the head of the dialog until it leaves. */
      while (await on.locator('.lz-toast').count()) await on.locator('.lz-toast button').last().click();
      const already = await on.locator('dialog[open]').count();
      const button = await press(on, name);
      const box = on.locator('dialog[open]').last();
      await expect.poll(() => on.locator('dialog[open]').count(), { message: name }).toBe(already + 1);
      await on.waitForLoadState('networkidle');
      await rest(on);
      dialogs++;
      const inside = () => box.evaluate(node => node.contains(document.activeElement));
      if (!await inside()) faults.push(`${name}: the focus stays outside`);
      faults.push(...[...await findings(on), ...(await walk(on, 15)).faults, ...await narrow(on)].map(fault => `${name}: ${fault}`));
      await on.setViewportSize(VIEW);
      await rest(on);
      await box.locator('button:not(.lz-toasts button)').last().focus();
      await on.keyboard.press('Escape');
      await expect.poll(() => on.locator('dialog[open]').count(), { message: `${name}, Escape` }).toBe(already);
      if (!await button.evaluate(node => node === document.activeElement)) faults.push(`${name}: the focus does not come back`);
      await on.keyboard.press('Enter');
      await box.waitFor();
      await expect.poll(() => on.locator('dialog[open]').count()).toBe(already + 1);
      for (const [field, value] of Object.entries(fill)) { await box.locator(field).first().focus(); await on.keyboard.press('Control+A'); await on.keyboard.insertText(value); }
      const send = box.locator(':is(button[type=submit], .lz-btn-main, .lz-btn-danger):not(.lz-toasts button)').last();
      await send.focus();
      await on.keyboard.press('Enter');
      await expect.poll(() => on.locator('dialog[open]').count(), { message: `${name}, sent` }).toBe(already);
      await kept(on, name);
    };

    await step(w.confirm);
    await dialog(page, w.pay);
    await dialog(page, w.undo, { textarea: 'سبب' });
    await dialog(page, w.pay);
    await dialog(page, w.cancel, { 'input[inputmode]': '1' });
    await step(w.pack);
    await dialog(page, w.ship);
    await step(w.deliver);
    await dialog(page, w.record, { 'input[inputmode]': '2', textarea: 'سبب' });
    await step(w.arrived);
    await dialog(page, w.inspect, { 'input[inputmode]': '1' });
    await dialog(page, w.takeBack);
    await dialog(page, w.refuse, { textarea: 'سبب' });
    await dialog(page, w.ask, { textarea: 'سبب' });
    /* The second return is refused. */
    await dialog(page, w.record, { 'input[inputmode]': '1', textarea: 'سبب' });
    const returns = page.locator('[aria-labelledby=returns]');
    await returns.getByRole('button', { name: w.refuse, exact: true }).first().waitFor();
    faults.push(...(await walk(page, 60)).faults, ...await narrow(page));

    /* Whoever asked for a refund does not approve it. */
    const second = await open(browser, lang === 'ar' ? 'app-en' : 'app-ar', '/refunds?status=requested', { viewport: VIEW });
    const refund = sql<number>(`SELECT max("RefundId") FROM "OrderRefunds" WHERE "OrderId" = ${order} AND "Status" = 'requested'`);
    await second.goto(`/refunds?refund=${refund}`);
    await second.getByRole('button', { name: theirs.approve, exact: true }).waitFor();
    await dialog(second, theirs.approve);
    await dialog(second, theirs.complete, { 'input[maxlength="100"]': 'TR-1' });

    fs.appendFileSync(NUMBERS, `${JSON.stringify({ lang, dialogs, faults })}\n`);
    expect(faults).toEqual([]);
    await page.context().close();
    await second.context().close();
  });
});
