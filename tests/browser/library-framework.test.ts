import fs from 'node:fs';
import path from 'node:path';
import * as esbuild from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { inLanguage } from '../../docs/library/site/framework.mjs';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* The examples for the admin framework on the pages of the library, each one alone on a page with the real widgets and the bridge. */
const FOLDER = path.join(ROOT, 'docs/library/site/framework');
const files = fs.globSync('*.{ts,tsx}', { cwd: FOLDER });
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

type Look = (page: Page) => Promise<unknown>;
const field = (id: string): Look => page => page.locator(`#${id}`).inputValue();
const words = (selector: string): Look => async page => (await page.locator(selector).allInnerTexts()).map(text => text.trim()).join(' | ');
const toast = words('.toast-message');
const press = (name: string): Look => page => page.getByRole('button', { name, exact: true }).click();

/** What a person sees after the example ran, in Arabic, and what the person does before that. */
const seen: Record<string, [look: Look, expected: unknown, first?: Look]> = {
  TextInput: [field('Name'), 'كرسي مكتب'],
  FocusRing: [page => page.evaluate(() => { const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!); return `${document.activeElement!.id} ${outlineStyle} ${outlineWidth}`; }), 'Card solid 2px', page => page.keyboard.press('Tab')],
  RichTextEditor: [words('.ProseMirror strong'), 'بظهر شبكي'],
  ImageViewer: [page => page.getByRole('dialog').getByRole('img').first().getAttribute('alt'), 'الكرسي من الأمام', async page => {
    await page.route('**/upload/**', route => route.fulfill({ path: path.join(ROOT, 'docs/library/site/pictures/chair-front.svg'), contentType: 'image/svg+xml' }));
    await press('عرض الصور')(page);
  }],
  TextArea: [field('Notes'), 'يُسلَّم بعد الظهر'],
  NumberInput: [field('Quantity'), '12'],
  MoneyInput: [field('Price'), '1,250.50'],
  EmailInput: [field('Email'), 'sara@example.com'],
  UrlInput: [field('Website'), 'https://example.com'],
  PasswordInput: [page => page.locator('#Password').getAttribute('type'), 'password'],
  MaskedInput: [field('TaxNumber'), '310-122-393'],
  Checkbox: [page => page.locator('#Tracked').isChecked(), true],
  RadioGroup: [page => page.locator('#Delivery input:checked').count(), 1],
  Select: [words('.select2-chosen'), 'متاح'],
  Combobox: [words('.select2-chosen'), 'مستودع جدة'],
  MultiSelect: [words('.select2-search-choice'), 'كراسي | إضاءة'],
  TreeMultiSelect: [page => page.locator('.slick-row').count(), 4],
  FilterBuilder: [page => page.locator('#Conditions .filter-line').count(), 1],
  MonthPicker: [words('.select2-chosen'), '2026'],
  PhoneInput: [field('Phone'), '+966 50 123 4567'],
  DatePicker: [field('DueDate'), '24/12/2026'],
  DateTimePicker: [field('PickupAt'), '24/12/2026 14:30'],
  Button: [toast, 'منتج جديد', press('منتج جديد')],
  Toolbar: [page => page.locator('.tool-button.disabled').count(), 0],
  ButtonGroup: [toast, 'نُسخ السطر', press('نسخ')],
  PageHeader: [words('.content-header [role=heading], .content-header .subtitle-text, .content-header .tool-button'), 'المنتجات | 128 منتجًا | منتج جديد'],
  ToggleButton: [toast, 'false', press('المتأخر فقط')],
  SegmentedControl: [toast, 'board', page => page.getByText('لوحة', { exact: true }).click()],
  MenuButton: [words('.dropdown-menu.show .menu-item, .dropdown-menu.show .dropdown-item'), 'ملف Excel | ملف CSV', press('تصدير')],
  SplitButton: [toast, 'حفظ', press('حفظ')],
  Tooltip: [words('.tooltip'), 'يبقى السجل ويختفي من القوائم', page => page.locator('#Archive').hover()],
  Toasts: [toast, 'لم يُرسل الطلب. تحقق من الاتصال. | حُفظ المنتج'],
  Dialog: [toast, 'أُلغي الطلب', press('إلغاء الطلب')],
  Arrange: [page => page.evaluate(() => (globalThis as unknown as { moved: string }).moved), '3=1', async page => {
    /* What the list saves after the third row was dragged to the top. */
    await page.evaluate(() => { (globalThis as unknown as { moved: string }).moved = ''; });
    await page.route('**/Services/Sales/Order/Update', async route => {
      const { EntityId, Entity } = route.request().postDataJSON() as { EntityId: number; Entity: { displayOrder: number } };
      await page.evaluate(one => { const all = globalThis as unknown as { moved: string }; all.moved = `${all.moved} ${one}`.trim(); }, `${EntityId}=${Entity.displayOrder}`);
      await route.fulfill({ contentType: 'application/json', body: '{}' });
    });
    const cell = (row: number) => page.locator('.slick-row').nth(row).locator('.slick-cell').first();
    await cell(2).waitFor();
    const [from, to] = [(await cell(2).boundingBox())!, (await cell(0).boundingBox())!];
    await page.mouse.move(from.x + 20, from.y + 10);
    await page.mouse.down();
    await page.mouse.move(from.x + 20, from.y - 10, { steps: 3 });
    await page.mouse.move(to.x + 20, to.y + 2, { steps: 5 });
    await page.mouse.up();
  }],
  Pager: [async page => (await page.locator('.slick-row').allInnerTexts()).slice(0, 1).join(''), 'LZ-26', page => page.locator('.slick-pg-next').click()],
  Kanban: [page => page.locator('[data-cell][data-column="sent"] [data-card]').count(), 2, async page => {
    await page.route('**/Services/Purchasing/Supply/Move', route => route.fulfill({ contentType: 'application/json', body: '{}' }));
    await page.locator('[data-card="PO-101"] button').focus();
    await page.keyboard.press('Alt+ArrowLeft');
  }],
  ConfirmDialog: [toast, 'حُذف المنتج', press('Yes')],
};

test('every example for the framework is run here', () => {
  expect(Object.keys(seen).toSorted()).toEqual(files.map(file => path.parse(file).name).toSorted());
});

test.concurrent.each(Object.keys(seen))('%s does with the framework what its page shows', async name => {
  const file = files.find(one => path.parse(one).name === name)!;
  const code = inLanguage(fs.readFileSync(path.join(FOLDER, file), 'utf8'), 'ar');
  const html = /^\/\* (.*?) \*\//.exec(code)![1]!;
  const built = await esbuild.build({
    stdin: { contents: code, loader: path.extname(file) === '.tsx' ? 'tsx' : 'ts', resolveDir: FOLDER }, jsx: 'automatic', bundle: true, write: false, format: 'iife',
    plugins: [{ name: 'framework', setup: build => {
      build.onResolve({ filter: /^@serenity-is\/corelib$/ }, () => ({ path: 'corelib', namespace: 'page' }));
      build.onResolve({ filter: /^@serenity-is\/sleekgrid$/ }, () => ({ path: 'sleekgrid', namespace: 'page' }));
      build.onLoad({ filter: /.*/, namespace: 'page' }, ({ path: from }) => ({ contents: `module.exports = globalThis.${from === 'corelib' ? 'Serenity' : 'Slick'};` })); // dependency-note
    } }],
  });
  const frame = scenes(ROOT).find(scene => scene.name === 'bridge-fields')!.html('ar').replace('data-part="fields"', 'data-part=""');
  const sheets = [...code.matchAll(/`(lozema-[a-z-]+\.css)`/g)].map(([, sheet]) => `<link rel="stylesheet" href="/src/Lozema.Core/dist/${sheet}">`).join('');
  const place = html.startsWith('<form') ? html : html.startsWith('<') ? `<form>${html}</form>` : '';
  server.pages.set(`/${name}`, `<!doctype html><html lang="ar" dir="rtl" data-lz-theme="haly">${frame}${sheets}${place}<script>${built.outputFiles[0]!.text.replaceAll('</script', '<\\/script')}</script></html>`);
  const page = await browser.newPage({ viewport: { width: 1000, height: 700 }, locale: 'ar' });
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  /* The list of an example asks its service as soon as it stands there. */
  await page.route('**/Services/Sales/Order/List', route => {
    const { Skip = 0, Take = 0 } = route.request().postDataJSON() as { Skip?: number; Take?: number };
    return route.fulfill({ contentType: 'application/json', body: JSON.stringify({ Entities: Array.from({ length: Take || 4 }, (_, at) => ({ id: Skip + at + 1, code: `LZ-${Skip + at + 1}`, displayOrder: Skip + at + 1 })), TotalCount: 830, Skip, Take }) });
  });
  await page.goto(`${server.url}/${name}`);
  const [look, expected, first] = seen[name]!;
  await first?.(page);
  /* Not expect.poll: beside other tests it can lose its own. */
  for (let tries = 0; tries < 40 && await look(page) !== expected; tries++) await page.waitForTimeout(50);
  expect(await look(page)).toBe(expected);
  expect(problems).toEqual([]);
  await page.close();
});
