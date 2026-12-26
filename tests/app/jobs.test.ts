import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { check } from './check.ts';
import { LANGUAGES, open, sql } from './app.ts';

/* LZ-ADM-15 in the application: see how the jobs stand, start one, and see its end and what came of it. */
const words = {
  ar: { job: 'حذف جلسات الدخول القديمة', run: 'تشغيل الآن', finished: 'انتهت المهمة: حذف جلسات الدخول القديمة', result: 'الجلسات المحذوفة: 1', all: /^كل مرات التشغيل/, page: /^السجلات من 1 إلى \d+ من \d+$/ },
  en: { job: 'Delete old sign-in sessions', run: 'Run now', finished: 'The job has finished: Delete old sign-in sessions', result: 'Sessions deleted: 1', all: /^All runs/, page: /^Records 1-\d+ of \d+$/ },
} as const;

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  const w = words[lang];

  test('a job is started by hand, and the page tells its end', async () => {
    sql(`WITH made AS (INSERT INTO "Sessions" ("SessionId", "UserId", "CreatedDate", "LastSeenDate") SELECT 'old-${lang}', min("UserId"), now() - interval '4000 days', now() - interval '4000 days' FROM "Users" RETURNING 1) SELECT count(*) FROM made`);
    const page = await open(browser, `app-${lang}`, '/jobs');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const card = page.getByRole('region', { name: w.job });
    await card.getByRole('button', { name: w.run }).click();
    await page.getByText(w.finished).first().waitFor();
    await card.getByText(w.all).click();
    const [when, , who, result] = await card.locator('tbody tr').first().locator('th, td').allInnerTexts();
    expect(when).toMatch(/^\d\d\/\d\d\/\d{4} \d\d:\d\d$/);
    expect(who).toBe(sql<string>(`SELECT to_json("DisplayName") FROM "Users" WHERE "Username" = 'app-${lang}'`));
    expect(result).toBe(w.result);
    expect(sql<number>(`SELECT count(*) FROM "Sessions" WHERE "SessionId" = 'old-${lang}'`)).toBe(0);
    await check(page, errors);
    await page.context().close();
  });

  test('who may only look at products sees no jobs', async () => {
    const page = await open(browser, 'demo-viewer', '/jobs');
    expect(await page.locator('#jobs').count()).toBe(0);
    await page.context().close();
  });

  test('the line below a list counts in words that fit every number', async () => {
    const page = await open(browser, `app-${lang}`, '/orders');
    await expect.poll(async () => (await page.locator('.slick-pg-stat').innerText()).replaceAll(/[\u200E\u200F\u2066-\u2069,]/g, '').trim()).toMatch(w.page);
    await page.context().close();
  });
});
