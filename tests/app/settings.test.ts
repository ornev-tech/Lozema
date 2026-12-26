import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open } from './app.ts';

/* AD-05.1 and F-072. Every page with settings of the system names the default beside the setting. */
const WORDS = {
  ar: { default: 'الافتراضي', off: 'الافتراضي: متوقف.', on: 'الافتراضي: يعمل.', port: 'الافتراضي: 587.', notices: 'الافتراضي: داخل النظام فقط.', wrong: 'عنوان البريد غير صحيح' },
  en: { default: 'default', off: 'Default: off.', on: 'Default: on.', port: 'Default: 587.', notices: 'Default: in the app only.', wrong: 'This is not an email address' },
};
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

  test('the settings of the system name their defaults', async () => {
    const page = await open(browser, `app-${lang}`, '/settings');
    const main = page.locator('main');
    expect(await main.locator('label', { has: page.locator('input[value="30"]') }).innerText()).toContain(w.default);
    expect(await main.locator('label', { hasText: `(${w.default})` }).count()).toBe(2);
    expect(await main.locator('label', { has: page.locator('input[value="unshipped"]') }).innerText()).toContain(w.default);
    const text = await main.innerText();
    expect(text).toContain(w.off);
    /* Damaged returns are paid back, and a refund needs another person. */
    expect(text.split(w.on)).toHaveLength(3);
    for (const name of ['refundsDamaged', 'refundNeedsSecond']) expect(await main.locator(`input[name=${name}]`).isChecked()).toBe(true);
    await isAccessible(page, 'settings');

    await page.goto('/settings/mail');
    const mail = await main.innerText();
    expect(mail).toContain(w.off);
    expect(mail).toContain(w.port);
    expect(await main.locator('label', { hasText: `(${w.default})` }).innerText()).toContain('STARTTLS');
    await isAccessible(page, 'mail');

    await page.goto('/account/notices/choices');
    expect(await main.innerText()).toContain(w.notices);
    await isAccessible(page, 'notice choices');
    await page.context().close();
  });

  test('the details of the company are saved, and a wrong email is explained at its field', async () => {
    const page = await open(browser, `app-${lang}`, '/settings/company');
    const email = page.locator('#ContactEmail');
    const save = page.locator('main form button[type=submit]');
    await isAccessible(page, 'company');
    /* The browser accepts this address, the server does not. */
    await email.fill('info@example..com');
    await page.locator('main form').evaluate(form => { (form as HTMLFormElement).noValidate = true; });
    await save.click();
    await page.getByText(w.wrong).waitFor();
    expect(await email.getAttribute('aria-invalid')).toBe('true');
    await isAccessible(page, 'company with an error');

    await email.fill(`info-${lang}@example.com`);
    await save.click();
    await page.getByRole('status').first().waitFor();
    await page.goto('/settings/company');
    expect(await email.inputValue()).toBe(`info-${lang}@example.com`);
    await page.context().close();
  });
});
