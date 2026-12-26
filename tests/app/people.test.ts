import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open } from './app.ts';

/* AD-05.4 and IM-03.3. An invitation from the first press to the first page of the new person, what the bell says about it,
   and the page with that person's sign-ins, where the session is ended. */
const WORDS = {
  ar: { invite: 'دعوة مستخدم', create: 'إنشاء الدعوة', done: 'تم', name: 'نوال الهاجري', bell: 'قُبلت دعوتك إلى نوال الهاجري', readAll: 'تحديد الكل كمقروء', open: 'مفتوحة', endAll: 'إنهاء كل الجلسات', ended: 'أنهاها مسؤول', warehouses: 'المستودعات', save: 'حفظ' },
  en: { invite: 'Invite a user', create: 'Create invitation', done: 'Done', name: 'Grace Field', bell: 'Grace Field accepted your invitation', readAll: 'Mark all as read', open: 'Open', endAll: 'End all sessions', ended: 'Ended by an administrator', warehouses: 'Warehouses', save: 'Save' },
};
const PASSWORD = 'Of-My-Own-4821';
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

async function isAccessible(page: Page, what: string) {
  await page.evaluate(axe);
  const found = await page.evaluate(async () => (await (globalThis as unknown as { axe: { run: () => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run()).violations.map(one => `${one.id}: ${one.nodes[0]!.html.slice(0, 120)}`));
  expect(found, what).toEqual([]);
}

describe.each(LANGUAGES)('%s', lang => {
  const w = WORDS[lang];

  test('an invited person makes the account, the bell says so, and an administrator ends the session', async () => {
    const username = `invited-${lang}`;
    const page = await open(browser, `app-${lang}`, '/invitations');
    await page.getByRole('button', { name: w.invite }).click();
    const panel = page.getByRole('dialog');
    await panel.locator('#invitation-DisplayName').fill(w.name);
    await panel.locator('#invitation-Email').fill(`${username}@example.com`);
    await isAccessible(page, 'new invitation');
    await panel.getByRole('button', { name: w.create }).click();
    const link = await panel.locator('input[readonly]').inputValue();
    await panel.getByRole('button', { name: w.done, exact: true }).click();

    const context = await browser.newContext({ extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, ignoreHTTPSErrors: true });
    const guest = await context.newPage();
    /* The proxy ends HTTPS, so the link says https and the test goes to the same place without it. */
    await guest.goto(new URL(new URL(link).pathname + new URL(link).search, page.url()).href);
    expect(await guest.locator('html').getAttribute('lang')).toBe(lang);
    await isAccessible(guest, 'accepting');
    await guest.fill('input[name=username]', username);
    await guest.fill('input[name=wanted]', PASSWORD);
    await guest.fill('input[name=repeated]', PASSWORD);
    await guest.locator('main button[type=submit]').click();
    await guest.locator('.lz-top').waitFor();

    await page.goto('/');
    const bell = page.locator('[popovertarget=shell-notices]');
    const before = Number(await page.locator('[data-lz-unread]').first().getAttribute('data-lz-unread'));
    expect(before).toBeGreaterThan(0);
    await bell.click();
    const notice = page.locator('.lz-notice', { hasText: w.bell });
    await notice.waitFor();
    await isAccessible(page, 'bell');
    expect(await page.locator('#shell-notices > a').getAttribute('href')).toBe('/account/notices');
    await Promise.all([page.waitForURL('**/invitations'), page.waitForRequest('**/Services/Notices/Notice/Read'), notice.click()]);
    /* The request outlives the page that sent it, so it may end after the next page began. */
    await expect.poll(async () => { await page.goto('/'); return Number(await page.locator('[data-lz-unread]').first().getAttribute('data-lz-unread')); }).toBe(before - 1);

    await page.goto('/people');
    await page.locator('#filters input').first().fill(username);
    await page.keyboard.press('Enter');
    await page.locator('.host-open', { hasText: w.name }).click();
    await page.getByRole('dialog').locator('a[href$="/activity"]').click();
    await page.getByText(w.open, { exact: true }).waitFor();
    await isAccessible(page, 'activity');
    await page.getByRole('button', { name: w.endAll }).click();
    await page.getByRole('alertdialog').getByRole('button', { name: w.endAll }).click();
    await page.getByText(w.ended, { exact: true }).waitFor();
    const home = await context.request.get(new URL('/', page.url()).href, { maxRedirects: 0 });
    expect(home.headers()['location']).toContain('/account/sign-in');
    await context.close();
    await page.context().close();
  });

  test('the warehouses of a person are chosen beside the roles and are there again', async () => {
    const page = await open(browser, `app-${lang}`, '/people?q=demo-viewer');
    const panel = page.getByRole('dialog');
    const field = panel.getByRole('combobox', { name: w.warehouses });
    const saved = () => page.waitForResponse('**/Services/Administration/UserWarehouse/Update');
    const openPerson = async () => { await page.locator('.host-open').first().click(); await field.waitFor(); };
    await openPerson();
    await field.click();
    const first = page.locator('.lz-pop-list').getByRole('option').first();
    const warehouse = (await first.innerText()).trim();
    await first.click();
    await page.keyboard.press('Escape');
    await isAccessible(page, 'warehouses');
    expect((await Promise.all([saved(), panel.getByRole('button', { name: w.save, exact: true }).click()]))[0].status()).toBe(200);
    await panel.waitFor({ state: 'detached' });
    await openPerson();
    /* Its name stands on the chip that takes it away again. */
    await panel.getByRole('button', { name: warehouse }).click();
    await Promise.all([saved(), panel.getByRole('button', { name: w.save, exact: true }).click()]);
    await page.context().close();
  });
});
