import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';

let browser: Browser;
beforeAll(async () => {
  /* People of its own: the other files sign in as the administrators at the same time, and each of them would then be the newest session. */
  sql(`WITH made AS (
    INSERT INTO "Users" ("Username", "NormalizedUsername", "Language", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
    SELECT replace("Username", 'app', 'session'), replace("NormalizedUsername", 'APP', 'SESSION'), "Language", 'Session Test', "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive"
    FROM "Users" WHERE "Username" IN ('app-ar', 'app-en') RETURNING 1) SELECT count(*) FROM made`);
  browser = await launch();
});
afterAll(async () => { await browser?.close(); });

const WORDS = {
  ar: { soon: 'ستنتهي جلستك قريبًا', stay: 'البقاء مسجّلًا', over: 'انتهت جلستك' },
  en: { soon: 'Your session ends soon', stay: 'Stay signed in', over: 'Your session has ended' },
};
/* Each person of this file signs in once. */
const OWN = (person: string) => `"UserId" = (SELECT "UserId" FROM "Users" WHERE "Username" = '${person}')`;
const lastUsedBefore = (person: string, seconds: number) => sql(`WITH x AS (UPDATE "Sessions" SET "LastSeenDate" = now() - interval '${seconds} seconds' WHERE ${OWN(person)} RETURNING 1) SELECT count(*) FROM x`);
const unusedFor = (person: string) => sql<number>(`SELECT floor(extract(epoch FROM now() - "LastSeenDate")) FROM "Sessions" WHERE ${OWN(person)}`);
const dialog = (page: Page) => page.locator('dialog[open]');

/* IM-04.4, warning before the session ends. A session has 30 minutes without use. */
test.each(LANGUAGES)('people are told before their session ends and lose nothing: %s', async lang => {
  const w = WORDS[lang];
  const person = `session-${lang}` as const;
  const page = await open(browser, person, '/');
  await page.clock.install();
  await page.goto('/account/profile');
  const field = page.locator('#displayName');
  await field.fill('typed and not saved');

  /* Nothing is said while there is time, and looking at the clock is not use. */
  lastUsedBefore(person, 20 * 60);
  const asked = page.waitForResponse(answer => new URL(answer.url()).pathname === '/account/session');
  await page.clock.fastForward('05:01');
  expect(await (await asked).json()).toMatchObject({ secondsLeft: expect.closeTo(600, -2) });
  expect(unusedFor(person)).toBeGreaterThanOrEqual(1200);
  expect(await dialog(page).count()).toBe(0);

  /* Eight minutes later it is time. */
  lastUsedBefore(person, 28 * 60 + 20);
  await page.clock.fastForward('08:05');
  await dialog(page).getByText(w.soon).first().waitFor();
  await dialog(page).getByRole('button', { name: w.stay }).click();
  await dialog(page).waitFor({ state: 'detached' });
  expect(unusedFor(person)).toBeLessThan(30);
  expect(await field.inputValue()).toBe('typed and not saved');

  /* The person went away. The page says that the session is over and keeps what was typed. */
  lastUsedBefore(person, 31 * 60);
  await page.clock.fastForward('29:00');
  await dialog(page).getByText(w.over).first().waitFor();
  expect(await dialog(page).getByRole('link').getAttribute('href')).toContain('/account/sign-in');
  expect(await field.inputValue()).toBe('typed and not saved');
  await page.context().close();
});
