import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* Records from a file (IM-04.4): LZ-GRD-21. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const words = {
  ar: { open: 'استيراد منتجات', next: 'التالي', needFile: 'اختر ملفًا أولًا.', noRows: 'لا توجد صفوف في الملف.', bad: 'الملف ليس ملف Excel سليمًا.', wrongType: 'هذا النوع من الملفات غير مسموح', name: /^اسم المنتج/, sku: /^رمز المنتج/, price: /^السعر/, needColumn: 'اختر عمودًا، فهذا الحقل مطلوب.', twice: 'هذا العمود محدد لحقل آخر.', run: 'استيراد 10 صفوف', done: 'اكتمل الاستيراد', doneText: 'أُضيف: 7، حُدِّث: 3، تُرك بسبب أخطاء: 2.', error: 'السعر ليس رقمًا', offline: 'تعذّر الاتصال.', again: 'فحص مرة أخرى', nothing: 'لا يوجد صف يمكن استيراده.', close: 'إغلاق', runNone: 'استيراد', same: 'بلا تغيير', nothingNew: 'لا يوجد ما يُحدَّث. كل السجلات مطابقة للملف.', runThree: 'استيراد 3 صفوف', doneSame: 'أُضيف: 0، حُدِّث: 3، تُرك بسبب أخطاء: 0. بلا تغيير: 9.', unsaved: 'تغييرات غير محفوظة' },
  en: { open: 'Import products', next: 'Next', needFile: 'Choose a file first.', noRows: 'The file has no rows.', bad: 'The file is not a good Excel file.', wrongType: 'This type of file is not allowed', name: /^Product name/, sku: /^Product code/, price: /^Price/, needColumn: 'Choose a column, this field is required.', twice: 'This column is already used for another field.', run: 'Import 10 rows', done: 'The import is complete', doneText: 'Added: 7, updated: 3, left out because of errors: 2.', error: 'The price is not a number', offline: 'No connection.', again: 'Check again', nothing: 'There is no row that can be imported.', close: 'Close', runNone: 'Import', same: 'No change', nothingNew: 'Nothing to change. All records already match the file.', runThree: 'Import 3 rows', doneSame: 'Added: 0, updated: 3, left out because of errors: 0. No change: 9.', unsaved: 'Unsaved changes' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = async () => {
    const page = await openExample(browser, server, 'grid-import', lang, { viewport: { width: 1200, height: 900 } });
    await page.getByRole('button', { name: w.open }).click();
    return page;
  };
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const choose = (page: Page, name: string) => page.locator('input[type="file"]').setInputFiles({ name, mimeType: 'text/csv', buffer: Buffer.from('a') });
  const toCheck = async (page: Page, name: string) => {
    await choose(page, name);
    await page.locator('.lz-files .lz-field-hint').waitFor();
    await button(page, w.next).click();
    await page.getByLabel(w.sku).selectOption('2');
    await button(page, w.next).click();
  };

  test('only a good file with rows leads on', async () => {
    const page = await open();
    await button(page, w.next).click();
    await page.getByText(w.needFile).waitFor();
    await choose(page, 'products.pdf');
    await page.locator('.lz-files').getByText(w.wrongType).waitFor();
    await choose(page, 'bad.xlsx');
    await page.locator('.lz-files').getByText(w.bad).waitFor();
    await choose(page, 'empty.csv');
    await page.locator('.lz-files .lz-field-hint').waitFor();
    await button(page, w.next).click();
    await page.getByText(w.noRows).waitFor();
    await page.close();
  });

  test('columns are found by name, and the rest must be chosen, each one once', async () => {
    const page = await open();
    await choose(page, 'products.csv');
    await page.locator('.lz-files .lz-field-hint').waitFor();
    await button(page, w.next).click();
    expect(await page.getByLabel(w.name).inputValue()).toBe('0');
    expect(await page.getByLabel(w.price).inputValue()).toBe('1');
    await button(page, w.next).click();
    await page.getByText(w.needColumn).waitFor();
    await page.getByLabel(w.sku).selectOption('1');
    await page.getByText(w.twice).waitFor();
    await button(page, w.next).click();
    expect(await page.locator('[data-log]').getAttribute('data-log')).toBe('');
    await page.close();
  });

  test('every row is checked before anything is saved, and the good ones are imported', async () => {
    const page = await open();
    await toCheck(page, 'products.xlsx');
    await page.getByRole('cell', { name: w.error }).waitFor();
    expect(await page.locator('[data-log]').getAttribute('data-log')).toBe('test {"name":0,"sku":2,"price":1}');
    await button(page, w.run).click();
    await page.getByText(w.doneText).waitFor();
    expect(await page.locator('[data-log]').getAttribute('data-log')).toContain('save {"name":0,"sku":2,"price":1}');
    /* Nothing is left to lose, so it closes without a question. */
    await page.locator('.lz-dialog-foot').getByRole('button', { name: w.close }).click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.close();
  });

  test('a failed check can be repeated, and a file without a good row cannot be imported', async () => {
    const page = await open();
    await toCheck(page, 'offline.csv');
    await page.getByText(w.offline).waitFor();
    await button(page, w.again).click();
    await button(page, w.run).waitFor();
    await page.keyboard.press('Escape');
    await page.getByText(w.unsaved).waitFor();
    await page.close();
    const other = await open();
    await toCheck(other, 'wrong.csv');
    await other.locator('.lz-callout').getByText(w.nothing).waitFor();
    await button(other, w.runNone).click();
    expect(await other.locator('[data-log]').getAttribute('data-log')).not.toContain('save');
    await other.close();
  });

  test('records that already are as the file says are counted apart', async () => {
    const page = await open();
    await toCheck(page, 'mixed.csv');
    await page.getByRole('term').filter({ hasText: w.same }).waitFor();
    expect((await page.locator('.lz-import-numbers dd').allTextContents()).map(text => text.replace(/\u200E/g, ''))).toEqual(['0', '3', '9', '0']);
    await button(page, w.runThree).click();
    await page.getByText(w.doneSame).waitFor();
    await page.close();
    const other = await open();
    await toCheck(other, 'known.csv');
    await other.locator('.lz-callout').getByText(w.nothingNew).waitFor();
    await button(other, w.runNone).click();
    expect(await other.locator('[data-log]').getAttribute('data-log')).not.toContain('save');
    await other.close();
  });
});
