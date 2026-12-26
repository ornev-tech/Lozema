import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.4, second part: tree, comments, hover card, images and the end of the session. */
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
  ar: { furniture: 'أثاث', chairs: 'كراسي', lamps: 'إضاءة', deskLamps: 'مصابيح مكتب', archive: 'أرشيف', failed: /تعذّر التحميل/, write: 'اكتب تعليقًا', add: 'إضافة', replyMona: 'رد على Mona Ali', writeReply: 'اكتب ردًا على Mona Ali', reply: 'رد', editOwn: 'تعديل تعليقك', save: 'حفظ', cancel: 'إلغاء', markup: 'نعم، <b>اليوم</b>.', people: 'الأشخاص', notSent: /لم يُحفظ/, images: 'عرض الصور', first: 'صورة 1 من 3', second: 'صورة 2 من 3', nextImage: 'الصورة التالية', larger: 'تكبير', download: 'تنزيل', broken: 'تعذّر عرض الصورة', soon: 'ستنتهي جلستك قريبًا', two: 'دقيقتين', stay: 'البقاء مسجّلًا', noStay: 'تعذّر تمديد الجلسة. حاول مرة أخرى.', over: 'انتهت جلستك', signIn: 'تسجيل الدخول', into: 'ArrowLeft', out: 'ArrowRight' },
  en: { furniture: 'Furniture', chairs: 'Chairs', lamps: 'Lamps', deskLamps: 'Desk lamps', archive: 'Archive', failed: /could not be loaded/, write: 'Write a comment', add: 'Add', replyMona: 'Reply to Mona Ali', writeReply: 'Write a reply to Mona Ali', reply: 'Reply', editOwn: 'Edit your comment', save: 'Save', cancel: 'Cancel', markup: 'Yes, <b>today</b>.', people: 'People', notSent: /was not saved/, images: 'Show the images', first: 'Image 1 of 3', second: 'Image 2 of 3', nextImage: 'Next image', larger: 'Zoom in', download: 'Download', broken: 'The image cannot be shown', soon: 'Your session ends soon', two: '2 minutes', stay: 'Stay signed in', noStay: 'The session could not be kept. Try again.', over: 'Your session has ended', signIn: 'Sign in', into: 'ArrowRight', out: 'ArrowLeft' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'advanced-records', options = {}) => openExample(browser, server, name, lang, { viewport: { width: 1200, height: 900 }, ...options });
  const row = (page: Page, id: string) => page.locator(`[role="treeitem"][data-id="${id}"]`);
  const hasFocus = (page: Page, id: string) => page.waitForFunction(wanted => (document.activeElement as HTMLElement).dataset['id'] === wanted, id);

  test('the tree opens at the chosen item and follows the arrow keys', async () => {
    const page = await open();
    expect(await row(page, 'office').getAttribute('aria-selected')).toBe('true');
    expect(await row(page, 'office').getAttribute('aria-level')).toBe('3');
    expect(await page.locator('[role="treeitem"][tabindex="0"]').count()).toBe(1);
    await row(page, 'office').focus();
    await page.keyboard.press(w.out);
    await hasFocus(page, 'chairs');
    await page.keyboard.press(w.out);
    expect(await row(page, 'chairs').getAttribute('aria-expanded')).toBe('false');
    expect(await row(page, 'office').count()).toBe(0);
    await page.keyboard.press(w.into);
    await page.keyboard.press(w.into);
    await hasFocus(page, 'office');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect(await page.locator('[data-chosen]').getAttribute('data-chosen')).toBe('red');
    await page.keyboard.press('End');
    await hasFocus(page, 'archive');
    await page.keyboard.press('h');
    await hasFocus(page, 'red');
    await page.close();
  });

  test('a branch is loaded when it is opened, and can be tried again', async () => {
    const page = await open();
    await row(page, 'lamps').focus();
    await page.keyboard.press(w.into);
    await page.getByRole('treeitem', { name: w.deskLamps }).waitFor();
    await row(page, 'archive').locator('.lz-node-turn').click();
    await row(page, 'archive').getByText(w.failed).click();
    /* There is nothing in it, so it cannot be opened any more. */
    await page.waitForFunction(() => !document.querySelector('[data-id="archive"]')!.hasAttribute('aria-expanded'));
    expect(await row(page, 'archive').getByText(w.failed).count()).toBe(0);
    await page.close();
  });

  test('a comment names a person from the list, and is sent with their id', async () => {
    const page = await open();
    const field = page.getByRole('textbox', { name: w.write, exact: true });
    await field.click();
    await page.keyboard.type('Hi @mon');
    const names = page.getByRole('listbox', { name: w.people });
    expect(await names.getByRole('option').count()).toBe(2);
    await names.getByRole('option', { name: 'Mona Ali' }).waitFor();
    const picked = await names.getByRole('option').evaluateAll(all => all.findIndex(one => one.textContent!.includes('Mona Ali')));
    if (picked) await page.keyboard.press('ArrowDown');
    expect(await field.getAttribute('aria-activedescendant')).toBe(await names.getByRole('option', { name: 'Mona Ali' }).getAttribute('id'));
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.querySelector('textarea')!.value === 'Hi @Mona Ali ');
    await page.keyboard.type('ok');
    await page.keyboard.press('Control+Enter');
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-sent]')!.dataset['sent'] === '- mona');
    expect(await field.inputValue()).toBe('');
    expect(await page.locator('.lz-comment-name', { hasText: '@Mona Ali' }).count()).toBe(1);
    await page.close();
  });

  test('what could not be saved stays in the field', async () => {
    const page = await open();
    const field = page.getByRole('textbox', { name: w.write, exact: true });
    await field.fill('offline');
    await page.getByRole('button', { name: w.add, exact: true }).click();
    await page.getByText(w.notSent).waitFor();
    expect(await field.inputValue()).toBe('offline');
    await page.close();
  });

  test('answers and changes open in place and give the focus back', async () => {
    const page = await open();
    /* Markup in a comment is text. */
    expect(await page.getByText(w.markup).count()).toBe(1);
    const answer = page.getByRole('button', { name: w.replyMona });
    await answer.click();
    const field = page.getByRole('textbox', { name: w.writeReply });
    expect(await field.evaluate(element => element === document.activeElement)).toBe(true);
    await page.keyboard.press('Escape');
    expect(await answer.evaluate(element => element === document.activeElement)).toBe(true);
    await answer.click();
    await field.fill('fine');
    await page.getByRole('button', { name: w.reply, exact: true }).last().click();
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-sent]')!.dataset['sent'] === '1 ');
    expect(await page.getByRole('button', { name: w.editOwn }).count()).toBe(2);
    await page.getByRole('button', { name: w.editOwn }).first().click();
    await page.getByRole('textbox', { name: w.editOwn }).fill('changed');
    await page.getByRole('button', { name: w.save }).click();
    await page.locator('.lz-comment-text', { hasText: 'changed' }).waitFor();
    await page.close();
  });

  test('the card shows for the pointer and the keyboard, and is loaded once', async () => {
    const page = await open();
    const link = page.getByRole('link', { name: 'Mona Ali' });
    const card = page.getByRole('tooltip');
    await link.hover();
    await card.getByText('12').waitFor();
    expect(await link.getAttribute('aria-describedby')).toBe(await card.getAttribute('id'));
    /* The pointer may go over to the card. */
    await card.hover();
    await page.waitForTimeout(300);
    expect(await card.count()).toBe(1);
    await page.keyboard.press('Escape');
    await card.waitFor({ state: 'detached' });
    await page.mouse.move(0, 0);
    await page.getByRole('button', { name: w.images }).focus();
    await page.keyboard.press('Shift+Tab');
    await card.waitFor();
    expect(await card.locator('dd').allInnerTexts()).toEqual(['12', '1']);
    await page.close();
  });

  test('images go forward with the arrow toward the end of a line, and move when they are larger', async () => {
    const page = await open('viewer-open');
    const place = page.getByRole('region', { name: w.first });
    expect(await place.evaluate(element => element === document.activeElement)).toBe(true);
    await page.getByRole('button', { name: w.larger }).click();
    const size = await place.evaluate(element => [element.scrollWidth, element.clientWidth]);
    expect(size[0]).toBeGreaterThan(size[1]!);
    await place.focus();
    await page.keyboard.press(w.into);
    expect(await place.count()).toBe(1);
    await page.keyboard.press('-');
    await page.keyboard.press(w.into);
    await page.getByRole('region', { name: w.second }).waitFor();
    expect(await page.getByRole('link', { name: w.download }).getAttribute('href')).toBe('#original');
    await page.getByRole('button', { name: w.nextImage }).click();
    await page.getByRole('heading', { name: w.broken }).waitFor();
    expect(await page.getByRole('button', { name: w.nextImage }).getAttribute('aria-disabled')).toBe('true');
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.close();
  });

  test('the end of the session is announced in time, and it can be kept', async () => {
    const page = await open('session-soon');
    expect(await page.getByRole('dialog').count()).toBe(0);
    /* Three minutes are left. The clock of the page is moved on by one. */
    await page.clock.install();
    await page.reload();
    await page.clock.fastForward(65_000);
    const notice = page.getByRole('dialog', { name: w.soon });
    await notice.getByText(w.two).waitFor();
    await notice.getByRole('button', { name: w.stay }).click();
    await notice.getByText(w.noStay).waitFor();
    await notice.getByRole('button', { name: w.stay }).click();
    await notice.waitFor({ state: 'detached' });
    await page.close();
  });

  test('after the end the page stays, and signing in opens beside it', async () => {
    const page = await open('session-over');
    const link = page.getByRole('dialog', { name: w.over }).getByRole('link', { name: w.signIn });
    expect([await link.getAttribute('target'), await link.getAttribute('href')]).toEqual(['_blank', '#sign-in']);
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.close();
  });
});
