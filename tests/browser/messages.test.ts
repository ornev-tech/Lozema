import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-09: all messages of a page in one place. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async ({ scene = '', width = 1100 } = {}) => {
    const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/MessageCenter.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-messages-button').waitFor();
    return page;
  };
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const panel = (page: Page) => page.getByRole('dialog', { name: t('رسائل الصفحة', 'Messages of this page') });
  const start = t('خطآن واثنتان أخريان', '2 errors and 2 more');
  const name = t('اكتب اسم المنتج.', 'Enter the name of the product.');
  const below = t('السعر أقل من التكلفة.', 'The price is below the cost.');
  const focused = (page: Page, id: string) => page.locator(`#${id}:focus`).waitFor();

  test('the button names the number and the worst kind, and the worst stand first', async ({ expect: within }) => {
    const page = await open();
    /* Nothing is read out for what stood there from the start. */
    within(await page.locator('.lz-messages-button ~ output').textContent()).toBe('');
    await button(page, start).click();
    within(await panel(page).getByRole('listitem').evaluateAll(all => all.map(one => one.className.replace('lz-message lz-message-', '')))).toEqual(['danger', 'danger', 'warning', 'info']);
    /* Each says its kind in words. */
    within(await panel(page).getByRole('listitem').nth(2).locator('.lz-sr').textContent()).toContain(t('تحذير', 'Warning'));
    await page.keyboard.press('Escape');
    await panel(page).waitFor({ state: 'detached' });
    await page.locator('.lz-messages-button:focus').waitFor();
    await page.close();
  });

  test('a filter by kind, and none for one kind', async ({ expect: within }) => {
    const page = await open();
    await button(page, start).click();
    await panel(page).getByRole('radio', { name: t('تحذيرات', 'Warnings') }).press('Space');
    await panel(page).getByRole('listitem').nth(1).waitFor({ state: 'detached' });
    within(await panel(page).getByRole('listitem').textContent()).toContain(below);
    await page.close();
    const few = await open({ scene: 'errors' });
    /* The page of the library opens the list in this state. */
    await panel(few).waitFor();
    await button(few, t('خطآن', '2 errors')).waitFor();
    within(await panel(few).getByRole('listitem').count()).toBe(2);
    within(await panel(few).getByRole('radio').count()).toBe(0);
    await few.close();
  });

  test('a message leads to its field in a closed tab, and leaves when the field is right', async ({ expect: within }) => {
    const page = await open();
    await button(page, start).focus();
    await page.keyboard.press('Enter');
    await panel(page).getByRole('link', { name: below }).press('Enter');
    await focused(page, 'product-price');
    within(await page.getByRole('tab', { selected: true }).textContent()).toContain(t('الأسعار', 'Prices'));
    within(await panel(page).count()).toBe(0);
    /* The same words stand at the field. */
    within(await page.locator('.lz-field-warning').textContent()).toContain(below);
    await page.locator('#product-price').fill('55');
    await page.keyboard.press('Tab');
    const next = t('خطآن وواحدة أخرى', '2 errors and 1 more');
    await button(page, next).waitFor();
    await page.locator('output', { hasText: next }).waitFor({ state: 'attached' });
    await button(page, next).click();
    await panel(page).getByRole('link', { name }).click();
    await focused(page, 'product-name');
    await page.keyboard.type('x');
    await button(page, t('خطأ واحد وواحدة أخرى', '1 error and 1 more')).waitFor();
    await page.close();
  });

  test('a message of the server leads to its record, opens its details and can be removed', async ({ expect: within }) => {
    const page = await open();
    await button(page, start).click();
    const other = panel(page).getByRole('listitem').filter({ hasText: t('بالباركود نفسه', 'the same barcode') });
    within(await other.getByRole('link').getAttribute('href')).toBe('#product-7');
    await other.locator('summary').press('Enter');
    await other.getByText(t('ادمج المنتجين', 'join the two')).waitFor();
    /* A message with a field has no way out but the field. */
    within(await panel(page).getByRole('button', { name: t('إزالة الرسالة', 'Remove the message') }).count()).toBe(2);
    await other.getByRole('button').press('Enter');
    await other.waitFor({ state: 'detached' });
    await panel(page).getByRole('button', { name: t('إزالة الرسالة: تُحدَّث', 'Remove the message: The prices') }).and(page.locator(':focus')).press('Enter');
    /* None is left that can be removed, so the list has the focus and the panel stays open. */
    await page.locator('.lz-messages:focus').waitFor();
    await page.close();
  });

  test('after the last message the button leaves only when nobody uses it', async ({ expect: within }) => {
    const page = await open({ scene: 'good' });
    await button(page, t('معلومة واحدة وواحدة أخرى', '1 note and 1 more')).waitFor();
    await panel(page).waitFor();
    const remove = panel(page).getByRole('button', { name: t('إزالة الرسالة', 'Remove the message') });
    await remove.first().press('Enter');
    await remove.and(page.locator(':focus')).press('Enter');
    await panel(page).getByText(t('لا رسائل', 'No messages')).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.lz-messages-button:focus').waitFor();
    /* The page has no other control, and Firefox then keeps the focus with Tab. So it leaves by a press beside the button. */
    await page.mouse.click(5, page.viewportSize()!.height - 5);
    await page.locator('.lz-messages-button').waitFor({ state: 'detached' });
    within(await page.locator('output', { hasText: t('لا رسائل', 'No messages') }).count()).toBe(1);
    await page.close();
  });

  test('inside a dialog, with what the form and the server said kept apart', async ({ expect: within }) => {
    const page = await open({ scene: 'dialog' });
    await button(page, t('تحذير واحد', '1 warning')).waitFor();
    await panel(page).waitFor();
    await page.keyboard.press('Escape');
    await panel(page).waitFor({ state: 'detached' });
    /* Escape closed only the list. */
    const dialog = page.getByRole('dialog', { name: t('مخزن جديد', 'New warehouse') });
    await dialog.getByRole('textbox').fill('');
    await button(page, t('حفظ', 'Save')).click();
    await button(page, t('خطأ واحد وواحدة أخرى', '1 error and 1 more')).click();
    await panel(page).getByRole('link', { name: t('اكتب الكود.', 'Enter the code.') }).click();
    await focused(page, 'warehouse-code');
    await page.keyboard.type('B');
    await button(page, t('حفظ', 'Save')).click();
    await button(page, t('تحذير واحد', '1 warning')).waitFor();
    within(await dialog.locator('.lz-field-error').count()).toBe(0);
    await page.close();
  });

  test('it fits a small phone', async ({ expect: within }) => {
    const page = await open({ width: 320 });
    await button(page, start).click();
    within(await panel(page).evaluate(box => {
      const { left, right } = box.getBoundingClientRect();
      return left >= 0 && right <= innerWidth && box.scrollWidth <= box.clientWidth && document.documentElement.scrollWidth <= innerWidth;
    })).toBe(true);
    await page.close();
  });
});
