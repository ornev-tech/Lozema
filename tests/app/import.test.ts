import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { open, settled, sql } from './app.ts';

/* LZ-GRD-19: a person brings products in from a file, on the real application. */
const WORDS = {
  ar: { open: 'استيراد منتجات', next: 'التالي', run: /^استيراد/, close: 'إغلاق', head: 'رمز المنتج,الاسم بالعربية,الفئة,سعر البيع قبل الضريبة,ملاحظات قسم الشراء', saved: 'أُضيف: 2، حُدِّث: 0، تُرك بسبب أخطاء: 1.' },
  en: { open: 'Import products', next: 'Next', run: /^Import/, close: 'Close', head: 'Product code,Name in Arabic,Category,Sale price before tax,Buyer notes', saved: 'Added: 2, updated: 0, left out because of errors: 1.' },
};
const AXE = fs.readFileSync(path.join(ROOT, 'node_modules/axe-core/axe.min.js'), 'utf8');
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const problems = async (page: Page) => {
  await settled(page);
  await page.evaluate(AXE);
  const found = await page.evaluate(async () => (await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string }[] }> } }).axe.run()).violations.map(one => one.id));
  return await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth) ? [...found, 'wider than the screen'] : found;
};

test.each([['ar', 1280], ['en', 1280], ['ar', 390], ['en', 390]] as const)('products come in from a file, in %s at %i pixels', async (lang, width) => {
  const w = WORDS[lang];
  const codes = [1, 2, 3].map(one => `IM-${lang === 'ar' ? 1 : 2}${width === 390 ? 1 : 2}${one}`);
  const count = () => sql<number>(`SELECT to_json(count(*)) FROM "Products" WHERE "Code" LIKE '${codes[0]!.slice(0, 5)}%'`);
  const category = sql<string>(`SELECT to_json("${lang === 'ar' ? 'ArabicName' : 'EnglishName'}") FROM "Categories" WHERE "EnglishName" IS NOT NULL ORDER BY "CategoryId" LIMIT 1`);
  const page = await open(browser, `app-${lang}`, `/products?q=${codes[0]!.slice(0, 5)}`, { viewport: { width, height: 844 } });
  await page.getByRole('button', { name: w.open }).click();
  const dialog = page.getByRole('dialog');
  await dialog.locator('input[type=file]').setInputFiles({ name: 'products.csv', mimeType: 'text/csv', buffer: Buffer.from(`${w.head}\n${codes[0]},سماعة,${category},"1,250.50",x\n${codes[1]},ميكروفون,${category},99,x\n${codes[2]},كاميرا,${category},?,x\n`) });
  await dialog.locator('.lz-upload-done, output').first().waitFor({ state: 'attached' });
  expect(await problems(page)).toEqual([]);
  await expect.poll(async () => { await dialog.getByRole('button', { name: w.next, exact: true }).click(); return dialog.locator('.lz-import-columns').count(); }).toBe(1);
  /* The columns were found by their names, and the one that nobody knows is left alone. */
  expect((await dialog.locator('.lz-import-columns select').evaluateAll(all => all.map(one => (one as HTMLSelectElement).value))).filter(Boolean)).toEqual(['0', '1', '2', '3']);
  expect(await problems(page)).toEqual([]);
  await dialog.getByRole('button', { name: w.next, exact: true }).click();
  await expect.poll(() => dialog.locator('.lz-import-numbers dd').allInnerTexts()).toEqual(['2', '0', '0', '1']);
  expect(await dialog.locator('.lz-import-errors tbody tr').innerText()).toMatch(/^4\s/);
  expect(await problems(page)).toEqual([]);
  expect(count()).toBe(0);

  await dialog.getByRole('button', { name: w.run }).click();
  await expect.poll(() => dialog.innerText()).toContain(w.saved);
  expect(count()).toBe(2);
  await dialog.locator('.lz-dialog-foot').getByRole('button', { name: w.close }).click();
  /* The list behind the dialog shows them without a reload. */
  await expect.poll(() => page.locator('#products').innerText()).toContain(codes[0]);
  await page.context().close();
});
