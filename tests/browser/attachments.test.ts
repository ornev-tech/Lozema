import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-03: the files of a record, used as a person uses them. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  /* Where the machine speaks no language, Chromium gives a file with an Arabic name another one. */
  browser = await launch({ env: { ...process.env, LC_ALL: 'C.UTF-8' } });
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  /* Only the example, without the page of the library around it. A scene is one state of it. */
  const open = async (name: string, { scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const files = (page: Page) => page.getByRole('list', { name: t('ملفات الطلب', 'Files of the order') });
  const row = (page: Page, name: string) => files(page).getByRole('listitem').filter({ hasText: name });
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');
  const choose = (page: Page, ...names: readonly string[]) => page.locator('input[type=file]').setInputFiles(names.map(name => ({ name, mimeType: name.endsWith('.png') ? 'image/png' : 'text/plain', buffer: png })));
  const ready = async (options = {}) => {
    const page = await open('AttachmentManager', options);
    await files(page).waitFor();
    return page;
  };

  test('several files are sent, refused with a reason, and sent again', async ({ expect: within }) => {
    const page = await ready();
    await choose(page, 'desk.png', 'fail.png', 'notes.txt');
    await row(page, 'notes.txt').getByText(t('هذا النوع من الملفات غير مسموح', 'This type of file is not allowed')).waitFor();
    await row(page, 'fail.png').getByText(t('انقطع الاتصال أثناء الرفع', 'The connection was lost during the upload')).waitFor();
    await row(page, 'desk.png').getByRole('button', { name: t('حذف desk.png', 'Delete desk.png') }).waitFor();
    await page.getByRole('button', { name: t('إعادة رفع fail.png', 'Upload fail.png again') }).click();
    await page.getByRole('button', { name: t('حذف fail.png', 'Delete fail.png') }).waitFor();
    await within.poll(() => files(page).getByRole('listitem').count()).toBe(6);
    await page.close();
  });

  test('files are dropped', async () => {
    const page = await ready();
    const data = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['x'], 'dropped.png', { type: 'image/png' }));
      return transfer;
    });
    await page.locator('.lz-drop').dispatchEvent('dragover', { dataTransfer: data });
    await page.locator('.lz-drop-over').waitFor();
    await page.locator('.lz-drop').dispatchEvent('drop', { dataTransfer: data });
    await page.getByRole('button', { name: t('حذف dropped.png', 'Delete dropped.png') }).waitFor();
    await page.close();
  });

  test('an upload is stopped, and nothing of it stays', async ({ expect: within }) => {
    const page = await open('AttachmentManager', { scene: 'uploading' });
    await page.getByRole('progressbar').waitFor();
    await page.getByRole('button', { name: t('إيقاف رفع', 'Stop uploading') }).click();
    await page.getByRole('progressbar').waitFor({ state: 'detached' });
    await within.poll(() => files(page).getByRole('listitem').count()).toBe(3);
    await page.close();
  });

  test('images and PDF files are shown in the page', async ({ expect: within }) => {
    const page = await ready();
    const chair = t('الكرسي عند التسليم.svg', 'Chair on delivery.svg');
    await page.getByRole('button', { name: `${t('عرض', 'View')} ${chair}` }).click();
    await page.getByRole('dialog', { name: chair }).getByRole('img').first().waitFor();
    await page.keyboard.press('Escape');
    const invoice = t('فاتورة 10760.pdf', 'Invoice 10760.pdf');
    await page.getByRole('button', { name: `${t('عرض', 'View')} ${invoice}` }).click();
    const shown = page.getByRole('dialog', { name: invoice }).locator('object');
    await shown.waitFor({ state: 'attached' });
    within(await shown.getAttribute('type')).toBe('application/pdf');
    within(await page.evaluate(async address => (await (await fetch(address)).text()).slice(0, 5), (await shown.getAttribute('data'))!)).toBe('%PDF-');
    /* For a browser that shows no PDF inside a page. */
    within(await shown.locator('a[target=_blank]').getAttribute('href')).toBe(await shown.getAttribute('data'));
    await page.close();
  });

  test('a file is downloaded under its own name', async ({ expect: within }) => {
    const page = await ready();
    const invoice = t('فاتورة 10760.pdf', 'Invoice 10760.pdf');
    const [file] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: `${t('تنزيل', 'Download')} ${invoice}` }).click()]);
    /* The WebKit of the tests writes every space of a name as a line, also for a plain link. */
    within(file.suggestedFilename()).toBe(engine === 'webkit' ? invoice.replaceAll(' ', '_') : invoice);
    await page.close();
  });

  test('a file is deleted after a question, and the focus goes on', async ({ expect: within }) => {
    const page = await ready();
    const invoice = t('فاتورة 10760.pdf', 'Invoice 10760.pdf');
    await page.getByRole('button', { name: `${t('حذف', 'Delete')} ${invoice}` }).click();
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    await row(page, invoice).waitFor({ state: 'detached' });
    await within.poll(() => page.evaluate(() => document.activeElement?.closest('.lz-files > li') !== null)).toBe(true);
    /* This one may not be deleted. */
    within(await row(page, t('شروط العقد.docx', 'Terms of the contract.docx')).getByRole('button').count()).toBe(1);
    await page.close();
  });

  test('without the right there is neither a place to drop nor a button to delete', async ({ expect: within }) => {
    const page = await open('AttachmentManager', { scene: 'read-only' });
    await files(page).waitFor();
    within(await page.locator('input[type=file]').count()).toBe(0);
    within(await page.getByRole('button', { name: t('حذف', 'Delete') }).count()).toBe(0);
    within(await page.getByRole('button', { name: t('تنزيل', 'Download') }).count()).toBe(3);
    await page.close();
  });

  test('a list that cannot be loaded says why and is asked for again', async () => {
    const page = await open('AttachmentManager', { scene: 'error' });
    await page.getByText(t('لا يوجد اتصال بالخادم', 'There is no connection to the server')).waitFor();
    await page.getByRole('button', { name: t('إعادة المحاولة', 'Try again') }).click();
    await page.getByText(t('لا يوجد اتصال بالخادم', 'There is no connection to the server')).waitFor();
    await page.close();
  });
});
