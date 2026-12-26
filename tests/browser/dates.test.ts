import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-02.4. Dates and times, typed and chosen, in both directions. The example lives on 23 December 2026 in Riyadh. */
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

type Lang = 'ar' | 'en';
/* The device is far from Riyadh, so a value that slips into the zone of the device is seen. */
const open = (lang: Lang, name = 'dates') => openExample(browser, server, name, lang, { timezoneId: 'America/Los_Angeles' });
const [DELIVERY, FROM, TO, OPENING, MEETING, CALL] = [0, 1, 2, 3, 4, 5] as const;
const values = async (page: Page) => JSON.parse((await page.locator('[data-test="values"]').textContent()) ?? '') as (string | null)[];
const value = async (page: Page, at: number) => (await values(page))[at];
const focusedDay = (page: Page) => page.evaluate(() => document.activeElement?.getAttribute('aria-label') ?? document.activeElement?.querySelector('.lz-sr')?.textContent ?? '');
const words = {
  ar: { visit: 'موعد التركيب', noFriday: 'لا تركيب يوم الجمعة', delivery: 'تاريخ التسليم', open: 'فتح التقويم', calendar: 'التقويم', next: 'الشهر التالي', today: 'اليوم', dec22: '22 ديسمبر 2026', dec23: '23 ديسمبر 2026', dec16: '16 ديسمبر 2026', dec26: '26 ديسمبر 2026', jan26: '26 يناير 2027', notDate: 'اكتب التاريخ مثل 22/12/2026', outside: 'اختر تاريخًا من 05/12/2026 إلى 28/02/2027', period: 'فترة التقرير', from: 'من تاريخ', to: 'إلى تاريخ', endFirst: 'نهاية الفترة قبل بدايتها', tooLong: 'عدد الأيام المسموحة: 90', ready: 'فترات جاهزة', last7: 'آخر 7 أيام', opening: 'وقت الافتتاح', notTime: 'اكتب الوقت مثل 10:30', meeting: 'موعد الاجتماع', call: 'موعد المكالمة مع برلين', date: 'التاريخ', time: 'الوقت', skipped: 'هذا الوقت غير موجود في هذا اليوم لأن الساعة تُقدَّم فيه', zone: 'المنطقة الزمنية: توقيت وسط أوروبا.', noTime: 'اختر الوقت أيضًا', hijri: 'الموافق 13 رجب 1448 هـ.', ago: ['قبل 5 دقائق', 'أمس', '2 نوفمبر 2026'], morning: '10:30 ص', evening: '9:15 م' },
  en: { visit: 'Installation date', noFriday: 'No installation on Fridays', delivery: 'Delivery date', open: 'Open the calendar', calendar: 'Calendar', next: 'Next month', today: 'Today', dec22: '22 December 2026', dec23: '23 December 2026', dec16: '16 December 2026', dec26: '26 December 2026', jan26: '26 January 2027', notDate: 'Enter the date like 22/12/2026', outside: 'Choose a date from 05/12/2026 to 28/02/2027', period: 'Report period', from: 'From', to: 'To', endFirst: 'The period ends before it starts', tooLong: 'Days allowed: 90', ready: 'Ready periods', last7: 'Last 7 days', opening: 'Opening time', notTime: 'Enter the time like 10:30', meeting: 'Meeting time', call: 'Call with Berlin', date: 'Date', time: 'Time', skipped: 'This time does not exist on this day, because the clocks move forward', zone: 'Time zone: Central European Time.', noTime: 'Choose the time too', hijri: '13 Rajab 1448 AH.', ago: ['5 minutes ago', 'yesterday', '2 November 2026'], morning: '10:30 AM', evening: '9:15 PM' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const [forward, back] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  const fieldOf = (page: Page, name: string) => page.locator('.lz-field').filter({ has: page.locator('label, legend', { hasText: new RegExp(`^${name}$`) }) });

  test('a typed and a chosen date store the same value', async () => {
    const page = await open(lang);
    const field = fieldOf(page, w.delivery);
    const input = field.getByRole('textbox');
    expect(await input.inputValue()).toBe('22/12/2026');
    await input.fill('٢٥/١٢/٢٠٢٦');
    expect(await value(page, DELIVERY)).toBe('2026-12-25');
    await input.blur();
    expect(await input.inputValue()).toBe('25/12/2026');
    await field.getByRole('button', { name: w.open }).click();
    await page.getByRole('dialog').getByRole('button', { name: w.dec22 }).click();
    expect([await value(page, DELIVERY), await input.inputValue(), await page.getByRole('dialog').count(), await focusedDay(page)]).toEqual(['2026-12-22', '22/12/2026', 0, w.open]);
    await page.close();
  });

  test('a closed day says why, in the calendar and after typing, and is not chosen', async () => {
    const page = await open(lang);
    const field = fieldOf(page, w.visit);
    await field.getByRole('button', { name: w.open }).click();
    const friday = page.getByRole('dialog').getByRole('button', { name: w.noFriday }).nth(3);
    expect(await friday.getAttribute('aria-disabled')).toBe('true');
    await friday.click({ force: true });
    expect([await page.getByRole('dialog').count(), await page.getByRole('dialog').locator('.lz-small').innerText()]).toEqual([1, w.noFriday]);
    await page.keyboard.press('Escape');
    const input = field.getByRole('textbox');
    expect(await input.inputValue()).toBe('24/12/2026');
    await input.fill('25/12/2026');
    await input.blur();
    expect(await field.locator('.lz-field-error').textContent()).toBe(w.noFriday);
    await input.fill('26/12/2026');
    await input.blur();
    expect(await field.locator('.lz-field-error').count()).toBe(0);
    await page.close();
  });

  test('a wrong date is explained after leaving the field and never stored', async () => {
    const page = await open(lang);
    const field = fieldOf(page, w.delivery);
    const input = field.getByRole('textbox');
    await input.fill('31/2/2027');
    expect([await value(page, DELIVERY), await input.getAttribute('aria-invalid')]).toEqual([null, null]);
    await input.blur();
    await field.locator('.lz-field-error').waitFor();
    expect([await input.getAttribute('aria-invalid'), await field.locator('.lz-field-error').textContent(), await input.inputValue()]).toEqual(['true', w.notDate, '31/2/2027']);
    await input.fill('1/3/2027');
    await input.blur();
    expect(await field.locator('.lz-field-error').textContent()).toBe(w.outside);
    await input.fill('');
    await input.blur();
    expect([await field.locator('.lz-field-error').count(), await value(page, DELIVERY)]).toEqual([0, null]);
    await page.close();
  });

  test('the calendar works with the keyboard, and its arrows follow the screen', async () => {
    const page = await open(lang);
    await fieldOf(page, w.delivery).getByRole('button', { name: w.open }).press('Enter');
    expect(await focusedDay(page)).toContain(w.dec22);
    const x = () => page.evaluate(() => document.activeElement!.getBoundingClientRect().x);
    const before = await x();
    await page.keyboard.press('ArrowRight');
    expect(await x()).toBeGreaterThan(before);
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press(forward!);
    expect(await focusedDay(page)).toContain(w.dec23);
    await page.keyboard.press('ArrowUp');
    expect(await focusedDay(page)).toContain(w.dec16);
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('End');
    expect(await focusedDay(page)).toContain(w.dec26);
    await page.keyboard.press('PageDown');
    expect(await focusedDay(page)).toContain(w.jan26);
    await page.keyboard.press(back!);
    await page.keyboard.press('Enter');
    expect(await value(page, DELIVERY)).toBe('2027-01-25');
    await page.keyboard.press('Enter');
    await page.keyboard.press('Escape');
    expect([await page.getByRole('dialog').count(), await focusedDay(page), await value(page, DELIVERY)]).toEqual([0, w.open, '2027-01-25']);
    await page.close();
  });

  test('today is that of the zone, and days outside the limits cannot be chosen', async () => {
    const page = await open(lang);
    await fieldOf(page, w.delivery).getByRole('button', { name: w.open }).click();
    const dialog = page.getByRole('dialog', { name: w.calendar });
    expect(await dialog.locator('[aria-current="date"]').textContent()).toContain(w.dec23);
    const early = dialog.locator('.lz-day').first();
    expect(await early.getAttribute('aria-disabled')).toBe('true');
    await early.click({ force: true });
    expect(await value(page, DELIVERY)).toBe('2026-12-22');
    await dialog.getByRole('button', { name: w.today, exact: true }).click();
    expect(await value(page, DELIVERY)).toBe('2026-12-23');
    await page.close();
  });

  test('a period: its end, its length and the ready ones', async ({ expect: within }) => {
    const page = await open(lang);
    const field = fieldOf(page, w.period);
    const [from, to] = [field.getByRole('textbox', { name: w.from }), field.getByRole('textbox', { name: w.to })];
    const error = field.locator('.lz-field-error');
    const start = await from.boundingBox();
    const end = await to.boundingBox();
    expect(start!.x > end!.x).toBe(lang === 'ar');
    await to.fill('30/11/2026');
    await page.getByRole('heading').first().click();
    await fieldOf(page, w.opening).getByRole('combobox').focus();
    await to.focus();
    await fieldOf(page, w.opening).getByRole('combobox').focus();
    expect([await error.textContent(), await to.getAttribute('aria-invalid')]).toEqual([w.endFirst, 'true']);
    await to.fill('30/06/2027');
    await within.poll(() => error.textContent()).toBe(w.tooLong);
    await field.getByRole('button', { name: w.ready }).click();
    await page.getByRole('menuitemradio', { name: w.last7 }).click();
    await within.poll(async () => [(await values(page)).slice(FROM, TO + 1), await error.count(), await from.inputValue()]).toEqual([['2026-12-17', '2026-12-23'], 0, '17/12/2026']);
    await page.close();
  });

  test('a time is typed, stepped and chosen', async () => {
    const page = await open(lang);
    const field = fieldOf(page, w.opening);
    const input = field.getByRole('combobox');
    await input.fill('٩:١٥ م');
    expect(await value(page, OPENING)).toBe('21:15');
    await input.press('ArrowDown');
    expect([await value(page, OPENING), await input.inputValue()]).toEqual(['21:30', '21:30']);
    await input.press('ArrowUp');
    await input.press('ArrowUp');
    expect(await value(page, OPENING)).toBe('20:30');
    await input.press('Alt+ArrowDown');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('Enter');
    expect([await value(page, OPENING), await page.getByRole('listbox').count()]).toEqual(['21:00', 0]);
    await input.fill('25:00');
    await input.blur();
    expect([await field.locator('.lz-field-error').textContent(), await value(page, OPENING)]).toEqual([w.notTime, null]);
    await page.close();
  });

  test('a moment keeps its zone, also on the day the clocks change', async () => {
    const page = await open(lang);
    const meeting = fieldOf(page, w.meeting);
    expect(await meeting.getByRole('textbox', { name: w.date }).inputValue()).toBe('22/12/2026');
    await meeting.getByRole('combobox', { name: w.time }).fill('14:00');
    expect(await value(page, MEETING)).toBe('2026-12-22T14:00:00+03:00');
    const call = fieldOf(page, w.call);
    const [date, time] = [call.getByRole('textbox', { name: w.date }), call.getByRole('combobox', { name: w.time })];
    expect(await call.locator('.lz-field-hint').textContent()).toBe(w.zone);
    await date.fill('29/03/2026');
    expect([await value(page, CALL), await call.locator('.lz-field-error').textContent()]).toEqual([null, w.skipped]);
    await time.fill('03:30');
    await call.locator('.lz-field-error').waitFor({ state: 'detached' });
    expect(await value(page, CALL)).toBe('2026-03-29T03:30:00+02:00');
    await time.fill('');
    await meeting.getByRole('combobox').focus();
    expect([await value(page, CALL), await call.locator('.lz-field-error').textContent(), await date.inputValue()]).toEqual([null, w.noTime, '29/03/2026']);
    await page.close();
  });

  test('Hijri dates and 12 hours change what is shown, not what is stored', async () => {
    const page = await open(lang, 'dates-hijri');
    await page.keyboard.press('Escape');
    expect(await fieldOf(page, w.delivery).locator('.lz-field-hint').textContent()).toBe(w.hijri);
    const time = fieldOf(page, w.opening).getByRole('combobox');
    expect(await time.inputValue()).toBe(w.morning);
    await time.fill(w.evening);
    expect([await value(page, OPENING), await value(page, DELIVERY)]).toEqual(['21:15', '2026-12-22']);
    await page.close();
  });

  test('how long ago, with the exact time for the keyboard', async () => {
    const page = await open(lang);
    const times = page.locator('time[tabindex]');
    expect(await times.allTextContents()).toEqual(w.ago);
    await times.first().focus();
    await page.keyboard.press('Shift+Tab');
    await page.keyboard.press('Tab');
    expect(await page.getByRole('tooltip').textContent()).toBe('23/12/2026 08:55');
    await page.close();
  });
});
