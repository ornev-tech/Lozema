import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-26: folders and files, used as a person uses them. The server side has its own tests in C#. */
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
  const open = async ({ scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/FileManager.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-fm-name').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const names = (page: Page) => page.locator('.lz-fm-name').allInnerTexts();
  const entry = (page: Page, name: string) => page.locator('[data-entry]').filter({ hasText: name });
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const menu = async (page: Page, name: string, item: string) => {
    await button(page, t(`إجراءات ${name}`, `Actions for ${name}`)).click();
    await page.getByRole('menuitem', { name: item, exact: true }).click();
  };
  const contracts = t('العقود', 'Contracts');
  const photos = t('صور المنتجات', 'Product photos');
  const archive = t('أرشيف 2025', 'Archive 2025');
  const notes = t('ملاحظات الاجتماع.txt', 'Meeting notes.txt');
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

  test('folders open and lead back with the keyboard, and the focus stays with the reader', async ({ expect: within }) => {
    const page = await open();
    await button(page, t(`فتح ${contracts}`, `Open ${contracts}`)).focus();
    await page.keyboard.press('Enter');
    await entry(page, archive).waitFor();
    await within.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe(archive);
    within(await page.locator('.lz-fm-path [aria-current]').innerText()).toBe(contracts);
    await page.locator('.lz-fm-path').getByRole('button').first().focus();
    await page.keyboard.press('Enter');
    await entry(page, notes).waitFor();
    /* Back up, the reader stands on the folder they came from. */
    await within.poll(() => page.evaluate(() => document.activeElement?.textContent)).toBe(contracts);
    await page.close();
  });

  test('folders stay first in every order, and the search finds without marks', async ({ expect: within }) => {
    const page = await open();
    const size = page.getByRole('columnheader', { name: t('الحجم', 'Size') });
    await size.getByRole('button').click();
    within(await size.getAttribute('aria-sort')).toBe('ascending');
    within((await names(page)).slice(0, 3)).toEqual(within.arrayContaining([contracts, photos, notes]));
    within((await names(page)).at(-1)).toBe('office.png');
    await size.getByRole('button').click();
    within((await names(page)).slice(2, 3)).toEqual(['office.png']);
    await page.getByRole('searchbox').fill(t('اسعار', 'price'));
    await within.poll(() => names(page)).toEqual([t('قائمة الأسعار.xlsx', 'Price list.xlsx')]);
    await page.getByRole('searchbox').fill('zzz');
    await page.getByRole('heading', { name: t('لا نتائج', 'No results') }).waitFor();
    await page.close();
  });

  test('a folder is made and renamed, and a name that is taken is told at the field', async ({ expect: within }) => {
    const page = await open();
    await button(page, t('مجلد جديد', 'New folder')).click();
    const dialog = page.getByRole('dialog');
    await dialog.getByRole('textbox').fill(contracts);
    await dialog.getByRole('button', { name: t('إنشاء', 'Create'), exact: true }).click();
    await dialog.getByText(t('يوجد هنا عنصر بهذا الاسم', 'There is something with this name here already')).waitFor();
    await dialog.getByRole('textbox').fill('2027');
    await page.keyboard.press('Enter');
    await entry(page, '2027').waitFor();
    within(await dialog.count()).toBe(0);
    await menu(page, '2027', t('إعادة تسمية', 'Rename'));
    within(await dialog.getByRole('textbox').inputValue()).toBe('2027');
    await dialog.getByRole('textbox').fill('2028');
    await page.keyboard.press('Enter');
    await entry(page, '2028').waitFor();
    await page.close();
  });

  test('chosen files move through the list of folders and are deleted after a question', async ({ expect: within }) => {
    const page = await open();
    await page.getByRole('checkbox', { name: t(`اختيار ${notes}`, `Select ${notes}`) }).check();
    await page.getByRole('checkbox', { name: t('اختيار office.png', 'Select office.png') }).check();
    await page.locator('.lz-fm-picked').getByRole('button', { name: t('نقل', 'Move'), exact: true }).click();
    const dialog = page.getByRole('dialog');
    const here = dialog.getByRole('button', { name: t('نقل إلى هنا', 'Move here') });
    /* They are here already. */
    within(await here.isDisabled()).toBe(true);
    await dialog.getByRole('button', { name: photos }).click();
    await here.click();
    await entry(page, 'office.png').waitFor({ state: 'detached' });
    await button(page, t(`فتح ${photos}`, `Open ${photos}`)).click();
    await entry(page, 'chair-front.png').waitFor();
    within((await names(page)).toSorted()).toEqual(['chair-front.png', 'office.png', notes].toSorted());
    await menu(page, 'office.png', t('حذف', 'Delete'));
    await page.getByRole('alertdialog').or(page.getByRole('dialog')).getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    await entry(page, 'office.png').waitFor({ state: 'detached' });
    await page.close();
  });

  test('a file is pulled into a folder with the mouse, and Escape leaves it', async ({ expect: within }) => {
    const page = await open();
    const from = (await entry(page, 'office.png').locator('.lz-fm-mark').boundingBox())!;
    const to = (await entry(page, contracts).locator('.lz-fm-entry').boundingBox())!;
    const pull = async () => {
      await page.mouse.move(from.x + 10, from.y + 10);
      await page.mouse.down();
      await page.mouse.move(from.x + 30, from.y - 20, { steps: 4 });
      await page.mouse.move(to.x + 60, to.y + 10, { steps: 6 });
      await page.locator('.lz-fm-target').waitFor();
    };
    await pull();
    await page.keyboard.press('Escape');
    await page.locator('.lz-fm-ghost').waitFor({ state: 'detached' });
    await page.mouse.up();
    within(await names(page)).toContain('office.png');
    await pull();
    await page.mouse.up();
    await entry(page, 'office.png').waitFor({ state: 'detached' });
    await button(page, t(`فتح ${contracts}`, `Open ${contracts}`)).click();
    await entry(page, 'office.png').waitFor();
    await page.close();
  });

  test('files are sent to the folder that was open, and refused with a reason', async ({ expect: within }) => {
    const page = await open();
    await button(page, t(`فتح ${contracts}`, `Open ${contracts}`)).click();
    await entry(page, archive).waitFor();
    await page.locator('input[type=file]').setInputFiles([{ name: 'desk.png', mimeType: 'image/png', buffer: png }, { name: 'run.exe', mimeType: 'application/octet-stream', buffer: png }, { name: 'none.txt', mimeType: 'text/plain', buffer: Buffer.alloc(0) }]);
    const uploads = page.getByRole('list', { name: t('ملفات في الطريق', 'Files on their way') });
    await uploads.getByText(t('هذا النوع من الملفات غير مسموح', 'This type of file is not allowed')).waitFor();
    await uploads.getByText(t('الملف فارغ', 'The file is empty')).waitFor();
    /* Somebody who goes on meanwhile does not take the file along. */
    await page.locator('.lz-fm-path').getByRole('button').first().click();
    await entry(page, notes).waitFor();
    await within.poll(() => uploads.getByText('desk.png').count()).toBe(0);
    within(await names(page)).not.toContain('desk.png');
    await button(page, t(`فتح ${contracts}`, `Open ${contracts}`)).click();
    await entry(page, 'desk.png').waitFor();
    await page.close();
  });

  test('files are dropped, as cards too, and what is not allowed is not offered', async ({ expect: within }) => {
    const page = await open();
    await page.getByRole('radio', { name: t('بطاقات', 'Cards') }).check({ force: true });
    await page.locator('.lz-fm-cards').waitFor();
    const data = await page.evaluateHandle(() => {
      const transfer = new DataTransfer();
      transfer.items.add(new File(['x'], 'dropped.png', { type: 'image/png' }));
      return transfer;
    });
    await page.dispatchEvent('.lz-fm-area', 'dragover', { dataTransfer: data });
    await page.locator('.lz-fm-drop').waitFor();
    await page.dispatchEvent('.lz-fm-area', 'drop', { dataTransfer: data });
    await entry(page, 'dropped.png').waitFor();
    const terms = t('شروط التوريد.pdf', 'Terms of supply.pdf');
    await button(page, t(`إجراءات ${terms}`, `Actions for ${terms}`)).click();
    within((await page.getByRole('menuitem').allInnerTexts()).map(one => one.trim())).toEqual([t('فتح', 'Open'), t('تنزيل', 'Download')]);
    await page.close();
  });

  test('a file is saved under its name', async ({ expect: within }) => {
    const page = await open();
    const [saved] = await Promise.all([page.waitForEvent('download'), button(page, t(`تنزيل ${notes}`, `Download ${notes}`)).click()]);
    /* WebKit names it with a line instead of a space when a program takes the download. */
    within(saved.suggestedFilename()).toBe(engine === 'webkit' ? notes.replaceAll(' ', '_') : notes);
    await page.close();
  });

  test('a refusal of the server names what stayed', async ({ expect: within }) => {
    const page = await open({ scene: 'denied' });
    await page.locator('.lz-fm .lz-callout-danger').getByText(t('ليس لديك صلاحية لهذا الإجراء', 'You may not do this')).waitFor();
    within(await page.locator('.lz-fm-picked output').innerText()).toMatch(/1|١/u);
    await page.close();
  });

  test('a phone has no page that moves sideways', async ({ expect: within }) => {
    const page = await open({ viewport: { width: 360, height: 800 } });
    within(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.close();
  });
});
