import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

/* AD-02.3: search and filters among 500 people. Every tenth is switched off, every fifth is an editor, and the search finds a name however it is written. */
const PEOPLE = 500;
const WORDS = { ar: { role: 'الدور', status: 'الحالة' }, en: { role: 'Role', status: 'Status' } };
/** The most that a person waits for an answer of the server, in milliseconds. */
const PATIENCE = 500;

let browser: Browser;
let editor = 0;
beforeAll(async () => {
  browser = await launch();
  editor = sql<number>(`SELECT to_json("RoleId") FROM "Roles" WHERE "RoleKey" = 'editor'`);
  sql(`WITH u AS (
      INSERT INTO "Users" ("Username", "NormalizedUsername", "DisplayName", "Email", "NormalizedEmail", "Source", "PasswordHash", "PasswordSalt", "IsActive", "InsertDate", "InsertUserId")
      SELECT 'many-' || i, 'MANY-' || i, CASE WHEN i % 2 = 0 THEN 'أحمد الجمع ' ELSE 'إيمان الجمع ' END || i, 'many-' || i || '@example.com', 'MANY-' || i || '@EXAMPLE.COM', 'site', '', '', CASE WHEN i % 10 = 0 THEN 0 ELSE 1 END, now(), 0
      FROM generate_series(1, ${PEOPLE}) i RETURNING "UserId", "Username"),
    r AS (INSERT INTO "UserRoles" ("UserId", "RoleId") SELECT "UserId", ${editor} FROM u WHERE split_part("Username", '-', 2)::int % 5 = 0)
    SELECT count(*) FROM u`);
});
afterAll(async () => {
  sql(`WITH u AS (DELETE FROM "UserRoles" WHERE "UserId" IN (SELECT "UserId" FROM "Users" WHERE "Username" LIKE 'many-%') RETURNING 1) SELECT count(*) FROM u`);
  sql(`WITH u AS (DELETE FROM "Users" WHERE "Username" LIKE 'many-%' RETURNING 1) SELECT count(*) FROM u`);
  await browser?.close();
});

const total = (page: Page) => page.locator('.slick-pager, .s-SlickPager, .slick-pg-stat').first().innerText().then(all => all.split('\n')[0]!);
const expectTotal = (page: Page, count: number) => expect.poll(() => total(page)).toMatch(new RegExp(`(^|\\D)${count}(\\D|$)`));

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];
  test('search, role, status and conditions find the right people, together and alone', async () => {
    const page = await open(browser, `app-${lang}`, '/people');
    const search = page.locator('#filters input').first();
    const look = async (words: string) => { await search.fill(words); await search.press('Enter'); };
    /* Without the hamza that the names are stored with. */
    await look('احمد الجمع');
    await expectTotal(page, 250);
    await page.getByLabel(w.role, { exact: true }).selectOption(String(editor));
    await expectTotal(page, 50);
    await page.getByLabel(w.status, { exact: true }).selectOption('off');
    await expectTotal(page, 50);
    await look('ايمان الجمع');
    await expect.poll(() => page.locator('.slick-row').count()).toBe(0);
    await page.getByLabel(w.status, { exact: true }).selectOption('active');
    await expectTotal(page, 50);
    await look('many-499');
    await expect.poll(() => page.locator('.slick-row').count()).toBe(0);
    await page.getByLabel(w.role, { exact: true }).selectOption('');
    await expect.poll(() => page.locator('.slick-row').count()).toBe(1);
    expect(await page.locator('.slick-row').innerText()).toContain('many-499@example.com');
    /* The address keeps it all, so a reload shows the same person. */
    await page.reload();
    await expect.poll(() => page.locator('.slick-row').count()).toBe(1);
    await page.context().close();
  });

  test('the server answers each question among them quickly, and turning pages leaves nobody out', async () => {
    const page = await open(browser, `app-${lang}`, '/people');
    const times: number[] = [];
    const ask = async (request: object) => {
      const start = performance.now();
      const answer = await call<{ TotalCount: number; Entities: { UserId: number }[] }>(page, 'Administration/User/List', request);
      times.push(performance.now() - start);
      return answer;
    };
    await ask({ Take: 100 });
    times.length = 0;
    expect((await ask({ ContainsText: 'الجمع', Take: 100, Sort: ['DisplayName'] })).TotalCount).toBe(PEOPLE);
    expect((await ask({ ContainsText: 'الجمع', RoleId: editor, Take: 100, Sort: ['RoleNames'] })).TotalCount).toBe(100);
    expect((await ask({ ContainsText: 'الجمع', EqualityFilter: { IsActive: 0 }, Take: 100, Sort: ['LastSignIn DESC'] })).TotalCount).toBe(50);
    const seen = new Set<number>();
    for (let skip = 0; skip < PEOPLE; skip += 100) for (const one of (await ask({ ContainsText: 'الجمع', Skip: skip, Take: 100, Sort: ['IsActive'] })).Entities) seen.add(one.UserId);
    expect(seen.size).toBe(PEOPLE);
    expect(times.toSorted((a, b) => a - b)[Math.floor(times.length / 2)]).toBeLessThan(PATIENCE);
    await page.context().close();
  });
});
