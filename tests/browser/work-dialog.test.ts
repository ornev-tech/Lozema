import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-12: a dialog that people move, resize and fill the screen with. */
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

const WINDOW = { width: 1200, height: 800 };

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const toEnd = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
  const title = t('رد على الطلب 11077', 'Answer to order 11077');
  const dialog = (page: Page) => page.getByRole('dialog', { name: title });
  const handle = (page: Page) => page.getByRole('button', { name: title });
  const corner = (page: Page) => page.getByRole('button', { name: t('حجم النافذة', 'Size of the dialog') });
  const said = (page: Page) => page.locator('.lz-dialog-box > output').textContent();
  const open = async (viewport = WINDOW) => {
    const page = await browser.newPage({ viewport, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/WorkDialog.html#language=${lang}`);
    await page.getByRole('button', { name: t('رد على العميل', 'Answer the customer') }).click();
    await page.locator('dialog textarea:focus').waitFor();
    return page;
  };
  /* From the start edge, which is the right one in Arabic. */
  const box = (page: Page) => dialog(page).evaluate(element => {
    const { left, right, top, bottom, width, height } = element.getBoundingClientRect();
    const room = document.documentElement;
    const [atLeft, atRight] = [left, room.clientWidth - right];
    const isRtl = getComputedStyle(element).direction === 'rtl';
    return { start: Math.round(isRtl ? atRight : atLeft), end: Math.round(isRtl ? atLeft : atRight), top: Math.round(top), below: Math.round(room.clientHeight - bottom), width: Math.round(width), height: Math.round(height) };
  });
  const pull = async (page: Page, from: ReturnType<typeof handle>, x: number, y: number) => {
    const at = (await from.boundingBox())!;
    const [startX, startY] = [at.x + at.width / 2, at.y + at.height / 2];
    await page.mouse.move(startX, startY);
    await page.mouse.down();
    /* Up to the edge of the window and not past it: out there Playwright's Firefox tells the page another place. */
    const { width, height } = page.viewportSize()!;
    const [endX, endY] = [Math.min(Math.max(startX + x, 1), width - 2), Math.min(Math.max(startY + y, 1), height - 2)];
    await page.mouse.move((startX + endX) / 2, (startY + endY) / 2);
    await page.mouse.move(endX, endY);
  };

  test('the arrow keys on the title move it the way they point, and the new place is read out', async ({ expect: within }) => {
    const page = await open();
    const before = await box(page);
    await handle(page).focus();
    await page.keyboard.press(toEnd);
    await page.keyboard.press('ArrowUp');
    const after = await box(page);
    within(after).toEqual({ ...before, start: before.start + 16, end: before.end - 16, top: before.top - 16, below: before.below + 16 });
    within(await said(page)).toBe(t(`${after.start} من اليمين، ${after.top} من الأعلى`, `${after.start} from the left, ${after.top} from the top`));
    await page.keyboard.press(`Shift+${toEnd}`);
    within((await box(page)).start).toBe(before.start + 80);
    await page.keyboard.press('Home');
    within(await box(page)).toEqual(before);
    await page.close();
  });

  test('a field for long text has its rows from the start', async ({ expect: within }) => {
    const page = await open();
    within(await page.locator('dialog textarea').evaluate(area => area.clientHeight / Number.parseFloat(getComputedStyle(area).lineHeight))).toBeGreaterThan(5);
    await page.close();
  });

  test('it is pulled by its title and never leaves the window', async ({ expect: within }) => {
    const page = await open();
    const before = await box(page);
    await pull(page, handle(page), 60, 40);
    await page.mouse.up();
    const after = await box(page);
    within([after.start - before.start, after.top - before.top, after.width]).toEqual([lang === 'ar' ? -60 : 60, 40, before.width]);
    await pull(page, handle(page), 1500, 1500);
    await page.mouse.up();
    within(await box(page)).toMatchObject(lang === 'ar' ? { start: 0, below: 0 } : { end: 0, below: 0 });
    await pull(page, handle(page), -1500, -1500);
    await page.mouse.up();
    within(await box(page)).toMatchObject(lang === 'ar' ? { end: 0, top: 0 } : { start: 0, top: 0 });
    await page.close();
  });

  test('Escape takes a pull back and leaves the dialog open', async ({ expect: within }) => {
    const page = await open();
    const before = await box(page);
    await pull(page, handle(page), 90, 50);
    within(await box(page)).not.toEqual(before);
    await page.keyboard.press('Escape');
    await page.mouse.up();
    within(await box(page)).toEqual(before);
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    await page.close();
  });

  test('the corner at the end changes the size, by hand and by key, within its limits', async ({ expect: within }) => {
    const page = await open();
    const before = await box(page);
    const outward = lang === 'ar' ? -1 : 1;
    await pull(page, corner(page), 80 * outward, 60);
    await page.mouse.up();
    const after = await box(page);
    within(after).toMatchObject({ start: before.start, top: before.top, width: before.width + 80, height: before.height + 60 });
    await page.keyboard.press(toEnd);
    await page.keyboard.press('ArrowDown');
    const next = await box(page);
    within([next.width, next.height]).toEqual([after.width + 16, after.height + 16]);
    within(await said(page)).toBe(t(`العرض ${next.width}، الارتفاع ${next.height}`, `Width ${next.width}, height ${next.height}`));
    await pull(page, corner(page), -1000 * outward, -700);
    await page.mouse.up();
    within(await box(page)).toMatchObject({ start: before.start, top: before.top, width: 360, height: 200 });
    /* The buttons stay in sight at the smallest size. */
    within(await page.getByRole('button', { name: t('إرسال', 'Send') }).evaluate(button => button.getBoundingClientRect().bottom <= button.closest('dialog')!.getBoundingClientRect().bottom)).toBe(true);
    await page.close();
  });

  test('a smaller window pushes it in, and a larger one gives its place back', async ({ expect: within }) => {
    const page = await open();
    await pull(page, handle(page), 1500, 1500);
    await page.mouse.up();
    const before = await box(page);
    await page.setViewportSize({ width: 800, height: 300 });
    const small = await box(page);
    within(Math.min(small.start, small.end, small.top, small.below)).toBeGreaterThanOrEqual(0);
    within(await handle(page).isVisible()).toBe(true);
    await page.setViewportSize(WINDOW);
    within(await box(page)).toEqual(before);
    await page.close();
  });

  test('the whole screen and back keep the text, the focus and the place', async ({ expect: within }) => {
    const page = await open();
    await page.keyboard.type('Office 14');
    await handle(page).focus();
    await page.keyboard.press('ArrowUp');
    const before = await box(page);
    await page.getByRole('button', { name: t('ملء الشاشة', 'Full screen'), exact: true }).click();
    const back = page.getByRole('button', { name: t('الحجم السابق', 'Previous size'), exact: true });
    await back.and(page.locator(':focus')).waitFor();
    within(await box(page)).toEqual({ start: 0, end: 0, top: 0, below: 0, ...WINDOW });
    within([await corner(page).count(), await handle(page).count(), await page.locator('dialog textarea').inputValue()]).toEqual([0, 0, 'Office 14']);
    await back.click();
    within([await box(page), await page.locator('dialog textarea').inputValue()]).toEqual([before, 'Office 14']);
    await handle(page).dblclick();
    await back.waitFor();
    await page.close();
  });

  test('every way of closing asks about what is not saved', async ({ expect: within }) => {
    const page = await open();
    await page.keyboard.type('Office 14');
    const question = page.getByRole('alertdialog');
    for (const leave of [
      () => page.keyboard.press('Escape'),
      () => dialog(page).getByRole('button', { name: t('إغلاق', 'Close'), exact: true }).click(),
      () => dialog(page).getByRole('button', { name: t('إلغاء', 'Cancel'), exact: true }).click(),
    ]) {
      await leave();
      await question.waitFor();
      await page.keyboard.press('Escape');
      await question.waitFor({ state: 'detached' });
    }
    within(await page.locator('dialog textarea').inputValue()).toBe('Office 14');
    await page.close();
  });

  test('a phone shows an ordinary dialog on its whole screen', async ({ expect: within }) => {
    const page = await open({ width: 390, height: 800 });
    within(await box(page)).toEqual({ start: 0, end: 0, top: 0, below: 0, width: 390, height: 800 });
    within([await corner(page).count(), await handle(page).count(), await page.getByRole('button', { name: t('ملء الشاشة', 'Full screen') }).count()]).toEqual([0, 0, 0]);
    within(await page.getByRole('heading', { name: title }).isVisible()).toBe(true);
    await page.close();
  });
});
