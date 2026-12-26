import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* LZ-ADM-14 in the application: arrange the dashboard with the keyboard and by dragging, and find it again on the next visit. */
const words = {
  ar: { arrange: 'ترتيب اللوحة', stop: 'إنهاء الترتيب', add: 'إضافة جزء', activity: 'أحدث التغييرات', status: 'الطلبات حسب الحالة', later: 'نقل للخلف', remove: 'إزالة', width: /^العرض/, full: 'عرض الصفحة كله', half: 'نصف الصفحة', standard: 'الترتيب الأصلي', progress: 'تقدّم الطلبات', enough: 'منتجات بمخزون كافٍ' },
  en: { arrange: 'Arrange', stop: 'Stop arranging', add: 'Add a part', activity: 'Latest changes', status: 'Orders by status', later: 'Move back', remove: 'Remove', width: /^Width/, full: 'Full width', half: 'Half of the page', standard: 'Standard arrangement', progress: 'Progress of orders', enough: 'Products with enough stock' },
} as const;

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const shown = (page: Page) => page.locator('[data-part]').evaluateAll(parts => parts.map(part => `${(part as HTMLElement).dataset['part']}:${(part as HTMLElement).dataset['size']}`).join(' '));
/* Empty for a person without a row, which means the standard dashboard. */
const stored = (person: string) => sql<string>(`SELECT to_json(coalesce(string_agg((part->>'Key') || ':' || (part->>'Size'), ' '), '')) FROM "DashboardBoards" b JOIN "Users" u USING ("UserId"), json_array_elements(b."Parts"::json) part WHERE u."Username" = '${person}'`);
const STANDARD = 'sales:2 orders:1 average:1 chart:4 latest:4 categories:2 restock:2';

test('the products to order again show what can still be sold, the fewest first', async () => {
  const least = sql<string[]>(`SELECT json_agg("Code" || ' ' || available ORDER BY available, "ProductId") FROM (
    SELECT "ProductId", "Code", sum("OnHand" - "Reserved") AS available, "LowStockLimit" FROM "Products" JOIN "WarehouseStock" USING ("ProductId") WHERE "Status" = 'active' GROUP BY 1
    HAVING sum("OnHand" - "Reserved") = 0 OR sum("OnHand" - "Reserved") < "LowStockLimit" ORDER BY 3, 1 LIMIT 5) t`);
  const page = await open(browser, 'app-en', '/dashboard');
  /* Without a limit there is no meter, and such a product is in the list only when nothing is left. */
  const rows = page.locator('[data-part=restock] li');
  await rows.first().waitFor();
  expect(await rows.evaluateAll(all => all.map(row => `${row.querySelector('small .lz-num')!.textContent} ${row.querySelector('meter')?.value ?? 0}`))).toEqual(least);
  await page.context().close();
});

describe.each(LANGUAGES)('%s', lang => {
  const w = words[lang];
  const person = `app-${lang}` as const;

  test('a person arranges the dashboard and finds it again', async () => {
    /* So high that nothing has to scroll while a part is dragged. */
    const page = await open(browser, person, '/dashboard', { viewport: { width: 1280, height: 2400 } });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const part = (key: string) => page.locator(`[data-part=${key}]`);
    await page.getByRole('button', { name: w.arrange }).click();
    await page.getByRole('button', { name: w.stop }).waitFor();
    expect(await shown(page)).toBe(STANDARD);

    /* Only with the keyboard: the focus stays on the button of the part that moved. */
    const later = part('sales').getByRole('button', { name: w.later });
    await later.focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => shown(page)).toBe('orders:1 sales:2 average:1 chart:4 latest:4 categories:2 restock:2');
    expect(await later.evaluate(button => button === document.activeElement)).toBe(true);
    await page.keyboard.press('Enter');

    await part('chart').getByRole('button', { name: w.remove }).click();
    await part('latest').getByRole('button', { name: w.width }).click();
    await page.getByRole('menuitemradio', { name: w.half }).click();
    for (const name of [w.status, w.activity]) {
      await page.getByRole('button', { name: w.add }).click();
      await page.getByRole('menuitem', { name }).click();
    }
    await part('activity').locator('.lz-feed > li').first().waitFor();
    /* By dragging: the last one to the place of the first. */
    await part('activity').dragTo(part('orders'), { sourcePosition: { x: 5, y: 5 }, targetPosition: { x: 5, y: 5 } });
    const arranged = 'activity:2 orders:1 average:1 sales:2 latest:2 categories:2 restock:2 status:2';
    await expect.poll(() => shown(page)).toBe(arranged);
    await expect.poll(() => stored(person)).toBe(arranged);
    await check(page, errors);
    await page.getByRole('button', { name: w.stop }).click();
    await page.context().close();

    const next = await open(browser, person, '/dashboard');
    expect(await shown(next)).toBe(arranged);
    /* The ring says how many orders there are, and the feed shows the newest entries of the audit log. Other tests add orders and
       entries meanwhile, so each try loads the page again and compares it with the rows of that moment. */
    await expect.poll(async () => {
      await next.reload();
      const ring = await next.locator('[data-part=status] .lz-ring bdi').innerText();
      const entries = next.locator('[data-part=activity] .lz-feed > li');
      await entries.first().waitFor();
      return { orders: Number(ring.replaceAll(/\D/g, '')) - sql<number>('SELECT count(*) FROM "Orders"'), entries: await entries.count() - sql<number>('SELECT least(count(*), 5) FROM "AuditEntries"') };
    }, { timeout: 20_000 }).toEqual({ orders: 0, entries: 0 });
    await check(next, []);
    await next.setViewportSize({ width: 1280, height: 800 });
    await next.getByRole('button', { name: w.arrange }).click();
    await next.getByRole('button', { name: w.standard }).click();
    await expect.poll(() => shown(next)).toBe(STANDARD);
    await expect.poll(() => stored(person)).toBe('');
    await next.context().close();
  });

  test('the progress of the orders, and the products with enough stock', async () => {
    const page = await open(browser, person, '/dashboard?days=365', { viewport: { width: 1280, height: 2400 } });
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    /* How far a product is below its limit. */
    const lowest = sql<{ available: number; limit: number }[]>(`SELECT json_agg(t) FROM (SELECT s."Available" AS available, p."LowStockLimit" AS "limit" FROM "Products" p JOIN (SELECT "ProductId", sum("OnHand" - "Reserved")::int AS "Available" FROM "WarehouseStock" GROUP BY 1) s USING ("ProductId")
      WHERE p."Status" = 'active' AND (s."Available" = 0 OR s."Available" < p."LowStockLimit") ORDER BY 1 LIMIT 1) t`)[0]!;
    const meter = page.locator('[data-part=restock] meter').first();
    await expect.poll(() => meter.evaluate((one: HTMLMeterElement) => ({ available: one.value, limit: one.max }))).toEqual(lowest);
    await page.getByRole('button', { name: w.arrange }).click();
    for (const name of [w.progress, w.enough]) {
      await page.getByRole('button', { name: w.add }).click();
      await page.getByRole('menuitem', { name }).click();
    }
    await page.getByRole('button', { name: w.stop }).click();
    const steps = page.locator('[data-part=progress] .lz-funnel > li');
    await expect.poll(() => steps.count()).toBe(5);
    /* The first step has the drafts too, the second is the number of orders above, and no step has more than the one before. The gauge shows the
       products with enough stock of all active ones. Other tests add and cancel orders meanwhile, so each try loads the page again and compares what it shows at that moment. */
    const number = (text: string) => Number(text.replaceAll(/\D/g, ''));
    await expect.poll(async () => {
      await page.reload();
      await steps.first().waitFor();
      const numbers = (await steps.locator('strong').allInnerTexts()).map(number);
      const orders = number(await page.locator('[data-part=orders] .lz-kpi-value').innerText());
      const gauge = await page.locator('[data-part=enough] meter').evaluate((one: HTMLMeterElement) => [one.value, one.max]);
      const [active, low] = sql<[number, number]>(`SELECT json_build_array(count(*), count(*) FILTER (WHERE s."Available" = 0 OR s."Available" < p."LowStockLimit")) FROM "Products" p JOIN (SELECT "ProductId", sum("OnHand" - "Reserved") AS "Available" FROM "WarehouseStock" GROUP BY 1) s USING ("ProductId") WHERE p."Status" = 'active'`);
      return { steps: numbers.length, more: orders > 0, second: numbers[1]! - orders, falls: numbers.every((one, at) => at === 0 || one <= numbers[at - 1]!), enough: gauge[0]! - (active - low), active: gauge[1]! - active };
    }, { timeout: 20_000 }).toEqual({ steps: 5, more: true, second: 0, falls: true, enough: 0, active: 0 });
    await check(page, errors);
    await page.setViewportSize({ width: 1280, height: 800 });
    await page.getByRole('button', { name: w.arrange }).click();
    await page.getByRole('button', { name: w.standard }).click();
    await expect.poll(() => stored(person)).toBe('');
    await page.context().close();
  });
});
