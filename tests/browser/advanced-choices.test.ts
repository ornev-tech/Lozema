import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.3, third part: a tree, two lists and conditions, with the pointer and with the keyboard alone. */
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
  ar: { category: 'التصنيف', shownIn: 'يظهر في', find: 'بحث', office: 'أثاث المكتب', chairs: 'كراسي', mesh: 'ظهر شبكي', path: 'أثاث المكتب / كراسي / ظهر شبكي', other: 'Office furniture', old: 'موديلات قديمة', forward: 'ArrowLeft', back: 'ArrowRight', add: 'إضافة المحدد', addAll: 'إضافة الكل', removeAll: 'إزالة الكل', all: 'كل الصلاحيات', role: 'صلاحيات هذا الدور', see: 'عرض الطلبات', addCondition: 'إضافة شرط', addGroup: 'إضافة مجموعة', filter: 'شروط التصفية', group: 'مجموعة شروط 2', c1: 'الشرط 1', c21: 'الشرط 2.1', field: 'الحقل', operator: 'المقارنة', value: 'القيمة', total: 'الإجمالي', more: 'أكبر من', status: 'الحالة', shipped: 'مشحون', fill: 'أكمل هذا الشرط أو احذفه.', show: 'عرض النتائج', remove: 'حذف الشرط 1', customer: 'النور', count: '3 عناصر' },
  en: { category: 'Category', shownIn: 'Shown in', find: 'Search', office: 'Office furniture', chairs: 'Chairs', mesh: 'Mesh back', path: 'Office furniture / Chairs / Mesh back', other: 'أثاث المكتب', old: 'Old models', forward: 'ArrowRight', back: 'ArrowLeft', add: 'Add the selected', addAll: 'Add all', removeAll: 'Remove all', all: 'All rights', role: 'Rights of this role', see: 'See orders', addCondition: 'Add a condition', addGroup: 'Add a group', filter: 'Conditions of the filter', group: 'Group of conditions 2', c1: 'Condition 1', c21: 'Condition 2.1', field: 'Field', operator: 'Comparison', value: 'Value', total: 'Total', more: 'is more than', status: 'Status', shipped: 'Shipped', fill: 'Complete this condition or delete it.', show: 'Show the results', remove: 'Delete condition 1', customer: 'Noor', count: '3 items' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (options: BrowserContextOptions = {}) => openExample(browser, server, 'advanced-choices-empty', lang, options);
  const values = async (page: Page) => JSON.parse((await page.locator('[data-values]').getAttribute('data-values'))!) as { category: string | null; several: string[]; rights: string[] };
  const saved = (page: Page, key: string, value: unknown) => page.waitForFunction(([k, v]) => JSON.stringify(JSON.parse(document.querySelector<HTMLElement>('[data-values]')!.dataset['values']!)[k!]) === v, [key, JSON.stringify(value)]);
  const row = (page: Page, name: string) => page.getByRole('treeitem', { name });
  const focused = (page: Page, name: string) => page.waitForFunction(text => document.activeElement?.getAttribute('role') === 'treeitem' && document.activeElement.textContent === text, name);

  test('the tree opens, closes and chooses with the keys of the reading direction', async () => {
    const page = await open();
    const button = page.getByRole('button', { name: new RegExp(`^${w.category} `) });
    await button.press('Enter');
    await page.keyboard.press('ArrowDown');
    await focused(page, w.office);
    await page.keyboard.press(w.forward);
    await page.keyboard.press(w.forward);
    await focused(page, w.chairs);
    await page.keyboard.press(w.forward);
    await page.keyboard.press('ArrowDown');
    await focused(page, w.mesh);
    await page.keyboard.press(w.back);
    await focused(page, w.chairs);
    await page.keyboard.press(w.back);
    expect(await row(page, w.chairs).getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press(w.forward);
    await page.keyboard.press(w.forward);
    await page.keyboard.press('Enter');
    await saved(page, 'category', 'mesh');
    expect(await page.getByRole('tree').count()).toBe(0);
    expect(await button.textContent()).toBe(w.path);
    expect(await button.evaluate(element => element === document.activeElement)).toBe(true);
    await page.close();
  });

  test('a search finds the other language, shows the way to a hit, and nothing that is off can be chosen', async () => {
    const page = await open();
    await page.getByRole('button', { name: new RegExp(`^${w.category} `) }).click();
    await page.getByRole('dialog').getByRole('searchbox').fill(w.mesh.slice(0, 6));
    await row(page, w.mesh).waitFor();
    expect(await page.getByRole('treeitem').count()).toBe(3);
    await page.getByRole('dialog').getByRole('searchbox').fill(w.other);
    await row(page, w.office).locator('.lz-tree-toggle').click();
    await row(page, w.old).click({ force: true });
    expect((await values(page)).category).toBeNull();
    await page.close();
  });

  test('a branch chooses all below it and shows when only a part is on', async () => {
    const page = await open();
    await page.getByRole('button', { name: w.shownIn }).click();
    await row(page, w.office).click();
    await saved(page, 'several', ['mesh', 'leather', 'desks']);
    expect(await row(page, w.office).getAttribute('aria-checked')).toBe('true');
    expect(await page.getByRole('button', { name: w.shownIn }).textContent()).toBe(w.count);
    await row(page, w.office).locator('.lz-tree-toggle').click();
    await row(page, w.chairs).click();
    await saved(page, 'several', ['desks']);
    expect(await row(page, w.office).getAttribute('aria-checked')).toBe('mixed');
    await page.close();
  });

  test('items move by keyboard, the focus stays, and what is off never moves', async () => {
    const page = await open();
    const all = page.getByRole('region', { name: w.all });
    await all.getByRole('checkbox', { name: w.see }).press('Space');
    const add = page.getByRole('button', { name: w.add, exact: true });
    await add.press('Enter');
    await saved(page, 'rights', ['orders-read']);
    expect(await add.evaluate(element => element === document.activeElement)).toBe(true);
    await page.getByRole('region', { name: w.role }).getByRole('checkbox', { name: w.see }).waitFor();
    await add.press('Enter');
    /* A search limits what "all" means. */
    await all.getByRole('searchbox').fill('Products');
    await page.getByRole('button', { name: w.addAll }).click();
    await saved(page, 'rights', ['orders-read', 'products-read', 'products-write']);
    await all.getByRole('searchbox').fill('');
    await page.getByRole('button', { name: w.addAll }).click();
    await saved(page, 'rights', ['orders-read', 'orders-write', 'products-read', 'products-write']);
    await page.getByRole('button', { name: w.removeAll }).click();
    await saved(page, 'rights', []);
    await page.close();
  });

  test('conditions and a group become criteria, and an empty one stops the result', async () => {
    const page = await open();
    const criteria = () => page.locator('[data-values]').getAttribute('data-criteria');
    const filter = page.getByRole('group', { name: w.filter, exact: true });
    const part = (condition: string, name: string) => page.getByLabel(`${condition}, ${name}`, { exact: true });
    await filter.getByRole('button', { name: w.addCondition }).press('Enter');
    await page.waitForFunction(() => document.activeElement?.matches('.lz-rule select'));
    await page.getByRole('button', { name: w.show }).click();
    await page.getByText(w.fill).waitFor();
    expect(await criteria()).toBe('');
    expect(await part(w.c1, w.value).getAttribute('aria-invalid')).toBe('true');
    await part(w.c1, w.value).fill(w.customer);
    expect(await page.getByText(w.fill).count()).toBe(0);
    await filter.getByRole('button', { name: w.addGroup }).click();
    const group = page.getByRole('group', { name: w.group, exact: true });
    await part(w.c21, w.field).selectOption({ label: w.total });
    await part(w.c21, w.operator).selectOption({ label: w.more });
    await part(w.c21, w.value).fill(lang === 'ar' ? '٥٠٠٠' : '5000');
    await group.getByRole('button', { name: w.addCondition }).click();
    const second = w.c21.replace('2.1', '2.2');
    await part(second, w.field).selectOption({ label: w.status });
    await part(second, w.value).click();
    await page.getByRole('option', { name: w.shipped }).click();
    await page.getByRole('button', { name: w.show }).click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-criteria]')!.dataset['criteria']);
    expect(JSON.parse((await criteria())!)).toEqual([[['CustomerName'], 'like', `%${w.customer}%`], 'and', [[['Total'], '>', 5000], 'or', [['Status'], 'in', [[2]]]]]);
    await page.getByRole('button', { name: w.remove }).click();
    await page.waitForFunction(() => document.activeElement?.matches('.lz-rules-list select'));
    await page.close();
  });

  test('everything fits a phone', async () => {
    const page = await openExample(browser, server, 'advanced-choices', lang, { viewport: { width: 320, height: 700 } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.getByRole('button', { name: new RegExp(`^${w.category} `) }).click();
    const box = (await page.getByRole('dialog').boundingBox())!;
    expect(box.x >= 0 && box.x + box.width <= 320).toBe(true);
    await page.close();
  });
});
