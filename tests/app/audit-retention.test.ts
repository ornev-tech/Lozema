import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';

/* AD-05.2: how long the audit log is kept, the holds, and the archive, used on the pages and read back from the database. */
const WORDS = {
  ar: { period: 'مدة الحفظ', save: 'حفظ المدة', add: 'تعليق جديد', place: 'تعليق الحذف', reason: 'السبب', release: 'رفع التعليق', inForce: 'ساري', released: 'مرفوع', archive: 'مع الأرشيف' },
  en: { period: 'Retention period', save: 'Save period', add: 'New hold', place: 'Place hold', reason: 'Reason', release: 'Release hold', inForce: 'In force', released: 'Released', archive: 'With the archive' },
};
const YEARS = { ar: 7, en: 10 };

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];

  test('a changed period and a hold are stored, and every step is in the audit log', async () => {
    const page = await open(browser, `app-${lang}`, '/audit/retention');
    const lastEntry = sql<number>('SELECT coalesce(max("AuditEntryId"), 0) FROM "AuditEntries"');

    await page.getByRole('combobox', { name: w.period }).selectOption(String(YEARS[lang]));
    await page.getByRole('button', { name: w.save }).click();
    await expect.poll(() => sql<number>('SELECT "Years" FROM "AuditRetention"')).toBe(YEARS[lang]);

    const reason = `قضية (Case) ${lang} 12/2026`;
    await page.getByRole('button', { name: w.add }).click();
    const panel = page.getByRole('dialog');
    await panel.getByLabel(w.reason).fill(reason);
    await panel.getByRole('button', { name: w.place }).click();
    await panel.waitFor({ state: 'detached' });
    const hold = page.getByRole('listitem').filter({ hasText: reason });
    expect(await hold.textContent()).toContain(w.inForce);

    await hold.getByRole('button', { name: w.release }).click();
    await panel.getByLabel(w.reason).fill('closed');
    await panel.getByRole('button', { name: w.release }).click();
    await panel.waitFor({ state: 'detached' });
    expect(await hold.textContent()).toContain(w.released);
    expect(sql<string>(`SELECT to_json("ReleaseReason") FROM "AuditHolds" WHERE "Reason" = '${reason}'`)).toBe('closed');

    const recorded = sql<string[]>(`SELECT json_agg("Changes"::text) FROM "AuditEntries" WHERE "AuditEntryId" > ${lastEntry} AND "Username" = 'app-${lang}' AND "RecordType" LIKE 'Audit.%'`);
    expect(recorded).toHaveLength(3);
    await page.context().close();
  });

  test('an entry older than 12 months is found only with the archive', async () => {
    const name = `قديم ${lang}`;
    sql(`WITH old AS (INSERT INTO "AuditEntries" ("Time", "UserId", "Username", "Action", "RecordType", "RecordId", "RecordName", "Changes")
      VALUES (now() - interval '3 years', 1, 'app-${lang}', 'Update', 'Sales.Product', 'old-${lang}', '${name}', '[{"Field":"Price","Type":"number","Old":1,"New":2}]') RETURNING 1) SELECT count(*) FROM old`);
    const page = await open(browser, `app-${lang}`, '/');
    /* The server starts the same job by itself once a day. */
    await call(page, 'Jobs/Run', { Key: 'audit-archive' });
    await expect.poll(() => sql<number>(`SELECT count(*) FROM "AuditArchive" WHERE "RecordName" = '${name}'`)).toBe(1);

    const answer = (withArchive: boolean) => page.waitForResponse(r => r.url().endsWith('/Services/Audit/AuditEntry/List') && r.request().postData()!.includes(`"WithArchive":${withArchive}`)).then(r => r.json() as Promise<{ TotalCount: number }>);
    const [recent] = await Promise.all([answer(false), page.goto(`/audit?q=${encodeURIComponent(name)}`)]);
    expect(recent.TotalCount).toBe(0);
    const [all] = await Promise.all([answer(true), page.getByRole('button', { name: w.archive }).click()]);
    expect(all.TotalCount).toBe(1);
    const entries = page.locator('.slick-row .host-open');
    await expect.poll(() => entries.count()).toBe(1);
    await page.context().close();
  });
});
