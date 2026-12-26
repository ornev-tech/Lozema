/* Uses the built application in a browser, as a person does, in both languages. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const expect = (is, what) => { if (!is) throw new Error(`The application: ${what}`); };

export async function tryApplication(place) {
  const server = await serve(path.join(place, 'dist'));
  const browser = await launch();
  try {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
    page.setDefaultTimeout(10_000);
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', one => { if (one.type() === 'error') errors.push(one.text()); });
    page.on('response', one => { if (one.status() >= 400 && !one.url().endsWith('favicon.ico')) errors.push(`${one.status()} ${one.url()}`); });
    page.on('request', one => { if (!one.url().startsWith(server.url) && !one.url().startsWith('data:')) errors.push(`asked for ${one.url()}`); });
    await page.goto(`${server.url}/index.html`);
    await page.waitForSelector('.slick-row[role]');
    const root = () => page.evaluate(() => { const { lang, dir, dataset } = document.documentElement; return [lang, dir, dataset.lzTheme].join(' '); });
    const color = selector => page.locator(selector).first().evaluate(node => getComputedStyle(node).backgroundColor);
    const usable = async name => {
      await page.addScriptTag({ content: axe });
      const found = await page.evaluate(async () => (await window.axe.run()).violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`));
      expect(!found.length, `${name} has accessibility faults:\n${found.join('\n')}`);
    };
    /* The first column of the rows stands under the name of the first column. */
    const straight = async name => {
      const [head, cell] = await Promise.all(['.slick-header-column', '.slick-row[data-row="0"] .slick-cell.l0'].map(one => page.locator(one).first().boundingBox()));
      expect(Math.abs(head.x - cell.x) < 3 && Math.abs(head.width - cell.width) < 3, `${name}: the first column is at ${cell.x} and its name at ${head.x}`);
    };
    const fits = async name => expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name} scrolls sideways`);

    expect(await root() === 'ar rtl azure-accessible', `it starts as ${await root()}`);
    expect(await page.evaluate(() => document.fonts.ready.then(() => document.fonts.check('16px "IBM Plex Sans Arabic"', 'س'))), 'the Arabic font did not arrive');
    const place1 = await page.locator('.slick-header-column').first().boundingBox();
    expect(place1.x > 640, 'the first column does not stand at the right in Arabic');
    expect(await page.locator('.slick-container').getAttribute('aria-rowcount') === '401', 'the grid does not tell its 400 rows');
    expect(await page.locator('.slick-row').count() < 60, 'all rows of the grid are in the page');
    await straight('Arabic');
    await usable('Arabic');

    await page.getByRole('button', { name: 'حفظ' }).click();
    expect(await page.locator('#name').getAttribute('aria-invalid') === 'true', 'the empty name is not marked as wrong');
    await page.fill('#name', 'أباجورة');
    await page.fill('#price', '١٢٥٠');
    await page.getByRole('button', { name: 'حفظ' }).click();
    await page.getByText('حُفظ المنتج').first().waitFor();
    expect(await page.locator('.slick-container').getAttribute('aria-rowcount') === '402', 'the saved product is not in the grid');
    expect((await page.locator('.slick-row').first().textContent()).includes('1,250.00'), 'a price typed in Arabic digits is not 1,250.00');
    await page.locator('.slick-column-name').first().focus();
    await page.keyboard.press('Enter');
    expect(await page.locator('.slick-header-column').first().getAttribute('aria-sort') === 'ascending', 'Enter on a column name does not sort');
    expect((await page.locator('.slick-row[data-row="0"]').textContent()).startsWith('أباجورة'), 'the Arabic order is wrong');

    /* The parts that come in files of their own. */
    await page.getByRole('img', { name: 'يفتح صفحة المنتج' }).waitFor();
    await page.locator('input[type=file]').setInputFiles({ name: 'price.pdf', mimeType: 'application/pdf', buffer: Buffer.from('%PDF-1.4') });
    await page.getByRole('button', { name: 'تنزيل price.pdf' }).waitFor();
    await page.getByRole('separator', { name: 'عرض: الملفات' }).press('End');
    expect(await page.evaluate(() => localStorage.getItem('lozema-split-product-details') !== null), 'the sizes of the panels are not kept');
    await page.getByRole('button', { name: 'إغلاق: الرمز' }).click();
    await page.getByRole('img', { name: 'يفتح صفحة المنتج' }).waitFor({ state: 'hidden' });
    await page.getByRole('button', { name: 'فتح: الرمز' }).click();

    await page.getByRole('textbox', { name: 'الباركود' }).fill('2001234567893');
    await page.locator('.lz-quantity').getByRole('combobox', { name: 'الوحدة' }).selectOption('g');
    await page.getByRole('textbox', { name: 'رقم المبنى' }).fill('٢٩٢٩');
    await page.getByRole('textbox', { name: 'رقم المبنى' }).press('Tab');
    const parcel = JSON.parse(await page.getByRole('region', { name: 'ما يُرسل إلى شركة الشحن' }).textContent());
    expect(parcel.barcode === '2001234567893' && parcel.weight.value === 1500 && parcel.to[0] === '2929', `the parcel is ${JSON.stringify(parcel)}`);

    const plan = page.locator('section.lz-card', { has: page.getByRole('heading', { name: 'التخطيط', exact: true }) });
    await plan.getByRole('button', { name: 'نقل: ساعات الذروة' }).press('Alt+ArrowDown');
    await plan.getByRole('list', { name: 'أقسام الصفحة' }).getByRole('listitem').nth(1).filter({ hasText: 'ساعات الذروة' }).waitFor();
    expect((await plan.locator('.lz-heat tbody tr').nth(1).getByRole('cell').allTextContents()).join(' ') === '9 38 35 61', 'the heatmap has other numbers');
    await plan.getByRole('button', { name: 'مقارنة العرضين' }).click();
    await page.getByRole('dialog').getByText('فرق واحد').waitFor();
    await page.keyboard.press('Escape');
    await plan.getByRole('button', { name: 'اعتماد القاعدة' }).click();
    await plan.getByText('اختر الحدث الذي يبدأ القاعدة.').waitFor();
    await plan.getByRole('spinbutton', { name: 'كل' }).or(plan.getByRole('textbox', { name: 'كل', exact: true })).fill('3');
    await plan.getByText('FREQ=MONTHLY;INTERVAL=3;BYMONTHDAY=27').waitFor();

    /* The page may refuse a move, and then the event stays where it was. */
    const visit = plan.locator('tr[data-row=sara] [data-event] > button');
    const at = await visit.textContent();
    await visit.press('Alt+ArrowDown');
    await page.getByText('هذا الوقت محجوز').first().waitFor();
    expect(await visit.textContent() === at, 'a refused move changed the visit');
    await visit.press('Alt+ArrowRight');
    await visit.press('Alt+ArrowRight');
    await visit.press('Alt+ArrowDown');
    await plan.locator('tr[data-row=omar] [data-event]').nth(1).waitFor();
    const mount = plan.getByRole('treegrid').getByRole('row').filter({ hasText: 'التركيب' });
    await mount.press('Alt+ArrowLeft');
    await mount.filter({ hasText: '24/12/2026 – 27/12/2026' }).waitFor();

    await page.getByRole('radio', { name: 'English' }).check();
    await page.getByRole('heading', { name: 'All products' }).waitFor();
    expect(await root() === 'en ltr azure-accessible', `English is ${await root()}`);
    expect((await page.locator('.slick-header-column').first().boundingBox()).x < 640, 'the first column does not stand at the left in English');
    await straight('English');
    await usable('English');

    const before = await color('.lz-btn-main');
    const themes = await page.getByLabel('Theme').locator('option').evaluateAll(all => all.map(one => one.value));
    const seen = new Set();
    for (const theme of themes) {
      await page.getByLabel('Theme').selectOption(theme);
      expect(await root() === `en ltr ${theme}`, `${theme} is not shown`);
      await page.waitForFunction(() => document.getAnimations().length === 0);
      await usable(theme);
      seen.add(`${await color('body')} ${await color('.lz-btn-main')} ${await color('.slick-header')}`);
    }
    expect(themes.length === 6 && seen.size > 3, `${themes.length} themes give ${seen.size} looks`);
    await page.getByLabel('Theme').selectOption('azure-accessible');
    await page.getByRole('switch', { name: 'Colors of my company' }).click();
    expect(await color('.lz-btn-main') === 'rgb(91, 58, 168)' && before !== 'rgb(91, 58, 168)', 'the own color does not reach the button');

    await page.setViewportSize({ width: 320, height: 700 });
    await fits('English at 320 pixels');
    await page.getByRole('radio', { name: 'العربية' }).check();
    await page.getByRole('heading', { name: 'كل المنتجات' }).waitFor();
    await fits('Arabic at 320 pixels');
    expect(!errors.length, `errors:\n${errors.join('\n')}`);
    if (process.env.LOZEMA_PICTURES) {
      fs.mkdirSync(process.env.LOZEMA_PICTURES, { recursive: true });
      const picture = name => page.screenshot({ path: path.join(process.env.LOZEMA_PICTURES, `${name}.png`), fullPage: true });
      await picture('phone-ar');
      await page.setViewportSize({ width: 1280, height: 900 });
      await page.reload();
      await page.waitForSelector('.slick-row[role]');
      await picture('desktop-ar');
      await page.getByRole('radio', { name: 'English' }).check();
      await page.getByLabel('Theme').selectOption('azure-dark');
      await page.waitForFunction(() => document.getAnimations().length === 0);
      await picture('desktop-en-dark');
    }
    return ['the application works in Arabic and English, in six themes and with own colors, from 320 pixels on'];
  } finally {
    await browser.close();
    server.close();
  }
}
