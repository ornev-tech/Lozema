import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* The image manager of the product page (IM-03.6, LZ-INP-13). Every change goes to the server at once. */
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
  ar: { earlier: 'نقل haly-red.webp إلى الأمام', later: 'نقل front.png إلى الخلف', options: 'خيارات haly-red.webp', main: 'تعيين كصورة رئيسية', remove: 'حذف', cancel: 'إلغاء', notMoved: 'لم يُحفظ الترتيب، وعاد كما كان.', pickFront: 'تحديد front.png', pickLost: 'تحديد lost.png', pickRed: 'تحديد haly-red.webp', removePicked: 'حذف المحدد', two: 'حذف صورتان؟', denied: 'لا تملك صلاحية الحذف.', wrong: 'هذا النوع من الملفات غير مسموح', big: 'الملف أكبر من المسموح، وهو 1 م.ب', room: 'لا مكان لهذه الصورة. المسموح 6 صور.', again: 'إعادة رفع fail.png', bad: 'الملف ليس صورة سليمة.', stop: 'إيقاف رفع slow.png', full: /المسموح 6 صور/, noImages: 'لا توجد صور', view: 'عرض الصورة 1: الكرسي من الأمام', place: 'صورة 1 من 4', next: 'ArrowLeft' },
  en: { earlier: 'Move haly-red.webp earlier', later: 'Move front.png later', options: 'Options for haly-red.webp', main: 'Set as the main image', remove: 'Delete', cancel: 'Cancel', notMoved: 'The order was not saved and is as it was before.', pickFront: 'Select front.png', pickLost: 'Select lost.png', pickRed: 'Select haly-red.webp', removePicked: 'Delete selected', two: 'Delete 2 images?', denied: 'You may not delete it.', wrong: 'This type of file is not allowed', big: 'The file is larger than 1 MB', room: 'There is no room for this image. 6 images are allowed.', again: 'Upload fail.png again', bad: 'The file is not a good image.', stop: 'Stop uploading slow.png', full: /6 images are allowed/, noImages: 'No images', view: 'View image 1: The chair from the front', place: 'Image 1 of 4', next: 'ArrowRight' },
} as const;
const file = (name: string, mimeType = 'image/png', bytes = 100) => ({ name, mimeType, buffer: Buffer.alloc(bytes) });

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'image-manager', options = {}) => openExample(browser, server, name, lang, { viewport: { width: 1200, height: 900 }, ...options });
  const ids = (page: Page) => page.locator('[data-image]').evaluateAll(all => all.map(one => (one as HTMLElement).dataset['image']).join(' '));
  const order = (page: Page, wanted: string) => page.waitForFunction(value => [...document.querySelectorAll<HTMLElement>('[data-image]')].map(one => one.dataset['image']).join(' ') === value, wanted);
  const log = (page: Page, wanted: string) => page.waitForFunction(value => document.querySelector<HTMLElement>('[data-log]')!.dataset['log'] === value, wanted);
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const hasFocus = (page: Page, name: string) => button(page, name).evaluate(element => element === document.activeElement);

  test('the order changes by button and by key, is saved at once, and the focus stays', async () => {
    const page = await open();
    await button(page, w.earlier).click();
    await order(page, 'front red side lost');
    await log(page, 'move front red side lost');
    expect(await hasFocus(page, w.earlier)).toBe(true);
    await button(page, w.view).focus();
    await page.keyboard.press(`Alt+${w.next}`);
    await order(page, 'red front side lost');
    expect(await page.evaluate(() => (document.activeElement!.closest('[data-image]') as HTMLElement).dataset['image'])).toBe('front');
    /* The main image is the first one. */
    expect(await page.locator('[data-image="red"] .lz-image-main').count()).toBe(1);
    await page.close();
  });

  test('an order that is not saved goes back', async () => {
    const page = await open();
    await button(page, w.earlier).click();
    await log(page, 'move front red side lost');
    await page.waitForTimeout(100);
    await button(page, w.later).click();
    await log(page, 'move front red side lost; move red front side lost');
    await page.waitForTimeout(100);
    await button(page, w.later).click();
    await page.getByText(w.notMoved).first().waitFor();
    expect(await ids(page)).toBe('red front side lost');
    await page.close();
  });

  test('an image becomes the main one from its menu, or by dragging', async () => {
    const page = await open();
    await button(page, w.options).click();
    await page.getByRole('menuitem', { name: w.main }).click();
    await order(page, 'red front side lost');
    await page.waitForTimeout(100);
    await page.locator('[data-image="lost"] .lz-image-picture').dragTo(page.locator('[data-image="front"]'));
    await order(page, 'red lost front side');
    await page.close();
  });

  test('images are deleted after a question, and a refusal is told in it', async () => {
    const page = await open();
    await page.getByRole('checkbox', { name: w.pickFront }).check();
    await page.getByRole('checkbox', { name: w.pickLost }).check();
    await button(page, w.removePicked).click();
    const question = page.getByRole('alertdialog', { name: w.two });
    await question.getByRole('button', { name: w.remove }).click();
    await question.getByText(w.denied).waitFor();
    expect(await ids(page)).toBe('front side red lost');
    await question.getByRole('button', { name: w.cancel }).click();
    await page.getByRole('checkbox', { name: w.pickLost }).uncheck();
    await page.getByRole('checkbox', { name: w.pickRed }).check();
    await button(page, w.removePicked).click();
    await question.getByRole('button', { name: w.remove }).click();
    await log(page, 'remove front red');
    await question.waitFor({ state: 'detached' });
    expect(await ids(page)).toBe('side lost');
    expect(await page.evaluate(() => (document.activeElement as HTMLElement).dataset['part'])).toBe('view');
    await page.close();
  });

  test('files are checked, sent one after the other, and can be sent again', async () => {
    const page = await open();
    await page.locator('input[type="file"]').setInputFiles([file('letter.pdf', 'application/pdf'), file('huge.png', 'image/png', 1_200_000), file('fail.png'), file('one.png'), file('late.png')]);
    await page.getByText(w.wrong).first().waitFor();
    expect(await page.locator('.lz-image').getByText(w.big).count()).toBe(1);
    expect(await page.locator('.lz-image').getByText(w.room).count()).toBe(1);
    await page.locator('.lz-image').getByText(w.bad).waitFor();
    await order(page, 'front side red lost one.png');
    await button(page, w.again).click();
    await order(page, 'front side red lost one.png fail.png');
    await log(page, 'add fail.png; add one.png; add fail.png');
    /* Six are there, so no more can be chosen. */
    await page.getByText(w.full).first().waitFor();
    expect(await page.locator('input[type="file"]').isDisabled()).toBe(true);
    await page.close();
  });

  test('an upload can be stopped, and the next one goes on', async () => {
    const page = await open();
    await page.locator('input[type="file"]').setInputFiles([file('slow.png'), file('next.png')]);
    await page.getByRole('progressbar', { name: 'slow.png' }).waitFor();
    await button(page, w.stop).click();
    await page.getByRole('progressbar', { name: 'slow.png' }).waitFor({ state: 'detached' });
    await order(page, 'front side red lost next.png');
    expect(await page.locator('[data-log]').getAttribute('data-log')).toBe('add next.png');
    await page.close();
  });

  test('files can be dropped', async () => {
    const page = await open('image-manager-empty');
    const data = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['x'], 'dropped.png', { type: 'image/png' }));
      return transfer;
    });
    await page.locator('.lz-images-drop').dispatchEvent('drop', { dataTransfer: data });
    await order(page, 'dropped.png');
    await page.close();
  });

  test('a picture opens large, and without the right to change there is nothing to press but that', async () => {
    const page = await open();
    await button(page, w.view).click();
    await page.getByRole('region', { name: w.place }).waitFor();
    await page.keyboard.press('Escape');
    expect(await hasFocus(page, w.view)).toBe(true);
    await page.close();
    const read = await open('image-manager-read');
    expect(await read.locator('.lz-images').getByRole('button').count()).toBe(2);
    expect(await read.locator('.lz-images input').count()).toBe(0);
    await read.close();
  });
});
