import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.1. Dialogs and panels: the page behind stays locked; the focus enters, stays and returns; Escape works. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  /* With the scrollbars that a mouse gives, because the page must not move when one goes away. */
  browser = await launch({ ignoreDefaultArgs: ['--hide-scrollbars'] });
  server = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

type Lang = 'ar' | 'en';
const open = (lang: Lang, name = 'dialogs', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
const focused = (page: Page) => page.evaluate(() => (document.activeElement as HTMLInputElement | null)?.labels?.[0]?.textContent || document.activeElement?.getAttribute('aria-label') || document.activeElement?.textContent);
const words = {
  ar: { edit: 'تعديل', editTitle: 'تعديل التصنيف', name: 'الاسم', part: 'يتبع', start: 'يبدأ في', chairs: 'الكراسي', save: 'حفظ', saved: 'حُفظ التصنيف', cancel: 'إلغاء', close: 'إغلاق', copy: 'نسخ الرابط', copied: 'نُسخ الرابط', unsaved: 'تغييرات غير محفوظة', discard: 'تجاهل التغييرات', keep: 'متابعة التحرير', del: 'حذف الطلب', delTitle: 'حذف الطلب 11077؟', delText: 'لا يمكن التراجع عن الحذف.', yes: 'حذف', year: 'إغلاق السنة', yearTitle: 'إغلاق سنة 2026؟', invoices: 'بقيت 3 فواتير مفتوحة.', terms: 'الشروط', read: 'قرأتها', customer: 'العميل', details: 'تفاصيل العميل', pin: 'تثبيت', send: 'إرسال رسالة', done: 'تم', onPage: 'زر في الصفحة', order: 'الطلب', note: 'ملاحظة', previous: 'السجل السابق', next: 'السجل التالي', back: 'رجوع إلى القائمة', taken: 'سجل آخر يحمل الرقم نفسه.' },
  en: { edit: 'Edit', editTitle: 'Edit category', name: 'Name', part: 'Part of', start: 'Starts on', chairs: 'Chairs', save: 'Save', saved: 'The category was saved', cancel: 'Cancel', close: 'Close', copy: 'Copy the link', copied: 'The link was copied', unsaved: 'Unsaved changes', discard: 'Discard changes', keep: 'Keep editing', del: 'Delete the order', delTitle: 'Delete order 11077?', delText: 'This cannot be undone.', yes: 'Delete', year: 'Close the year', yearTitle: 'Close the year 2026?', invoices: '3 invoices are still open.', terms: 'Terms', read: 'I have read them', customer: 'Customer', details: 'Customer details', pin: 'Pin', send: 'Send a message', done: 'Done', onPage: 'Button on the page', order: 'Order', note: 'Note', previous: 'Previous record', next: 'Next record', back: 'Back to the list', taken: 'Another record has the same number.' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const dialogs = (page: Page) => page.locator('dialog[open]').count();

  test('the page behind stays locked and does not move', async () => {
    const page = await open(lang);
    await page.mouse.wheel(0, 90);
    /* Safari takes several frames for one turn of the wheel. */
    await page.waitForFunction(() => {
      const [last, now] = [document.body.dataset['at'], String(window.scrollY)];
      document.body.dataset['at'] = now;
      return window.scrollY > 0 && last === now;
    }, null, { polling: 200 });
    const where = () => page.evaluate(() => { const { x, y, width } = document.querySelector('h1')!.getBoundingClientRect(); return [x, y, width, window.scrollY]; });
    const before = await where();
    await button(page, w.terms).evaluate((e: HTMLElement) => e.click());
    expect(await where()).toEqual(before);
    await page.mouse.move(5, 300);
    await page.mouse.wheel(0, 400);
    await page.locator('.lz-dialog-body').hover();
    await page.mouse.wheel(0, 9000);
    await page.waitForFunction(() => document.querySelector('.lz-dialog-body')!.scrollTop > 100);
    await page.mouse.wheel(0, 9000);
    expect(await where()).toEqual(before);
    /* This one must be answered with a button. */
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect(await dialogs(page)).toBe(1);
    await button(page, w.read).click();
    expect([await dialogs(page), await where()]).toEqual([0, before]);
    await page.close();
  });

  test('the focus enters, stays and returns', async () => {
    const page = await open(lang);
    await button(page, w.edit).press('Enter');
    const dialog = page.getByRole('dialog', { name: w.editTitle });
    expect(await dialog.count()).toBe(1);
    expect(await focused(page)).toContain(w.name);
    for (const key of ['Tab', 'Shift+Tab']) {
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press(key);
        expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement!.closest('dialog') !== null)).toBe(true);
      }
    }
    await page.keyboard.press('Escape');
    expect([await dialogs(page), await focused(page)]).toEqual([0, w.edit]);
    await page.close();
  });

  test('what was typed is not lost without a question', async () => {
    const page = await open(lang);
    await button(page, w.edit).click();
    const name = page.getByRole('textbox', { name: w.name });
    await name.fill('X');
    await name.press('Escape');
    const question = page.getByRole('alertdialog', { name: w.unsaved });
    await question.waitFor();
    expect(await focused(page)).toBe(w.keep);
    await page.keyboard.press('Escape');
    expect([await dialogs(page), await name.inputValue()]).toEqual([1, 'X']);
    expect(await focused(page)).toContain(w.name);
    await button(page, w.cancel).click();
    await button(page, w.keep).click();
    await button(page, w.close).click();
    await button(page, w.discard).click();
    expect([await dialogs(page), await focused(page)]).toEqual([0, w.edit]);
    await button(page, w.edit).click();
    expect(await name.inputValue()).toBe(w.chairs);
    await page.close();
  });

  test('Escape closes a list or a calendar first, and then the dialog', async () => {
    const page = await open(lang);
    await button(page, w.edit).click();
    const part = page.getByRole('combobox', { name: w.part });
    await part.press('ArrowDown');
    expect(await page.getByRole('option').count()).toBeGreaterThan(0);
    await page.keyboard.press('Escape');
    expect([await page.getByRole('option').count(), await dialogs(page)]).toEqual([0, 1]);
    await page.locator('.lz-dialog-body .lz-icon').last().click();
    await page.getByRole('grid').waitFor();
    await page.keyboard.press('Escape');
    expect([await page.getByRole('grid').count(), await dialogs(page)]).toEqual([0, 1]);
    await page.keyboard.press('Escape');
    expect(await dialogs(page)).toBe(0);
    await page.close();
  });

  test('messages can be used and are read out while a dialog is open, and after it closed', async () => {
    const page = await open(lang);
    await button(page, w.edit).click();
    await button(page, w.copy).click();
    const said = page.locator('output');
    await said.filter({ hasText: w.copied }).waitFor({ state: 'attached' });
    expect(await said.filter({ hasText: w.copied }).evaluate(e => e.closest('dialog') !== null)).toBe(true);
    const toast = page.locator('.lz-toast', { hasText: w.copied });
    await toast.getByRole('button', { name: w.close }).click();
    expect([await toast.count(), await dialogs(page)]).toEqual([0, 1]);
    await page.getByRole('textbox', { name: w.name }).press('Enter');
    await said.filter({ hasText: w.saved }).waitFor({ state: 'attached' });
    expect([await dialogs(page), await said.filter({ hasText: w.copied }).count(), await focused(page)]).toEqual([0, 0, w.edit]);
    await page.close();
  });

  test('the time of a message goes on when a dialog opens or closes', async () => {
    const page = await open(lang);
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await button(page, w.edit).click();
    await page.getByRole('textbox', { name: w.name }).press('Enter');
    const toast = page.locator('.lz-toast', { hasText: w.saved });
    await page.clock.runFor(1000);
    await toast.waitFor();
    await page.clock.runFor(3000);
    await button(page, w.customer).click();
    expect(await toast.count()).toBe(1);
    await page.clock.runFor(2500);
    expect(await toast.count()).toBe(0);
    await page.close();
  });

  test('a message never lies over the buttons of a dialog', async () => {
    for (const viewport of [{ width: 390, height: 844 }, { width: 1280, height: 760 }]) {
      const page = await open(lang, 'dialogs', { viewport });
      await button(page, w.edit).click();
      await button(page, w.copy).click();
      const toast = page.locator('.lz-toast', { hasText: w.copied });
      await toast.waitFor();
      /* `click` waits, and then fails, while something else would take the press. This message stays until somebody closes it. */
      await button(page, w.save).click();
      expect(await dialogs(page)).toBe(0);
      /* The message of the last step stays while the next window opens. */
      await button(page, w.customer).click();
      await toast.waitFor();
      await button(page, w.done).click();
      expect(await dialogs(page)).toBe(0);
      await page.close();
    }
  });

  test('a risky step starts on Cancel, waits for the work and says why it failed', async () => {
    const page = await open(lang);
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await button(page, w.del).click();
    const question = page.getByRole('alertdialog', { name: w.delTitle, description: w.delText });
    expect([await question.count(), await focused(page)]).toEqual([1, w.cancel]);
    await question.getByRole('button', { name: w.yes }).click();
    await page.keyboard.press('Escape');
    await page.keyboard.press('Escape');
    expect(await question.count()).toBe(1);
    await page.clock.runFor(200);
    await question.waitFor({ state: 'detached' });
    expect([await page.locator('[data-test="numbers"]').textContent(), await focused(page)]).toEqual(['1 0', w.del]);
    await page.clock.runFor(200);

    await button(page, w.year).click();
    const failing = page.getByRole('alertdialog', { name: w.yearTitle });
    expect(await focused(page)).toBe(w.year);
    await page.keyboard.press('Enter');
    await page.clock.runFor(200);
    await failing.getByRole('alert').filter({ hasText: w.invoices }).waitFor();
    await failing.getByRole('button', { name: w.cancel }).click();
    expect(await dialogs(page)).toBe(0);
    await page.close();
  });

  test('a side panel opens at the end side; a press beside it closes only the panel', async () => {
    const page = await open(lang);
    await button(page, w.customer).click();
    const panel = page.getByRole('dialog', { name: w.details });
    const box = (await panel.boundingBox())!;
    const width = await page.evaluate(() => document.documentElement.clientWidth);
    expect(lang === 'ar' ? Math.abs(box.x) < 20 : Math.abs(box.x + box.width - width) < 20).toBe(true);
    const below = (await button(page, w.onPage).boundingBox().catch(() => null)) ?? (await page.locator('button', { hasText: w.onPage }).boundingBox())!;
    await page.mouse.click(below.x + below.width / 2, below.y + below.height / 2);
    expect([await dialogs(page), await page.locator('[data-test="numbers"]').textContent(), await focused(page)]).toEqual([0, '2 0', w.customer]);
    await page.close();
  });

  test('a pinned panel leaves the page usable, and F6 goes there and back', async () => {
    const page = await open(lang);
    await button(page, w.customer).click();
    await button(page, w.pin).click();
    const panel = page.getByRole('complementary', { name: w.details });
    expect([await panel.count(), await dialogs(page)]).toEqual([1, 0]);
    expect(await panel.evaluate(e => e.contains(document.activeElement))).toBe(true);
    await button(page, w.onPage).click();
    expect(await page.locator('[data-test="numbers"]').textContent()).toBe('2 1');
    await page.keyboard.press('F6');
    expect(await panel.evaluate(e => e.contains(document.activeElement))).toBe(true);
    await page.keyboard.press('F6');
    expect(await focused(page)).toBe(w.onPage);
    await page.keyboard.press('Escape');
    expect(await panel.count()).toBe(1);
    await page.keyboard.press('F6');
    await page.keyboard.press('Escape');
    expect([await panel.count(), await focused(page)]).toEqual([0, w.onPage]);
    await page.close();
  });

  test('on a phone a dialog and a panel fill the screen, a question does not', async () => {
    const page = await open(lang, 'dialogs', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
    const size = async () => { const box = (await page.locator('dialog[open]').boundingBox())!; return [Math.round(box.width), Math.round(box.height)]; };
    await button(page, w.edit).click();
    expect(await size()).toEqual([390, 844]);
    await button(page, w.close).click();
    await button(page, w.customer).click();
    expect([await size(), await button(page, w.pin).count()]).toEqual([[390, 844], 0]);
    await button(page, w.done).click();
    await button(page, w.del).click();
    expect((await size())[1]).toBeLessThan(400);
    await page.close();
  });

  test('a record has its own address, so Back works and a sent address opens it', async () => {
    const page = await open(lang, 'records');
    const title = page.getByRole('heading', { level: 1 });
    const start = page.url();
    await button(page, '11077').click();
    expect([await title.textContent(), page.url(), await focused(page)]).toEqual([`${w.order} 11077`, `${start}?order=11077`, `${w.order} 11077`]);
    await button(page, w.next).click();
    expect([await title.textContent(), await button(page, w.next).isDisabled(), await button(page, w.save).count(), await button(page, w.yes).count()]).toEqual([`${w.order} 11078`, true, 0, 0]);
    await page.goBack();
    await page.getByRole('heading', { name: '11077' }).waitFor();
    await button(page, w.back).click();
    expect(page.url()).toBe(start);
    await page.goBack();
    await page.getByRole('heading', { name: '11077' }).waitFor();
    await page.close();
  });

  test('Ctrl S saves once, a failure is shown, and leaving with changes asks first', async () => {
    const page = await open(lang, 'records');
    await button(page, '11077').click();
    const note = page.getByRole('textbox', { name: w.note });
    const saves = page.locator('[data-test="saves"]');
    await note.fill('!');
    await note.press('Control+s');
    await page.getByRole('alert').filter({ hasText: w.taken }).waitFor();
    /* The clock of the page stands still, so the second press comes while the first one is still saving. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await note.fill('ok');
    await note.press('Control+s');
    await note.press('Control+s');
    await page.clock.runFor(200);
    await page.clock.resume();
    await page.waitForFunction(() => document.querySelector('[data-test="saves"]')?.textContent === '1');
    expect([await saves.textContent(), await note.inputValue(), await page.getByRole('alert').filter({ hasText: w.taken }).count()]).toEqual(['1', '', 0]);
    await note.fill('new');
    await button(page, w.next).click();
    await button(page, w.keep).click();
    expect(await note.inputValue()).toBe('new');
    await button(page, w.next).click();
    await button(page, w.discard).click();
    expect(await page.getByRole('heading', { level: 1 }).textContent()).toBe(`${w.order} 11078`);
    await page.keyboard.press('Escape');
    expect(await page.getByRole('heading', { level: 1 }).textContent()).not.toContain('1107');
    await page.close();
  });
});
