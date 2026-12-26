import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-03: a period that is kept as a rule. The dates themselves stand in tests/dates/cases.json. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
let examples: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
  examples = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
  examples?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async ({ scene = '', width = 900 } = {}) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/DynamicDateRange.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    return page;
  };
  const groupOf = (page: Page) => page.getByRole('group', { name: t('تاريخ الطلب', 'Order date') }).first();
  const periodOf = (page: Page) => page.getByRole('combobox', { name: t('الفترة', 'Period') });
  const hintOf = (page: Page) => groupOf(page).evaluate(group => (group.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent ?? '').join(' '));

  test('the dates follow the number and the unit, and are read with the group', async ({ expect: within }) => {
    const page = await open();
    await within.poll(() => hintOf(page)).toMatch(/23.*22/);
    await page.getByRole('combobox', { name: t('الوحدة', 'Unit') }).selectOption('month');
    const number = page.getByRole('textbox', { name: t('العدد', 'Number') });
    await number.fill('٢');
    await within.poll(() => hintOf(page)).toMatch(/1\D.*30/);
    await number.press('ArrowUp');
    await within.poll(() => number.inputValue()).toBe('3');
    await page.close();
  });

  test('the dates move on when the day changes on an open page', async ({ expect: within }) => {
    /* The library holds its clock, so this is the example page with the clock of the device, two hours before midnight there. */
    const page = await openExample({ newPage: async (options: object) => {
      const made = await browser.newPage(options);
      await made.clock.install({ time: '2026-12-22T18:00:00Z' });
      return made;
    } } as unknown as Browser, examples, 'dynamic-dates', lang, { timezoneId: 'Asia/Dubai' });
    await within.poll(() => hintOf(page)).toMatch(/23.*22/);
    await page.clock.fastForward('02:01:00');
    await within.poll(() => hintOf(page)).toMatch(/24.*23/);
    await page.close();
  });

  test('a missing number is said only after leaving', async ({ expect: within }) => {
    const page = await open();
    const number = page.getByRole('textbox', { name: t('العدد', 'Number') });
    await number.fill('');
    within(await page.locator('.lz-field-error').count()).toBe(0);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.locator('.lz-field-error').getByText(t('اكتب عددًا.', 'Enter a number.')).waitFor();
    within(await number.getAttribute('aria-invalid')).toBe('true');
    await page.close();
  });

  test('two dates in the wrong order are an error', async () => {
    const page = await open({ scene: 'two-dates' });
    const to = page.getByRole('textbox', { name: t('إلى', 'To') });
    await to.fill('01/11/2026');
    await to.press('Enter');
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await page.locator('.lz-field-error').getByText(t('النهاية قبل البداية.', 'The end is before the start.')).waitFor();
    await page.close();
  });

  test('own periods come first, and only the offered ones follow', async ({ expect: within }) => {
    const page = await open({ scene: 'own' });
    within(await periodOf(page).locator('option:checked').textContent()).toBe(t('السنة المالية 2026/2027', 'Fiscal year 2026/2027'));
    within(await periodOf(page).locator('optgroup').first().getAttribute('label')).toBe(t('فترات جاهزة', 'Ready periods'));
    within(await page.getByRole('combobox').count()).toBe(1);
    await periodOf(page).selectOption({ label: t('آخر عدد من…', 'Last number of…') });
    await page.getByRole('textbox', { name: t('العدد', 'Number') }).waitFor();
    await page.close();
  });

  test('it fits 320 pixels', async ({ expect: within }) => {
    const page = await open({ scene: 'two-dates', width: 320 });
    within(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    await page.close();
  });
});
