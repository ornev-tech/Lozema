import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { checkAccess } from '../lib/stage';

/* DS-29: what components could not do until the second part of the design system. Each is used here as a person would. */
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

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async (name: string, scene: string, width = 1000) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}&scene=${scene}`);
    await page.locator('[data-stage] > *').first().waitFor();
    return page;
  };

  test('an icon at the end stands on the side where reading goes on, and points there', async ({ expect }) => {
    const page = await open('Button', 'icon-end');
    const [icon, middle, transform] = await page.locator('.lz-btn > .lz-icon').evaluate(e => {
      const [own, button] = [e.getBoundingClientRect(), e.parentElement!.getBoundingClientRect()];
      return [own.x + own.width / 2, button.x + button.width / 2, getComputedStyle(e).transform] as const;
    });
    expect(icon < middle).toBe(lang === 'ar');
    expect(transform.startsWith('matrix(-1')).toBe(lang === 'ar');
    await page.close();
  });

  test('a combobox with free text keeps what is typed, suggests, and Enter does not choose by itself', async ({ expect }) => {
    const page = await open('Combobox', 'free');
    const field = page.getByRole('combobox');
    const other = t('هدية مكررة', 'A present given twice');
    await field.fill(other);
    /* Nothing is found, and that is no mistake here: there is no list and no complaint. */
    await expect.poll(() => page.locator('.lz-pop').count()).toBe(0);
    await field.press('Tab');
    expect(await field.inputValue()).toBe(other);
    await field.fill(t('مقاس', 'size'));
    await page.getByRole('option').first().waitFor();
    expect(await field.getAttribute('aria-activedescendant')).toBeNull();
    await field.press('Enter');
    expect(await field.inputValue()).toBe(t('مقاس', 'size'));
    await field.fill(t('مقاس غ', 'wrong'));
    await page.getByRole('option').first().waitFor();
    await field.press('ArrowDown');
    await field.press('Enter');
    expect(await field.inputValue()).toBe(t('مقاس غير مناسب', 'Wrong size'));
    await page.getByRole('button', { name: t('مسح', 'Clear') }).click();
    expect(await field.inputValue()).toBe('');
    await page.close();
  });

  test('one line chooses everything that was found, takes it back, and is never the first match of a search', async ({ expect }) => {
    const page = await open('MultiSelect', 'all');
    const field = page.getByRole('combobox');
    const all = page.getByRole('option', { name: t('تحديد الكل', 'Select all') });
    if (!(await all.isVisible())) await field.click();
    const chosen = () => page.locator('[role=option][aria-selected=true]').count();
    await all.click();
    expect(await chosen()).toBe(6);
    await all.click();
    expect(await chosen()).toBe(0);
    /* Enter after a search takes the item, not the line above it. */
    await field.fill(t('ك', 'c'));
    await expect.poll(() => field.getAttribute('aria-activedescendant')).toMatch(/-1$/);
    await field.press('Enter');
    expect(await page.locator('.lz-tag').count()).toBe(1);
    await page.close();
  });

  test('the numbers of the weeks follow ISO 8601 over the end of a year', async ({ expect }) => {
    const page = await open('Calendar', 'weeks');
    const weeks = () => page.locator('tbody .lz-cal-week').allTextContents();
    expect(await weeks()).toEqual(['49', '50', '51', '52', '53']);
    expect(await page.locator('tbody th').first().getAttribute('abbr')).toBe(t('أسبوع 49', 'Week 49'));
    await page.getByRole('button', { name: t('الشهر التالي', 'Next month') }).click();
    /* 1 January 2027 is a Friday, so its week is still the last one of 2026. */
    expect(await weeks()).toEqual(['53', '1', '2', '3', '4']);
    await page.close();
  });

  test('a date that is not required is emptied with one press, and the focus stays in the field', async ({ expect }) => {
    const page = await open('DatePicker', 'clearable');
    const [field, clear] = [page.getByRole('textbox'), page.getByRole('button', { name: t('مسح', 'Clear') })];
    await clear.click();
    expect(await field.inputValue()).toBe('');
    expect(await field.evaluate(e => e === document.activeElement)).toBe(true);
    expect(await clear.count()).toBe(0);
    /* Escape gives the focus back to the button of the calendar, not to the one that empties. */
    await field.fill('22/12/2026');
    await page.getByRole('button', { name: t('فتح التقويم', 'Open the calendar') }).click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup'))).toBe('dialog');
    await page.close();
  });

  test('two months stand beside each other, the keys pass from one to the other, and a phone shows one', async ({ expect }) => {
    const page = await open('DateRangePicker', 'two-months');
    const dialog = page.getByRole('dialog');
    await dialog.waitFor();
    const titles = () => dialog.locator('.lz-cal-head strong').allTextContents();
    const before = await titles();
    expect(before).toHaveLength(2);
    const [first, second] = await dialog.getByRole('grid').evaluateAll(all => all.map(e => e.getBoundingClientRect().x));
    expect(first! < second!).toBe(lang === 'en');
    /* One stop for the keyboard in both months together. */
    expect(await dialog.locator('.lz-day[tabindex="0"]').count()).toBe(1);
    await page.keyboard.press('PageDown');
    expect(await dialog.getByRole('grid').nth(1).evaluate(e => e.contains(document.activeElement))).toBe(true);
    expect(await titles()).toEqual(before);
    await page.keyboard.press('PageDown');
    expect((await titles())[0]).toBe(before[1]);
    /* The arrow turns the page also when the day stands in the second month. */
    await dialog.getByRole('button', { name: t('الشهر السابق', 'Previous month') }).click();
    expect(await titles()).toEqual(before);
    expect(await checkAccess(page, false)).toEqual([]);
    await page.setViewportSize({ width: 390, height: 900 });
    await expect.poll(async () => (await titles()).length).toBe(1);
    await page.close();
  });

  test('steps below each other stand beside the content, and on a phone above it', async ({ expect }) => {
    const page = await open('Wizard', 'vertical');
    const places = () => page.locator('.lz-steps > li').evaluateAll(all => all.map(e => { const { x, y } = e.getBoundingClientRect(); return { x, y }; }));
    const wide = await places();
    expect(new Set(wide.map(one => one.x)).size).toBe(1);
    expect(wide[5]!.y).toBeGreaterThan(wide[0]!.y);
    const [steps, title] = await Promise.all([page.locator('.lz-steps').boundingBox(), page.getByRole('heading', { level: 2 }).boundingBox()]);
    expect(steps!.x > title!.x).toBe(lang === 'ar');
    expect(Math.abs(steps!.y - title!.y)).toBeLessThan(24);
    await page.setViewportSize({ width: 390, height: 900 });
    expect(new Set((await places()).map(one => one.y)).size).toBe(1);
    await page.close();
  });

  test('items of a short list are chosen by box, each named after its item', async ({ expect }) => {
    const page = await open('ItemList', 'choosing');
    const lamp = page.getByRole('checkbox', { name: t('مصباح', 'Lamp') });
    expect(await lamp.isChecked()).toBe(true);
    await lamp.press('Space');
    expect(await lamp.isChecked()).toBe(false);
    await page.getByRole('checkbox', { name: t('خزانة', 'Cabinet') }).check();
    expect(await page.locator('.lz-items input:checked').count()).toBe(1);
    await page.close();
  });

  test('a mark stands where the handle stands, and the handle says its name', async ({ expect }) => {
    const page = await open('Slider', 'marks');
    const slider = page.getByRole('slider');
    expect(await slider.getAttribute('aria-valuetext')).toBe(t('20, المعتاد', '20, Usual'));
    /* The handle is 20 pixels wide, so its middle goes from 10 pixels after the start to 10 before the end. */
    const off = await page.locator('.lz-slider-marks > span').nth(1).evaluate((e, rtl) => {
      const track = e.closest('.lz-slider-track')!.getBoundingClientRect();
      const along = 10 + (track.width - 20) * 0.2;
      return Math.abs(e.getBoundingClientRect().x - (rtl ? track.right - along : track.left + along));
    }, lang === 'ar');
    expect(off).toBeLessThan(1);
    const words = await page.locator('.lz-slider-marks bdi').evaluateAll(all => { const track = all[0]!.closest('.lz-slider-track')!.getBoundingClientRect(); return all.every(e => { const box = e.getBoundingClientRect(); return box.left >= track.left && box.right <= track.right; }); });
    expect(words).toBe(true);
    await slider.press('Home');
    expect(await slider.getAttribute('aria-valuetext')).toBe('0');
    await page.close();
  });

  test('a note on a point is shown with its values, read out and written in the table', async ({ expect }) => {
    for (const part of ['LineChart', 'ColumnChart']) {
      const page = await open(part, 'notes');
      const note = part === 'LineChart' ? t('بدأ عرض نهاية السنة', "The offer of the year's end began") : t('فُتح الفرع الثاني', 'The second branch opened');
      const reading = page.getByRole('slider');
      await reading.focus();
      for (const key of ['Home', 'PageUp', 'End', 'ArrowDown', 'ArrowDown']) if (!(await reading.getAttribute('aria-valuetext'))?.includes(note)) await reading.press(key);
      expect(await reading.getAttribute('aria-valuetext')).toContain(note);
      expect(await page.locator('.lz-chart-tip').textContent()).toContain(note);
      await page.locator('summary').click();
      expect(await page.locator('tbody tr').nth(2).locator('td').last().textContent()).toBe(note);
      await page.close();
    }
  });

  test('a value for later is put where the cursor stands', async ({ expect }) => {
    const page = await open('RichTextEditor', 'placeholders');
    const text = page.getByRole('textbox');
    await text.click();
    await page.keyboard.press('ControlOrMeta+End');
    await page.getByRole('button', { name: t('إدراج قيمة', 'Insert a value') }).click();
    await page.getByRole('menuitem', { name: t('رقم الطلب', 'Number of the order') }).click();
    expect(await text.textContent()).toMatch(/\{\{customer\}\}.*\{\{order\}\}$/);
    await page.close();
  });

  test('a comment is taken back after a question, and its place, author and time stay', async ({ expect }) => {
    const page = await open('CommentThread', 'deleted');
    const comments = page.locator('.lz-comment');
    expect(await comments.first().textContent()).not.toContain(t('رقم خاطئ', 'Wrong number'));
    expect(await comments.first().getByRole('button').count()).toBe(0);
    await page.getByRole('button', { name: t('حذف تعليقك', 'Delete your comment') }).click();
    const question = page.getByRole('alertdialog').or(page.getByRole('dialog'));
    await question.waitFor();
    expect(await comments.nth(1).textContent()).toContain('receipt-1042.pdf');
    await question.getByRole('button', { name: t('حذف', 'Delete'), exact: true }).click();
    await question.waitFor({ state: 'hidden' });
    expect(await comments.count()).toBe(2);
    const left = await comments.nth(1).textContent();
    expect(left).toContain('Sami Omar');
    expect(left).toContain(t('حُذف هذا التعليق', 'This comment was deleted'));
    expect(left).not.toContain('receipt-1042.pdf');
    await page.close();
  });

  test('a file alone can be sent as a comment, and the next comment starts without files', async ({ expect }) => {
    const page = await open('CommentThread', 'deleted');
    const send = page.getByRole('button', { name: t('إضافة', 'Add'), exact: true });
    expect(await send.isDisabled()).toBe(true);
    await page.getByRole('button', { name: t('إرفاق ملفات', 'Attach files') }).click();
    await page.locator('input[type=file]').setInputFiles({ name: 'plan.pdf', mimeType: 'application/pdf', buffer: Buffer.from('plan') });
    await expect.poll(() => send.isDisabled()).toBe(false);
    expect(await checkAccess(page, false)).toEqual([]);
    await send.click();
    await page.getByRole('button', { name: t('إرفاق ملفات', 'Attach files') }).waitFor();
    expect(await page.locator('input[type=file]').count()).toBe(0);
    await page.close();
  });
});
