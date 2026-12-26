import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

/* SEC-09 and SEC-10. Somebody writes a script into every text that the application keeps. No page may run it, and no page may need
   anything that the content security policy forbids. */
const SCRIPT = `<img src=x onerror="window.ranScript=1"><script>window.ranScript=1</script>"'`;
interface Seen { violations: string[]; ran: boolean; strange: number }
declare global { interface Window { ranScript?: number; seenViolations?: string[] } }

let browser: Browser;
const records = { product: 0, order: 0 };
beforeAll(async () => {
  browser = await launch();
  const page = await open(browser, 'app-ar', '/');
  const save = async (service: string, Entity: object) => (await call<{ EntityId: number }>(page, service, { Entity })).EntityId;
  const category = await save('Sales/Category/Create', { ArabicName: `فئة ${SCRIPT}`, EnglishName: `Category ${SCRIPT}` });
  records.product = await save('Sales/Product/Create', { Code: 'XS-970001', ArabicName: `منتج ${SCRIPT}`, EnglishName: `Product ${SCRIPT}`, Note: SCRIPT, CategoryId: category, Price: 1, Stock: 1 });
  await save('Administration/Role/Create', { RoleKey: 'script', RoleName: `دور ${SCRIPT}` });
  await save('Administration/User/Create', { Username: 'script-person', DisplayName: `شخص ${SCRIPT}`, Password: inject('app').password });
  for (const List of ['products', 'orders']) await call(page, 'Settings/SavedView/Save', { List, Name: `V ${SCRIPT}`.slice(0, 60), Shared: true, Content: '?q=XS' });
  /* No screen writes an order yet. */
  records.order = sql<number>(`WITH o AS (INSERT INTO "Orders" ("CustomerName", "OrderDate", "Status", "Payment", "Total", "InsertDate", "InsertUserId")
    SELECT 'عميل ${SCRIPT.replaceAll("'", "''")}', now(), 'new', "Payment", 5000, now(), 1 FROM "Orders" LIMIT 1 RETURNING "OrderId") SELECT to_json("OrderId") FROM o`);
  await page.context().close();
});
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  test('no page runs a stored script or breaks the content security policy', async () => {
    const page = await open(browser, `app-${lang}`, '/');
    await page.addInitScript(() => {
      window.seenViolations = [];
      document.addEventListener('securitypolicyviolation', e => { window.seenViolations!.push(`${e.effectiveDirective}: ${e.blockedURI} ${e.sourceFile}:${e.lineNumber}`); });
    });
    const errors: string[] = [];
    page.on('pageerror', e => errors.push(`${page.url()}: ${e.message}`));
    const menu = await page.locator('nav a[href^="/"]:not([href^="/library/"])').evaluateAll(links => [...new Set(links.map(a => a.getAttribute('href')!))]);
    expect(menu.length).toBeGreaterThanOrEqual(14);
    const addresses = [...menu, '/products?q=XS-970001', '/products/new', `/products/${records.product}`, `/orders/${records.order}`, `/orders?q=${encodeURIComponent('عميل <img')}`,
      `/audit?q=${encodeURIComponent('ranScript')}`, `/people?q=script-person`, `/products?q=${encodeURIComponent(SCRIPT)}`];
    let shown = 0;
    for (const address of addresses) {
      await page.goto(address, { waitUntil: 'networkidle' });
      if (address.startsWith('/audit?')) {
        await page.locator('.host-open').first().click();
        await page.locator('.host-changes').waitFor();
      }
      const seen = await page.evaluate((): Seen => ({
        violations: window.seenViolations!, ran: window.ranScript !== undefined,
        strange: document.querySelectorAll('img[src="x"], [onerror]').length + [...document.querySelectorAll('body script')].filter(s => s.textContent.startsWith('window.ranScript')).length,
      }));
      expect(seen, address).toEqual({ violations: [], ran: false, strange: 0 });
      if ((await page.locator('body').innerText()).includes('onerror=')) shown++;
    }
    /* The words of the script are on the pages as plain text, or this test has looked at the wrong ones. */
    expect(shown).toBeGreaterThanOrEqual(5);
    expect(errors).toEqual([]);

    /* And the test would have seen it: written into the page as HTML, the policy stops the script and says so. */
    await page.evaluate(html => { document.body.insertAdjacentHTML('beforeend', html); }, SCRIPT);
    await expect.poll(() => page.evaluate(() => window.seenViolations!.length)).toBeGreaterThan(0);
    expect(await page.evaluate(() => [window.ranScript, document.querySelectorAll('img[src="x"]').length])).toEqual([undefined, 1]);
    await page.context().close();
  }, 120_000);
});
