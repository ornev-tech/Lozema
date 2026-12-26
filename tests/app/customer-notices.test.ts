import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open } from './app.ts';

/* What customers are told about their orders. The tests run as staging does, so no letter ever leaves. */
const WORDS = {
  ar: { default: 'الافتراضي: كلها مفعّلة.', notLive: 'هذا ليس الخادم الفعلي', confirm: 'تأكيد الطلب', confirmed: 'مؤكد', messages: 'رسائل العميل', preview: 'معاينة دون حفظ', sample: 'نورة العتيبي', held: 'محجوبة عن العميل', subject: 'أكدنا طلبك', choose: 'اختيار المنتجات', wrongEmail: 'بريد العميل غير صحيح' },
  en: { default: 'Default: all are on.', notLive: 'This is not the live server', confirm: 'Confirm order', confirmed: 'Confirmed', messages: 'Customer messages', preview: 'Preview without saving', sample: 'Noura Alotaibi', held: 'Held back from the customer', subject: 'is confirmed', choose: 'Choose products', wrongEmail: 'The customer email is not valid' },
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

  test('the notifications name their default, and a text is previewed and refused in words', async () => {
    const page = await open(browser, `app-${lang}`, '/settings/customer-notices');
    const main = page.locator('main');
    expect(await main.innerText()).toContain(w.default);
    expect(await main.innerText()).toContain(w.notLive);
    expect(await main.locator('input[name="on"]').count()).toBe(11);
    await isAccessible(page, 'all notifications');

    await main.locator('a[href$="/order.confirmed/email"]').click();
    await expect.poll(() => main.locator('.host-letter').count()).toBe(2);
    expect(await main.locator(`.host-letter[lang="${lang}"]`).innerText()).toContain(w.sample);
    await isAccessible(page, 'one notification');

    const text = page.locator(lang === 'ar' ? '#ArabicText' : '#EnglishText');
    const before = await text.inputValue();
    await text.fill('{customer}\nabc 123');
    await main.getByRole('button', { name: w.preview }).click();
    /* The preview is a new page, and the old one still stands while it is on its way. */
    await expect.poll(() => main.locator(`.host-letter[lang="${lang}"]`).innerText()).toContain('abc 123');
    await text.fill('{amount}');
    await main.locator('.host-panel .lz-btn-main').click();
    expect(await main.locator('.lz-callout, [role="alert"]').first().innerText()).toContain('{amount}');
    expect(await text.inputValue()).toBe('{amount}');
    /* Nothing of it was saved. */
    await page.goto('/settings/customer-notices/order.confirmed/email');
    expect(await text.inputValue()).toBe(before);
    await page.context().close();
  });

  test('the customer of a new order is written to in the chosen language, and the letter stays here', async () => {
    const page = await open(browser, `app-${lang}`, '/orders/new');
    await page.locator('#CustomerName').fill(`Letter ${lang}`);
    await page.locator('#CustomerEmail').fill('nobody');
    await page.getByRole('button', { name: w.choose }).click();
    const picker = page.getByRole('dialog');
    await picker.getByRole('checkbox').nth(1).check();
    await picker.locator('.lz-btn-main').click();
    await page.locator('#Payment').selectOption('card');
    expect(await page.locator('#CustomerLanguage').inputValue()).toBe('ar');
    await page.locator('#CustomerLanguage').selectOption(lang);
    const save = page.locator('.lz-savebar .lz-btn-main');
    await save.click();
    await page.getByText(w.wrongEmail).first().waitFor();
    await page.locator('#CustomerEmail').fill('customer@example.org');
    await save.click();
    await page.waitForURL(/\/orders\/\d+$/);
    await page.getByRole('button', { name: w.confirm }).click();
    await page.getByText(w.confirmed, { exact: true }).first().waitFor();
    await page.getByRole('link', { name: w.messages }).click();
    const letters = page.locator('.host-devices > li');
    expect(await letters.count()).toBe(1);
    expect(await letters.innerText()).toContain(w.held);
    expect(await letters.innerText()).toContain(w.subject);
    expect(await page.locator('#email').inputValue()).toBe('customer@example.org');
    await isAccessible(page, 'letters of an order');
    await page.context().close();
  });
});
