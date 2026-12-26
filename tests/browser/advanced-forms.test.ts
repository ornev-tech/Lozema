import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.3, the fields. What is stored is the same in both languages, and everything works with the keyboard. */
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
  ar: { country: 'الدولة', phone: 'رقم الهاتف', short: 'رقم الهاتف ناقص.', egypt: 'مصر', id: 'رقم الهوية', unfinished: 'القيمة ناقصة. المطلوب: 10 خانات.', long: 'القيمة أطول من المطلوب', color: 'لون التصنيف', notColor: 'اكتب لونًا', white: 'الكتابة البيضاء أوضح', colors: 'ألوان جاهزة', brown: 'بني', discount: 'نسبة الخصم', from: 'من', to: 'إلى', icon: 'أيقونة التصنيف', findIcon: 'ابحث عن أيقونة', noIcon: 'لا توجد أيقونة', tags: 'وسوم المنتج', twice: 'مضاف من قبل', days: 'أيام العطلة', twoDays: 'يومان', month: 'شهر التقرير', november: 'نوفمبر', previousYear: 'السنة السابقة', name: 'اسم القائمة', failed: 'لم يُحفظ', needed: 'اكتب اسمًا.' },
  en: { country: 'Country', phone: 'Phone number', short: 'The phone number is not complete.', egypt: 'Egypt', id: 'National number', unfinished: 'The value is not complete. Needed: 10 characters.', long: 'The value is longer than needed', color: 'Color of the category', notColor: 'Write a color', white: 'White text is easier', colors: 'Ready colors', brown: 'Brown', discount: 'Discount', from: 'From', to: 'To', icon: 'Icon of the category', findIcon: 'Find an icon', noIcon: 'No icon has this name', tags: 'Tags of the product', twice: 'is there already', days: 'Days off', twoDays: '2 days', month: 'Month of the report', november: 'November', previousYear: 'Previous year', name: 'Name of the list', failed: 'Not saved', needed: 'Write a name.' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'advanced-forms-used', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
  const stored = async (page: Page, key: string) => (JSON.parse((await page.locator('[data-values]').getAttribute('data-values'))!) as Record<string, unknown>)[key];
  const field = (page: Page, name: string) => page.locator('.lz-field').filter({ has: page.locator(`label:text-is("${name}"), legend:text-is("${name}")`) });

  test('a phone number is stored in one form, and its code chooses the country', async () => {
    const page = await open();
    const number = page.getByLabel(w.phone, { exact: true });
    await number.fill('٠١١ ٢٣٤ ٥٦٧٨');
    expect(await stored(page, 'phone')).toBe('+966112345678');
    await number.blur();
    expect(await number.inputValue()).toBe('112345678');
    await page.getByRole('combobox', { name: w.country }).fill(lang === 'ar' ? 'Egypt' : 'مصر');
    await page.keyboard.press('Enter');
    expect(await stored(page, 'phone')).toBe('+20112345678');
    await number.fill('00971 4 123 4567');
    await number.blur();
    expect([await stored(page, 'phone'), await number.inputValue()]).toEqual(['+97141234567', '41234567']);
    await number.fill('12');
    await number.blur();
    await page.getByText(w.short).waitFor();
    expect(await number.getAttribute('aria-invalid')).toBe('true');
    expect(await number.evaluate(element => getComputedStyle(element).direction)).toBe('ltr');
    await page.close();
  });

  test('the signs of a mask appear by themselves, and the caret stays at the letter that was typed', async () => {
    const page = await open();
    const id = page.getByLabel(w.id);
    await id.pressSequentially('1012٣');
    expect([await id.inputValue(), await stored(page, 'number')]).toEqual(['1 012 3', '10123']);
    /* Behind the second sign: Backspace takes the 2 before it. */
    await id.evaluate(element => (element as HTMLInputElement).setSelectionRange(6, 6));
    await page.keyboard.press('Backspace');
    expect(await id.inputValue()).toBe('1 013');
    await page.keyboard.type('9');
    expect([await id.inputValue(), await id.evaluate(element => (element as HTMLInputElement).selectionStart)]).toEqual(['1 019 3', 5]);
    await id.blur();
    await page.getByText(w.unfinished).waitFor();
    await id.fill('1012345678');
    await page.getByText(w.unfinished).waitFor({ state: 'detached' });
    await id.fill('10123456789');
    await page.getByText(w.long).waitFor();
    expect(await stored(page, 'number')).toBe('1012345678');
    await page.close();
  });

  test('a color is typed or chosen by its name, and the hint says which text fits', async () => {
    const page = await open();
    const color = page.getByLabel(w.color);
    await color.fill('zzz');
    await color.blur();
    await page.getByText(w.notColor).waitFor();
    await page.getByRole('button', { name: w.colors }).click();
    await page.getByRole('button', { name: w.brown }).click();
    await page.getByText(w.white).waitFor();
    expect([await stored(page, 'color'), await color.inputValue(), await page.getByRole('dialog').count()]).toEqual(['#8f520a', '#8f520a', 0]);
    expect(await page.getByRole('button', { name: w.colors }).evaluate(element => element === document.activeElement)).toBe(true);
    await color.fill('FFF');
    await color.blur();
    expect([await stored(page, 'color'), await color.inputValue()]).toEqual(['#ffffff', '#ffffff']);
    await page.close();
  });

  test('sliders follow the reading side, and the linked number is exact', async () => {
    const page = await open();
    const slider = page.getByRole('slider', { name: w.discount });
    await slider.focus();
    /* Forward is where reading goes. */
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    expect([await stored(page, 'discount'), await slider.getAttribute('aria-valuetext')]).toEqual([16, '16 %']);
    const number = page.getByRole('textbox', { name: w.discount });
    await number.fill('70');
    await number.blur();
    expect([await stored(page, 'discount'), await number.getAttribute('aria-invalid'), await number.inputValue()]).toEqual([16, 'true', '70']);
    await number.fill('٤٠');
    expect(await stored(page, 'discount')).toBe(40);
    /* The handles do not pass each other. */
    const from = page.getByRole('slider', { name: w.from });
    await from.focus();
    await page.keyboard.press('End');
    expect(await stored(page, 'price')).toEqual([750, 750]);
    await page.getByRole('slider', { name: w.to }).focus();
    await page.keyboard.press('Home');
    expect(await stored(page, 'price')).toEqual([750, 750]);
    await page.close();
  });

  test('an icon is found in either language', async () => {
    const page = await open();
    const button = field(page, w.icon).getByRole('button');
    await button.click();
    const search = page.getByRole('searchbox', { name: w.findIcon });
    expect(await search.evaluate(element => element === document.activeElement)).toBe(true);
    await search.fill('قغغ');
    await page.getByText(w.noIcon).waitFor();
    await search.fill(lang === 'ar' ? 'calendar' : 'تقويم');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Enter');
    expect(await stored(page, 'icon')).toBe('calendar');
    expect(await button.evaluate(element => element === document.activeElement)).toBe(true);
    await page.close();
  });

  test('tags: Enter, comma, suggestions, leaving the field, and no word twice', async () => {
    const page = await open();
    const input = page.getByRole('combobox', { name: w.tags });
    await input.fill('أحمر');
    await page.keyboard.press('Enter');
    await input.fill('خشب، معدن');
    await page.keyboard.press('Enter');
    expect(await stored(page, 'tags')).toEqual(['أحمر', 'خشب', 'معدن']);
    /* The same word with another alef. */
    await input.fill('احمر');
    await page.keyboard.press('Enter');
    await page.getByText(w.twice).waitFor();
    expect(await input.inputValue()).toBe('احمر');
    await input.fill(lang === 'ar' ? 'كر' : 'Ch');
    await page.getByRole('option').first().waitFor();
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    await input.fill('Blue');
    await input.blur();
    expect(await stored(page, 'tags')).toEqual(['أحمر', 'خشب', 'معدن', lang === 'ar' ? 'كراسي' : 'Chairs', 'Blue']);
    await input.focus();
    await page.keyboard.press('Backspace');
    await page.getByRole('button', { name: 'خشب' }).click();
    expect(await stored(page, 'tags')).toEqual(['أحمر', 'معدن', lang === 'ar' ? 'كراسي' : 'Chairs']);
    await page.close();
  });

  test('several days are chosen in one calendar and taken back', async () => {
    const page = await open();
    await field(page, w.days).getByRole('button').first().click();
    const day = (number: string) => page.locator('.lz-day', { has: page.locator(`[aria-hidden]:text-is("${number}")`) });
    await day('25').click();
    await day('23').click();
    await day('30').click();
    await day('25').click();
    expect(await stored(page, 'days')).toEqual(['2026-12-23', '2026-12-30']);
    expect(await page.locator('[role="dialog"] [aria-selected="true"]').count()).toBe(2);
    await page.keyboard.press('Escape');
    await field(page, w.days).getByRole('button', { name: w.twoDays }).waitFor();
    await field(page, w.days).getByRole('listitem').first().getByRole('button').click();
    expect(await stored(page, 'days')).toEqual(['2026-12-30']);
    await page.close();
  });

  test('a month is stored as year and month, within the limit', async () => {
    const page = await open();
    const button = field(page, w.month).getByRole('button');
    await button.click();
    await page.getByRole('button', { name: w.previousYear }).click();
    await page.getByRole('button', { name: w.november }).click();
    expect([await stored(page, 'month'), await button.textContent()]).toEqual(['2025-11', `${w.november} 2025`]);
    expect(await button.evaluate(element => element === document.activeElement)).toBe(true);
    await page.close();
  });

  test('a text is changed in its place: Enter saves, Escape restores, a failure keeps the text', async () => {
    const page = await open();
    const button = page.getByRole('button', { name: w.name });
    await button.press('Enter');
    const input = page.getByRole('textbox', { name: w.name });
    await input.fill('');
    await page.keyboard.press('Enter');
    await page.getByText(w.needed).waitFor();
    await input.fill('fail');
    await page.keyboard.press('Enter');
    await page.getByText(w.failed).waitFor();
    expect(await input.inputValue()).toBe('fail');
    await input.fill('جديد');
    await page.keyboard.press('Enter');
    await button.waitFor();
    expect(await stored(page, 'name')).toBe('جديد');
    expect(await button.evaluate(element => element === document.activeElement)).toBe(true);
    await button.click();
    await input.fill('other');
    await page.keyboard.press('Escape');
    expect(await button.textContent()).toContain('جديد');
    await page.close();
  });

  test('nothing is wider than a small phone', async () => {
    const page = await open('advanced-forms', { viewport: { width: 320, height: 700 } });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await page.close();
  });
});

/* Alone, because Firefox lets go of the handle when the mouse is released on any other page. */
test.each(['ar', 'en'] as const)('both handles of a range can be dragged: %s', async lang => {
  const page = await openExample(browser, server, 'advanced-forms-used', lang, { viewport: { width: 1000, height: 900 } });
  const track = (await page.locator('.lz-slider-pair').boundingBox())!;
  const at = (share: number) => track.x + 10 + (track.width - 20) * (lang === 'ar' ? 1 - share : share);
  /* The pointer is let go once the page has followed: Firefox tells about the last move a moment later. */
  const drag = async (start: number, end: number, price: string) => {
    await page.mouse.move(at(start), track.y + track.height / 2);
    await page.mouse.down();
    await page.mouse.move(at(end), track.y + track.height / 2, { steps: 4 });
    await page.waitForFunction(wanted => JSON.stringify(JSON.parse(document.querySelector<HTMLElement>('[data-values]')!.dataset['values']!).price) === wanted, price);
    await page.mouse.up();
  };
  await drag(0.2, 0.4, '[400,750]');
  await drag(0.75, 0.9, '[400,900]');
  await page.close();
});
