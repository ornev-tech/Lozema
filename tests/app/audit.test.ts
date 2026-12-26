import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

/* What the owner looks at to close finding F-002: every stored entry as the database holds it, and its picture beside it. */
const EVIDENCE = path.join(ROOT, 'artifacts/audit-examples');

/* F-002 and AD-05.2. Real changes through the real services, read back from the database, and compared with what a person sees on
   the page of the audit log. The finding itself is closed only by the owner. */
interface Change { Field: string; Type: string; Old?: string | number | boolean; New?: string | number | boolean; OldText?: string; NewText?: string }
interface Stored { id: number; action: string; changes: Change[] }

const WORDS = {
  ar: { yes: 'نعم', no: 'لا', empty: 'فارغ', removed: 'محذوف', draft: 'مسودة', active: 'متاح للبيع', stopped: 'موقوف' },
  en: { yes: 'Yes', no: 'No', empty: 'Empty', removed: 'Removed', draft: 'Draft', active: 'On sale', stopped: 'Stopped' },
};

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

/** Creates, changes and deletes records with values that are easy to turn around: mixed directions, signs, brackets, empty ones. */
async function makeChanges(page: Page, mark: string) {
  const save = async (service: string, request: object) => (await call<{ EntityId?: number }>(page, service, request)).EntityId!;
  const chairs = await save('Sales/Category/Create', { Entity: { ArabicName: `كراسي ${mark}` } });
  const tables = await save('Sales/Category/Create', { Entity: { ArabicName: `طاولات (Tables) ${mark}` } });
  const id = await save('Sales/Product/Create', { Entity: { Code: `${mark.slice(2)}-971007`, ArabicName: `كرسي ${mark} 120 × 60`, CategoryId: chairs, Price: 1120, AvailableSince: '2026-12-22' } });
  const [{ WarehouseId }] = sql<[{ WarehouseId: number }]>('SELECT json_agg("Warehouses") FROM "Warehouses" WHERE "IsDefault"');
  await call(page, 'Inventory/Stock/Receive', { RequestId: crypto.randomUUID(), ProductId: id, WarehouseId, Quantity: 1250 });
  await call(page, 'Inventory/Stock/Count', { RequestId: crypto.randomUUID(), ProductId: id, WarehouseId, Was: 1250, Quantity: 0, Reason: mark });
  await save('Sales/Product/Update', { EntityId: id, Entity: { EnglishName: 'Desk (120 × 60)', CategoryId: tables, Price: 1090.5, Cost: 640, TaxRate: 0, LowStockLimit: 10, AvailableSince: '2027-01-03', Note: 'خصم 15% حتى 03/01/2027', Version: 1 } });
  await save('Sales/Product/Update', { EntityId: id, Entity: { Code: `${mark.slice(2)}-972008`, EnglishName: 'كرسي Desk (كبير)', Status: 'active', Note: '+966 11 234 5678', Version: 2 } });
  await save('Sales/Product/Update', { EntityId: id, Entity: { EnglishName: null, Status: 'stopped', Cost: null, LowStockLimit: null, AvailableSince: null, Note: '', Version: 3 } });
  await save('Sales/Product/Delete', { ProductIds: [id] });
  return id;
}

/** What a person reads in one entry, and what is wrong with where it stands. */
const readPanel = (page: Page, rtl: boolean) => page.locator('.host-changes').evaluate((table, isRtl) => {
  const box = (e: Element) => e.getBoundingClientRect();
  const before = (a: Element, b: Element) => (isRtl ? box(a).left >= box(b).right - 1 : box(a).right <= box(b).left + 1) || box(a).bottom <= box(b).top + 1;
  const seen = (e: Element) => e.textContent.replace(/[‎‏]/g, '');
  const problems: string[] = [];
  const rows = [...table.querySelectorAll('tbody tr')].map(row => {
    const field = seen(row.querySelector('th')!);
    const root = row.querySelector('.lz-change')!;
    for (const bdi of root.querySelectorAll('bdi')) if (!/\p{L}/u.test(bdi.textContent)) {
      const text = bdi.firstChild!;
      const at = [...text.textContent!].map((_, i) => { const r = document.createRange(); r.setStart(text, i); r.setEnd(text, i + 1); return r.getBoundingClientRect(); });
      if (at.some((x, i) => i > 0 && x.top === at[i - 1]!.top && x.left < at[i - 1]!.left)) problems.push(`${field}: ${bdi.textContent} is turned around`);
    }
    const parts = [...root.querySelectorAll(':scope > :not(.lz-sr)')];
    if (parts.length === 1) return { from: undefined, to: seen(parts[0]!) };
    const [first, arrow, second] = parts as [Element, Element, Element];
    if (!before(first, arrow) || !before(arrow, second)) problems.push(`${field}: the old value does not come first`);
    if (getComputedStyle(arrow).transform !== (isRtl ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none')) problems.push(`${field}: the arrow points to the old value`);
    return { from: seen(first), to: seen(second) };
  });
  return { rows, problems };
}, rtl);

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];
  const named = w as Record<string, string>;
  /* Written apart from the page, from what the database holds. */
  const readable = (change: Change, value: Change['Old'], text?: string): string => {
    if (text) return text;
    if (change.Field === 'Status') return named[String(value)]!;
    if (typeof value === 'boolean') return value ? w.yes : w.no;
    if (typeof value === 'number') return value.toLocaleString('en-US');
    return change.Type === 'date' ? String(value).split('-').toReversed().join('/') : String(value);
  };

  test('every stored change is on the page: the right values, the old one first, in the direction of the reader', async () => {
    const page = await open(browser, `app-${lang}`, '/');
    const mark = `AU${lang.toUpperCase()}`;
    const id = await makeChanges(page, mark);
    fs.mkdirSync(EVIDENCE, { recursive: true });
    const stored = sql<Stored[]>(`SELECT json_agg(json_build_object('id', "AuditEntryId", 'action', "Action", 'changes', "Changes") ORDER BY "AuditEntryId" DESC) FROM "AuditEntries" WHERE "RecordType" = 'Sales.Product' AND "RecordId" = '${id}'`);
    expect(stored.map(e => e.action)).toEqual(['Delete', 'Update', 'Update', 'Update', 'Update', 'Update', 'Insert']);

    await page.goto(`/audit?type=Sales.Product&q=${encodeURIComponent(`كرسي ${mark}`)}`);
    const entries = page.locator('.slick-row .host-open');
    await expect.poll(() => entries.count()).toBe(stored.length);
    let compared = 0;
    for (const [i, entry] of stored.entries()) {
      await entries.nth(i).click();
      const panel = page.getByRole('dialog');
      await panel.locator('.host-changes').waitFor();
      const { rows, problems } = await readPanel(page, lang === 'ar');
      expect(problems).toEqual([]);
      expect(rows, `${entry.action} ${entry.id}`).toEqual(entry.changes.map(change => {
        const isSet = (value: Change['Old']) => value !== undefined && value !== '';
        const to = isSet(change.New) ? readable(change, change.New, change.NewText) : w.removed;
        return entry.action === 'Insert' ? { from: undefined, to } : { from: isSet(change.Old) ? readable(change, change.Old, change.OldText) : w.empty, to };
      }));
      compared += rows.length;
      const name = path.join(EVIDENCE, `${lang}-${stored.length - i}-${entry.action.toLowerCase()}`);
      await panel.screenshot({ path: `${name}.png`, animations: 'disabled' });
      fs.writeFileSync(`${name}.json`, JSON.stringify(entry, null, 2));
      await page.keyboard.press('Escape');
      await panel.waitFor({ state: 'detached' });
    }
    expect(compared).toBeGreaterThan(30);
    await page.context().close();
  });
});

test.each(LANGUAGES)('the name of a person in an entry shows who that is, and leads there: %s', async lang => {
  const page = await open(browser, `app-${lang}`, '/');
  await call(page, 'Sales/Category/Create', { Entity: { ArabicName: `بطاقة ${lang}` } });
  await page.goto(`/audit?type=Sales.Category&q=${encodeURIComponent(`بطاقة ${lang}`)}`);
  await page.locator('.slick-row .host-open').first().click();
  const name = page.getByRole('dialog').getByRole('link', { name: `app-${lang}` });
  await name.hover();
  const card = page.locator('.lz-hover-card');
  const [person] = sql<[{ name: string; role: string }]>(`SELECT json_agg(json_build_object('name', u."DisplayName", 'role', r."RoleName")) FROM "Users" u JOIN "UserRoles" l USING ("UserId") JOIN "Roles" r USING ("RoleId") WHERE u."Username" = 'app-${lang}'`);
  await card.getByText(person.name, { exact: true }).waitFor();
  expect(await card.innerText()).toContain(person.role);
  /* Escape closes the card and leaves the entry open. */
  await page.keyboard.press('Escape');
  await card.waitFor({ state: 'detached' });
  await name.click();
  await page.waitForURL('**/people?**');
  await page.locator('.slick-row').first().waitFor();
  expect(await page.locator('.slick-row').count()).toBe(1);
  await page.context().close();
});
