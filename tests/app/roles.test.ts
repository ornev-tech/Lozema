import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { check } from './check.ts';

/* LZ-SEL-10 in the application: choose people for a role, see them in it, and take the role away again. */
const words = {
  ar: { add: 'إضافة مستخدمين', choose: /^اختيار مستخدمين لدور/, given: 'أُعطي الدور لعدد 2 من المستخدمين.', take: (name: string) => `إزالة الدور من ${name}`, undo: 'تراجع', you: /أنت/ },
  en: { add: 'Add people', choose: /^Choose people for the role/, given: 'Role given to people: 2.', take: (name: string) => `Take the role away from ${name}`, undo: 'Undo', you: /This is you/ },
} as const;

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

describe.each(LANGUAGES)('%s', lang => {
  const w = words[lang];
  const role = `picker-${lang}`;
  const has = () => sql<string[]>(`SELECT coalesce(json_agg(u."Username" ORDER BY u."Username"), '[]') FROM "UserRoles" l JOIN "Users" u USING ("UserId") JOIN "Roles" r USING ("RoleId") WHERE r."RoleKey" = '${role}'`);

  test('two people get a role from the list of everyone, and one loses it again', async () => {
    sql(`WITH made AS (INSERT INTO "Roles" ("RoleKey", "RoleName", "InsertDate", "InsertUserId") SELECT '${role}', '${role}', now(), min("UserId") FROM "Users" RETURNING 1) SELECT count(*) FROM made`);
    const page = await open(browser, `app-${lang}`, '/roles');
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const count = page.getByRole('button', { name: new RegExp(`${role}$`) }).filter({ hasText: /^\d+$/ });
    await count.click();
    const panel = page.getByRole('dialog').first();
    await panel.getByRole('button', { name: w.add }).click();
    const picker = page.getByRole('dialog', { name: w.choose });
    const box = (name: string) => picker.getByRole('row').filter({ hasText: name }).getByRole('checkbox');
    /* The own name cannot be chosen, and what is chosen stays while another search runs. */
    await picker.getByRole('searchbox').fill(`app-${lang}`);
    await picker.getByText(w.you).waitFor();
    expect(await box(`app-${lang}`).isDisabled()).toBe(true);
    for (const name of ['demo-editor', 'demo-viewer']) {
      await picker.getByRole('searchbox').fill(name);
      await expect.poll(() => picker.locator('tbody tr').count()).toBe(1);
      await box(name).check();
    }
    await picker.locator('button[type=submit]').click();
    await page.getByText(w.given).first().waitFor();
    expect(has()).toEqual(['demo-editor', 'demo-viewer']);
    await expect.poll(() => panel.locator('.lz-items > li').count()).toBe(2);
    await expect.poll(() => count.innerText()).toBe('2');

    const viewer = sql<string>(`SELECT to_json("DisplayName") FROM "Users" WHERE "Username" = 'demo-viewer'`);
    await panel.getByRole('button', { name: w.take(viewer) }).click();
    await expect.poll(has).toEqual(['demo-editor']);
    await page.getByRole('button', { name: w.undo }).click();
    await expect.poll(has).toEqual(['demo-editor', 'demo-viewer']);
    await check(page, errors);
    await page.context().close();
  });
});
