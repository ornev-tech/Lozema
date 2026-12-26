import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-05 and 07: rules that people write, and what comes again. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  /* Only the example, without the page of the library around it. A scene is one state of it, `props` are properties as in the playground. */
  const open = async (name: string, { scene = '', props = {}, ...options }: Parameters<Browser['newPage']>[0] & { scene?: string; props?: Record<string, unknown> } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    const given = Object.entries(props).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}${given}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };

  test('a rule is written from nothing, by keyboard, and the focus never gets lost', async ({ expect: within }) => {
    const page = await open('RuleBuilder', { scene: 'empty' });
    within(await page.getByText(t('اختر الحدث أولًا، ثم تظهر شروطه.', 'Choose the event first. Its conditions show then.')).count()).toBe(1);
    await page.getByRole('region', { name: t('عندما', 'When') }).getByRole('combobox').selectOption('low');
    await page.getByRole('region', { name: t('إذا', 'If') }).getByText(t('تعمل القاعدة في كل مرة.', 'The rule runs every time.'), { exact: false }).waitFor();
    const add = page.getByRole('button', { name: t('إضافة إجراء', 'Add an action') });
    await add.focus();
    await page.keyboard.press('Enter');
    const first = page.getByRole('combobox', { name: t('الإجراء 1', 'Action 1') });
    await first.and(page.locator(':focus')).waitFor();
    /* There is only one action to choose, so it stands there already, with what it has to know. */
    within(await first.inputValue()).toBe('notify');
    await page.getByRole('textbox', { name: t('الشخص', 'Person') }).fill('Sara');
    await add.click();
    await page.getByRole('combobox', { name: t('الإجراء 2', 'Action 2') }).and(page.locator(':focus')).waitFor();
    await page.getByRole('button', { name: t('نقل الإجراء 2 إلى أعلى', 'Move action 2 up') }).click();
    await page.getByText(t('الإجراء الآن رقم 1 من 2', 'The action is now number 1 of 2')).first().waitFor({ state: 'attached' });
    const names = page.getByRole('textbox', { name: t('الشخص', 'Person') });
    within([await names.nth(0).inputValue(), await names.nth(1).inputValue()]).toEqual(['', 'Sara']);
    /* The button up is off at the top, so the choice of the action has the focus. */
    await first.and(page.locator(':focus')).waitFor();
    await page.getByRole('button', { name: t('حذف الإجراء 1', 'Remove action 1') }).click();
    await first.and(page.locator(':focus')).waitFor();
    within(await names.inputValue()).toBe('Sara');
    await page.getByRole('button', { name: t('حذف الإجراء 1', 'Remove action 1') }).click();
    await add.and(page.locator(':focus')).waitFor();
    await page.close();
  });

  test('another event drops the conditions that it does not know', async ({ expect: within }) => {
    const page = await open('RuleBuilder');
    const when = page.getByRole('region', { name: t('عندما', 'When') }).getByRole('combobox');
    const parts = page.getByRole('region', { name: t('إذا', 'If') });
    within(await parts.locator('input').count()).toBeGreaterThan(0);
    await when.selectOption('daily');
    await parts.getByText(t('لا شروط لهذا الحدث.', 'This event has no conditions.')).waitFor();
    await when.selectOption('paid');
    await parts.getByText(t('تعمل القاعدة في كل مرة.', 'The rule runs every time.'), { exact: false }).waitFor();
    within(await page.locator('.lz-automation-steps > li').count()).toBe(2);
    await page.close();
  });

  test('what is missing is named at its field, and a rule that is off takes no input', async ({ expect: within }) => {
    const page = await open('RuleBuilder', { scene: 'error' });
    within(await page.locator('.lz-field-error').allTextContents()).toEqual([t('هذه الخانة مطلوبة.', 'This is required.'), t('اختر الإجراء.', 'Choose the action.')]);
    within(await page.getByRole('combobox', { name: t('الإجراء 2', 'Action 2') }).getAttribute('aria-invalid')).toBe('true');
    await page.close();
    const off = await open('RuleBuilder', { scene: 'disabled' });
    within(await off.locator('.lz-automation').locator('select, input, button').evaluateAll(all => all.every(one => one.matches(':disabled')))).toBe(true);
    await off.close();
  });

  test('the words and the next dates follow every change', async ({ expect: within }) => {
    const page = await open('RecurrenceEditor');
    const words = page.locator('.lz-recurrence-words');
    const days = () => page.locator('.lz-recurrence-next li .lz-num').allTextContents();
    within(await words.textContent()).toBe(t('كل أسبوعين، الأحد والثلاثاء', 'Every 2 weeks on Sunday and Tuesday'));
    within(await days()).toEqual(['27/12/2026', '29/12/2026', '10/01/2027', '12/01/2027', '24/01/2027']);
    await page.getByRole('checkbox', { name: t('الثلاثاء', 'Tuesday') }).uncheck();
    await words.filter({ hasNotText: t('الثلاثاء', 'Tuesday') }).waitFor();
    within(await days()).toEqual(['27/12/2026', '10/01/2027', '24/01/2027', '07/02/2027', '21/02/2027']);
    /* Without a day there are no dates, and it says why. */
    await page.getByRole('checkbox', { name: t('الأحد', 'Sunday') }).uncheck();
    await page.getByText(t('اختر يومًا واحدًا على الأقل.', 'Choose at least one day.')).waitFor();
    within(await days()).toEqual([]);
    await page.getByRole('combobox', { name: t('الوحدة', 'Unit') }).selectOption('month');
    await page.getByRole('radio', { name: t('الأحد الرابع من الشهر', 'the fourth Sunday of the month') }).check();
    await page.getByRole('combobox', { name: t('ينتهي', 'Ends') }).selectOption('times');
    const times = page.getByRole('textbox', { name: t('عدد المرات', 'Number of times') });
    await times.fill('2');
    await times.press('Tab');
    await page.waitForFunction(() => document.querySelectorAll('.lz-recurrence-next li').length === 2);
    await page.close();
  });

  test('a day 31 uses the last day of shorter months', async ({ expect: within }) => {
    const page = await open('RecurrenceEditor', { scene: 'monthly' });
    within(await page.locator('.lz-recurrence-next li .lz-num').allTextContents()).toEqual(['31/12/2026', '31/01/2027', '28/02/2027', '31/03/2027']);
    await page.getByText(t('الأشهر الأقصر تأخذ آخر يوم فيها.', 'Shorter months use their last day.')).waitFor();
    await page.close();
  });

  test('on a phone nothing is wider than the page', async ({ expect: within }) => {
    for (const name of ['RuleBuilder', 'RecurrenceEditor']) {
      const page = await open(name, { viewport: { width: 320, height: 800 } });
      within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), name).toBeLessThanOrEqual(0);
      await page.close();
    }
  });
});
