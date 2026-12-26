import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-25: a formula is written with a mouse or a keyboard, in Arabic and English, and says what is wrong. */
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
  const open = async (name: string, { scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const area = (page: Page) => page.locator('textarea');
  /** Without the marks that keep each name apart. */
  const text = async (page: Page) => (await area(page).inputValue()).replaceAll(/[\u2066-\u2069]/gu, '');
  const foot = (page: Page) => page.locator('.lz-formula-foot');
  const clear = async (page: Page) => {
    await area(page).focus();
    await page.keyboard.press('ControlOrMeta+a');
    await page.keyboard.press('Delete');
  };
  const [price, count] = [t('سعر القطعة', 'Unit price'), t('العدد', 'Quantity')];

  test('it shows the names of the fields and the result of the example', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    within(await text(page)).toBe(`IF([${count}] >= 10, [${price}] * 0.9, [${price}]) * [${count}]`);
    within(await foot(page).textContent()).toBe(t('النتيجة بقيم المثال: 1,296', 'Result with the example values: 1,296'));
    within(await area(page).evaluate(e => getComputedStyle(e).direction)).toBe('ltr');
    await page.close();
  });

  test('typing finds fields and functions, and Enter puts them in', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.keyboard.type('rou');
    await page.getByRole('option', { name: /ROUND/ }).waitFor();
    await page.keyboard.press('Enter');
    within(await text(page)).toBe('ROUND()');
    await page.keyboard.type(t('سعر', 'unit'));
    await page.getByRole('option', { name: price }).waitFor();
    await page.keyboard.press('Enter');
    await page.keyboard.type(' / 7, 1');
    within(await text(page)).toBe(`ROUND([${price}] / 7, 1)`);
    /* The value that is being written stands out in the help. */
    within(await page.locator('.lz-formula-now').textContent()).toBe(t('عدد الخانات', 'digits'));
    await foot(page).getByText('17.1').waitFor();
    await page.close();
  });

  test('a name that is typed in full becomes the field, and the caret goes on behind it', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.keyboard.type(`[${count}]`);
    await page.keyboard.type(' + 1');
    within(await text(page)).toBe(`[${count}] + 1`);
    await foot(page).getByText('13').waitFor();
    for (let at = 0; at < 4; at += 1) await page.keyboard.press('Backspace');
    within(await text(page)).toBe(`[${count}]`);
    await page.keyboard.press('Backspace');
    within(await text(page)).toBe('');
    await page.close();
  });

  test('Arabic digits and signs are taken', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.keyboard.insertText('MAX(١٢٫٥، ٣)');
    within(await text(page)).toBe('MAX(12.5, 3)');
    await page.close();
  });

  test('a mistake is told after leaving the field, and its place can be shown', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.keyboard.insertText('1 + LOAD(2)');
    within(await page.locator('.lz-field-error').count()).toBe(0);
    await foot(page).getByText(t('لم تكتمل بعد', 'Not finished yet')).waitFor();
    await page.keyboard.press('Tab');
    await page.locator('.lz-field-error').getByText(t('لا توجد دالة باسم «LOAD».', 'There is no function named “LOAD”.')).waitFor();
    within(await area(page).getAttribute('aria-invalid')).toBe('true');
    await page.getByRole('button', { name: t('إظهار الموضع', 'Show the place') }).click();
    within(await area(page).evaluate(e => (e as HTMLTextAreaElement).value.slice((e as HTMLTextAreaElement).selectionStart, (e as HTMLTextAreaElement).selectionEnd))).toBe('LOAD');
    await page.close();
  });

  test('a formula with another kind of result is refused', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.keyboard.insertText('TODAY()');
    await page.keyboard.press('Tab');
    within(await page.locator('.lz-field-error').textContent()).toContain(t('نتيجة المعادلة يجب أن تكون: رقم.', 'The result of the formula has to be a number.'));
    await page.close();
  });

  test('the menus put a function and a field at the caret, and undo takes them back', async ({ expect: within }) => {
    const page = await open('FormulaEditor');
    await clear(page);
    await page.getByRole('button', { name: t('إدراج دالة', 'Insert a function') }).click();
    await page.getByRole('menuitem', { name: t('أرقام', 'Numbers') }).click();
    await page.getByRole('menuitem', { name: /\(SUM\)/ }).click();
    within(await text(page)).toBe('SUM()');
    await page.getByRole('button', { name: t('إدراج حقل', 'Insert a field') }).click();
    await page.getByRole('menuitem', { name: price }).click();
    within(await text(page)).toBe(`SUM([${price}])`);
    await area(page).and(page.locator(':focus')).waitFor();
    await page.keyboard.press('ControlOrMeta+z');
    within(await text(page)).toBe('SUM()');
    await page.close();
  });

  test('values without a result say why, and a phone has room for it', async ({ expect: within }) => {
    const page = await open('FormulaEditor', { scene: 'no-result', viewport: { width: 320, height: 700 } });
    within(await foot(page).textContent()).toBe(t('لا نتيجة بقيم المثال: قسمة على صفر.', 'No result with the example values: a division by zero.'));
    within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
});
