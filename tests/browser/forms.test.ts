import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.5. Errors lead to their fields, unsaved work is not lost, and the filters of a list live in the address. */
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
  ar: { arabic: 'الاسم (العربية) (مطلوب)', english: 'الاسم (English)', code: 'رمز المنتج (مطلوب)', note: 'ملاحظة', notes: 'ملاحظات', save: 'حفظ', discard: 'تجاهل التغييرات', two: 'يوجد خطآن', one: 'يوجد خطأ واحد', noName: 'اكتب الاسم بالعربية', noCode: 'اكتب رمز المنتج', used: 'الرمز A-1 مستخدم في منتج آخر', short: 'الملاحظة قصيرة جدًا', products: 'المنتجات', leaveTitle: 'مغادرة الصفحة بلا حفظ؟', leave: 'مغادرة بلا حفظ', stay: 'البقاء هنا', missing: 'بلا ترجمة: English', timeout: 'مهلة الجلسة', reset: 'استخدام الافتراضية', mail: 'رسالة عند كل دخول جديد', list: 'اسم القائمة', column: 'عمود السعر (مطلوب)', next: 'التالي', back: 'السابق', skip: 'تخطٍ', finish: 'بدء الاستيراد', started: 'بدأ الاستيراد', review: 'المراجعة', file: 'الملف (مكتملة)', columns: 'الأعمدة', search: 'بحث', status: 'الحالة', fresh: 'جديد', clear: 'مسح التصفية', cleared: 'مُسحت التصفية', filters: 'التصفية', show: 'عرض النتائج' },
  en: { arabic: 'Name (العربية) (required)', english: 'Name (English)', code: 'Product code (required)', note: 'Note', notes: 'Notes', save: 'Save', discard: 'Discard changes', two: 'There are 2 errors', one: 'There is 1 error', noName: 'Enter the Arabic name', noCode: 'Enter the product code', used: 'The code A-1 belongs to another product', short: 'The note is too short', products: 'Products', leaveTitle: 'Leave without saving?', leave: 'Leave without saving', stay: 'Stay here', missing: 'Not translated: English', timeout: 'Session timeout', reset: 'Use the default', mail: 'A message for each new sign-in', list: 'Name of the list', column: 'Price column (required)', next: 'Next', back: 'Back', skip: 'Skip', finish: 'Start the import', started: 'The import has started', review: 'Review', file: 'File (done)', columns: 'Columns', search: 'Search', status: 'Status', fresh: 'New', clear: 'Clear filters', cleared: 'Filters cleared', filters: 'Filters', show: 'Show results' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name: string, options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const field = (page: Page, name: string) => page.getByLabel(name, { exact: true });
  const hasFocus = (page: Page, id: string) => page.waitForFunction(wanted => document.activeElement?.id === wanted, id);
  const summary = (page: Page, name: string) => page.getByRole('region', { name, exact: true });

  test('errors stand in one list that leads into a closed section and a hidden tab', async () => {
    const page = await open('form');
    expect(await field(page, w.code).isVisible()).toBe(false);
    await field(page, w.arabic).fill('');
    await button(page, w.save).click();
    await summary(page, w.two).waitFor();
    expect(await summary(page, w.two).evaluate(e => e === document.activeElement)).toBe(true);
    /* The section opened by itself. */
    await field(page, w.code).waitFor();
    await page.getByRole('link', { name: w.noName }).press('Enter');
    await hasFocus(page, 'name-ar');
    await page.getByRole('link', { name: w.noCode }).click();
    await hasFocus(page, 'code');
    await field(page, w.arabic).fill('ا');
    await field(page, w.code).fill('B-2');
    await page.getByRole('tab', { name: w.notes }).click();
    await field(page, w.note).fill('x');
    await page.getByRole('tab').first().click();
    await button(page, w.save).click();
    await page.getByRole('link', { name: w.short }).click();
    await hasFocus(page, 'note');
    expect(await field(page, w.note).isVisible()).toBe(true);
    await page.close();
  });

  test('an error of the server uses the same list and takes the focus again', async () => {
    const page = await open('form');
    await field(page, w.arabic).fill('ا');
    await button(page, w.save).click();
    await summary(page, w.one).waitFor();
    await field(page, w.code).fill('A-1');
    await button(page, w.save).click();
    await page.getByRole('link', { name: w.used }).waitFor();
    expect(await summary(page, w.one).evaluate(e => e === document.activeElement)).toBe(true);
    await page.close();
  });

  test('the save bar shows only while something is unsaved, and the key S saves in every keyboard layout', async () => {
    const page = await open('form');
    expect(await button(page, w.save).count()).toBe(0);
    await field(page, w.arabic).fill('ا');
    await button(page, w.discard).click();
    expect(await field(page, w.arabic).inputValue()).toBe('كرسي مكتب');
    expect(await button(page, w.save).count()).toBe(0);
    await field(page, w.arabic).fill('ا');
    await button(page, w.save).waitFor();
    const isStopped = await page.evaluate(() => !document.activeElement!.dispatchEvent(new KeyboardEvent('keydown', { key: 'س', code: 'KeyS', ctrlKey: true, bubbles: true, cancelable: true })));
    expect(isStopped).toBe(true);
    await summary(page, w.one).waitFor();
    await field(page, w.code).fill('B-2');
    await page.keyboard.press('Control+s');
    await button(page, w.save).waitFor({ state: 'detached' });
    await page.close();
  });

  test('the bar does not cover the field that has the focus', async () => {
    const page = await open('form', { viewport: { width: 390, height: 420 } });
    await field(page, w.arabic).fill('');
    await button(page, w.save).press('Enter');
    await page.getByRole('link', { name: w.noCode }).click();
    await hasFocus(page, 'code');
    await page.waitForFunction(() => {
      const bar = document.querySelector('.lz-savebar')!.getBoundingClientRect();
      const { bottom, top } = document.activeElement!.getBoundingClientRect();
      return top >= 0 && bottom <= bar.top;
    });
    await page.close();
  });

  test('leaving with changes asks once, on a link and on the back arrow', async () => {
    const page = await open('form');
    let browserAsked = 0;
    page.on('dialog', dialog => {
      browserAsked++;
      void dialog.accept();
    });
    const link = page.getByRole('link', { name: w.products });
    const question = page.getByRole('alertdialog', { name: w.leaveTitle }).or(page.getByRole('dialog', { name: w.leaveTitle }));
    await field(page, w.arabic).fill('ا');
    await link.click();
    await question.waitFor();
    await button(page, w.stay).click();
    await question.waitFor({ state: 'detached' });
    expect(await field(page, w.arabic).inputValue()).toBe('ا');
    /* What the back arrow of the frame does. */
    const isStopped = () => page.evaluate(() => !document.dispatchEvent(new CustomEvent('lozema:leave', { cancelable: true, detail: () => { document.body.dataset['left'] = 'yes'; } })));
    expect(await isStopped()).toBe(true);
    await question.waitFor();
    await button(page, w.leave).click();
    await page.waitForFunction(() => document.body.dataset['left'] === 'yes');
    await field(page, w.arabic).fill('كرسي مكتب 2');
    await button(page, w.discard).click();
    await field(page, w.arabic).fill('ب');
    await link.click();
    await question.waitFor();
    await button(page, w.leave).click();
    await page.waitForURL('**?page=products');
    expect(browserAsked).toBe(0);
    await page.close();
  });

  test('closing the tab with changes makes the browser ask, and without changes nobody asks', async () => {
    const page = await open('form');
    const asks = () => page.evaluate(() => !window.dispatchEvent(new Event('beforeunload', { cancelable: true })));
    expect(await asks()).toBe(false);
    await field(page, w.arabic).fill('ا');
    await button(page, w.save).waitFor();
    expect(await asks()).toBe(true);
    await button(page, w.discard).click();
    await button(page, w.save).waitFor({ state: 'detached' });
    expect(await asks()).toBe(false);
    await page.getByRole('link', { name: w.products }).click();
    await page.waitForURL('**?page=products');
    await page.close();
  });

  test('each translation keeps the direction of its language, and missing ones are named', async () => {
    const page = await open('form');
    const look = (name: string) => field(page, name).evaluate(e => [getComputedStyle(e).direction, e.closest('[lang]')?.getAttribute('lang')]);
    expect(await look(w.arabic)).toEqual(['rtl', 'ar']);
    await page.getByText(w.missing).waitFor();
    await page.getByRole('tab', { name: 'English' }).click();
    expect(await look(w.english)).toEqual(['ltr', 'en']);
    await field(page, w.english).fill('Chair');
    await page.getByText(w.missing).waitFor({ state: 'detached' });
    await page.close();
  });

  test('a setting names its control, returns to the default, and puts the control under the text on a phone', async () => {
    const page = await open('setting-rows');
    const time = field(page, w.timeout);
    const beside = () => time.evaluate(e => { const label = (e as HTMLInputElement).labels![0]!.getBoundingClientRect(); const own = e.getBoundingClientRect(); return own.top < label.bottom + 30 && (own.right < label.left || own.left > label.right); });
    expect(await beside()).toBe(true);
    await button(page, w.reset).click();
    expect(await time.inputValue()).toBe('30');
    expect(await button(page, w.reset).count()).toBe(0);
    const mail = page.getByRole('switch', { name: w.mail });
    await mail.click();
    expect(await mail.isChecked()).toBe(false);
    /* The name can be pressed too. */
    await page.getByText(w.mail, { exact: true }).click();
    expect(await mail.isChecked()).toBe(true);
    await page.setViewportSize({ width: 390, height: 800 });
    expect(await beside()).toBe(false);
    await page.close();
  });

  test('steps check before the next one and keep what was entered', async () => {
    const page = await open('wizard');
    await button(page, w.next).click();
    await page.waitForFunction(() => document.querySelector('[aria-invalid="true"]'));
    expect(await page.locator('[aria-current="step"]').textContent()).toContain(w.columns);
    await field(page, w.column).fill('3');
    await button(page, w.back).click();
    await page.waitForFunction(() => document.activeElement?.tagName === 'H2');
    await field(page, w.list).fill('X-9');
    /* Enter in a field goes on, as in every form. */
    await field(page, w.list).press('Enter');
    await field(page, w.column).waitFor();
    expect(await field(page, w.column).inputValue()).toBe('3');
    await button(page, w.next).click();
    await button(page, w.skip).click();
    await button(page, w.finish).waitFor();
    expect(await page.getByRole('heading', { level: 2 }).textContent()).toContain(w.review);
    await page.getByRole('button', { name: w.file }).click();
    expect(await field(page, w.list).inputValue()).toBe('X-9');
    await page.getByRole('button', { name: w.review }).click();
    await button(page, w.finish).click();
    await page.getByText(w.started).waitFor();
    await page.close();
  });

  test('the hint of the search is read from its first word, and its sign does not touch the edge', async () => {
    const page = await open('list');
    const found = await page.locator('.lz-find .lz-box').evaluate(box => {
      const [edge, sign] = [box.getBoundingClientRect(), box.querySelector('svg')!.getBoundingClientRect()];
      const input = box.querySelector('input')!;
      return [getComputedStyle(input).direction, input.value, Math.min(edge.right - sign.right, sign.left - edge.left) > 8];
    });
    expect(found).toEqual([lang === 'ar' ? 'rtl' : 'ltr', '', true]);
    await page.close();
  });

  test('filters live in the address, survive a reload, and one step clears them', async () => {
    const page = await open('list');
    const rows = page.locator('.lib-list > li');
    const address = () => page.evaluate(() => Object.fromEntries(new URLSearchParams(window.location.search)));
    await page.evaluate(() => { window.history.replaceState(null, '', '?page=4&view=mine'); });
    await field(page, w.status).selectOption({ label: w.fresh });
    await page.waitForFunction(() => document.querySelectorAll('.lib-list > li').length === 2);
    /* The number of the page meant another list. What belongs to others stays. */
    expect(await address()).toEqual({ view: 'mine', status: 'new' });
    await field(page, w.search).fill('11075');
    await page.waitForFunction(() => document.querySelectorAll('.lib-list > li').length === 1);
    expect(await address()).toEqual({ view: 'mine', status: 'new', q: '11075' });
    await page.reload();
    await rows.first().waitFor();
    expect([await rows.count(), await field(page, w.search).inputValue(), await field(page, w.status).inputValue()]).toEqual([1, '11075', 'new']);
    await button(page, w.clear).click();
    await page.waitForFunction(() => document.querySelectorAll('.lib-list > li').length === 3);
    expect(await address()).toEqual({ view: 'mine' });
    expect(await field(page, w.search).evaluate(e => e === document.activeElement)).toBe(true);
    expect(await page.locator('.lz-filters output').textContent()).toContain(w.cleared);
    expect(await button(page, w.clear).count()).toBe(0);
    await page.close();
  });

  test('on a phone the filters are behind one button and the first order is near the top', async () => {
    const page = await open('list', { viewport: { width: 390, height: 800 } });
    /* The header of the frame is not on this page, so its height is added. */
    const top = await page.evaluate(() => {
      const header = document.createElement('i');
      header.style.cssText = 'position:absolute;block-size:var(--lozema-header-height)';
      document.body.append(header);
      return document.querySelector('.lib-list > li')!.getBoundingClientRect().top + header.offsetHeight;
    });
    expect(top).toBeLessThanOrEqual(330);
    await page.getByRole('button', { name: w.filters }).click();
    await field(page, w.status).selectOption({ label: w.fresh });
    await button(page, w.show).click();
    await page.getByRole('button', { name: `${w.filters} 1`, exact: true }).waitFor();
    expect(await page.locator('.lib-list > li').count()).toBe(2);
    await page.getByRole('button', { name: w.filters }).click();
    await button(page, w.clear).click();
    await button(page, w.filters).waitFor();
    expect(await page.locator('.lib-list > li').count()).toBe(3);
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await page.close();
  });
});
