import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { isChromium, launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { LANGUAGES, scenes } from '../visual/scenes.mjs';

/* The adapter of the framework's forms and editors (IM-05.3), on the real ones. axe reads the same pages in pages.test.ts. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function open(name: string, lang: 'ar' | 'en'): Promise<Page> {
  const url = `/form-${name}-${lang}`;
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly">${scenes(ROOT).find(s => s.name === name)!.html(lang)}</html>`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  await page.goto(server.url + url);
  await page.waitForSelector('html[data-ready]');
  return page;
}
const value = (page: Page, field: string) => page.evaluate(name => (window as unknown as { productForm: { value: Record<string, unknown> } }).productForm.value[name], field);

for (const { lang } of LANGUAGES) {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);

  test.concurrent(`names, hints, errors and required fields reach a screen reader, ${lang}`, async () => {
    const page = await open('bridge-form', lang);
    const field = (ar: string, en: string) => page.getByRole('textbox', { name: t(ar, en), exact: true });
    const describedBy = (node: Element) => (node.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent).join('|');
    const wrong = t('اكتب قيمة في هذا الحقل', 'Fill in this field');

    const name = field('اسم المنتج', 'Product name');
    expect(await name.evaluate(describedBy)).toBe(wrong);
    expect(await name.getAttribute('aria-required')).toBe('true');
    expect(await name.getAttribute('aria-invalid')).toBe('true');
    expect(await page.getByText(wrong).first().isVisible()).toBe(true);
    expect(await field('الرمز', 'Code').evaluate(describedBy)).toBe(t('يظهر في الفاتورة ولا يتكرر', 'Shown on the invoice, never used twice'));
    expect(await field('الرمز', 'Code').getAttribute('aria-required')).toBeNull();
    /* the control in front of a list knows its field, that it must be filled, and the error */
    const status = page.locator('.field.Status .select2-focusser');
    expect(await status.evaluate(node => node.getAttribute('aria-labelledby')!.split(' ').map(id => document.getElementById(id)!).map(e => e.getAttribute('aria-label') ?? e.lastChild?.textContent ?? '').filter(Boolean).join(' '))).toBe(t('الحالة مطلوب', 'Status required'));
    expect(await status.evaluate(describedBy)).toBe(wrong);

    await name.fill('x');
    await name.press('Tab');
    expect(await name.getAttribute('aria-invalid')).toBeNull();
    expect(await page.locator('.field.Name .vx').isVisible()).toBe(false);
    await page.close();
  });

  test.concurrent(`a condition shows a field, a section closes with the keyboard, ${lang}`, async () => {
    const page = await open('bridge-form', lang);
    const lowest = page.getByRole('textbox', { name: t('أقل كمية', 'Lowest quantity'), exact: true });
    expect(await lowest.isVisible()).toBe(false);
    await page.getByRole('checkbox', { name: t('تنبيه عند النقص', 'Warn when low') }).check();
    expect(await lowest.isVisible()).toBe(true);
    const section = page.getByRole('button', { name: t('المخزون', 'Stock'), exact: true });
    expect(await section.getAttribute('aria-expanded')).toBe('true');
    await section.press('Enter');
    expect(await section.getAttribute('aria-expanded')).toBe('false');
    expect(await lowest.isVisible()).toBe(false);
    await page.close();
  });

  test.concurrent(`the tabs follow the arrow keys in the direction of reading, ${lang}`, async () => {
    const page = await open('bridge-form', lang);
    const tab = (ar: string, en: string) => page.getByRole('tab', { name: t(ar, en), exact: true });
    const forward = lang === 'ar' ? 'ArrowLeft' : 'ArrowRight';
    await tab('عام', 'General').focus();
    for (const [key, ar, en] of [[forward, 'الشحن', 'Shipping'], [forward, 'عام', 'General'], ['End', 'الشحن', 'Shipping'], ['Home', 'عام', 'General']] as const) {
      await page.keyboard.press(key);
      await tab(ar, en).and(page.locator('[aria-selected="true"]')).waitFor();
      expect(await tab(ar, en).evaluate(e => e === document.activeElement)).toBe(true);
      expect(await page.locator('[role=tab][tabindex="0"]').count()).toBe(1);
    }
    await page.close();
  });
}

test.concurrent('numbers are typed and pasted in Arabic digits, within the limits of the field', async () => {
  const page = await open('bridge-form', 'ar');
  const price = page.locator('[id="Product_Price"]');
  const key = async (keys: string) => {
    /* the key as an Arabic keyboard sends it; Safari and Firefox can leave out its number when it goes down */
    for (const letter of keys) for (const [type, number] of [['keydown', 0], ['keypress', letter.charCodeAt(0)], ['keyup', 0]] as const) await price.dispatchEvent(type, { key: letter, charCode: number, keyCode: number, bubbles: true, cancelable: true });
  };
  await price.focus();
  await key('١٢٥٠٫٧٥٩');
  await price.blur();
  expect(await price.inputValue()).toBe('1,250.75');
  expect(await value(page, 'Price')).toBe(1250.75);

  await price.fill('');
  await key('٩٩٩٩٩٩٩');
  await price.blur();
  expect(await value(page, 'Price')).toBe(999999);

  await price.fill('');
  await price.focus();
  await page.evaluate(() => document.execCommand('insertText', false, '٣٬٤٥٠٫٥'));
  await price.blur();
  expect(await value(page, 'Price')).toBe(3450.5);

  const quantity = page.locator('[id="Product_Quantity"]');
  await quantity.fill('١٢');
  await quantity.blur();
  expect(await value(page, 'Quantity')).toBe(12);
  expect([await price.getAttribute('inputmode'), await quantity.getAttribute('inputmode')]).toEqual(['decimal', 'numeric']);
  await page.close();
});

for (const { lang } of LANGUAGES)
  test.concurrent(`the small buttons of the editors have names and work with the keyboard, ${lang}`, async () => {
    const page = await open('bridge-fields', lang);
    const name = (ar: string, en: string) => page.getByRole('button', { name: lang === 'ar' ? ar : en, exact: true });
    expect(await name('فتح التقويم: تاريخ الطلب', 'Open the calendar: Order date').count()).toBe(1);
    expect(await name('إزالة مشحون', 'Remove Shipped').count()).toBe(1);
    const delivery = page.getByRole('textbox', { name: lang === 'ar' ? 'موعد التسليم' : 'Delivery time', exact: true });
    const before = await delivery.inputValue();
    await name('التاريخ والوقت الآن: موعد التسليم', 'Set to now: Delivery time').press('Enter');
    expect(await delivery.inputValue()).not.toBe(before);
    await page.close();
  });

test.concurrent('a form that comes later is repaired too, and a disabled button of a toolbar says so', async () => {
  const page = await open('bridge-grid', 'en');
  expect(await page.locator('.tool-button.disabled').first().getAttribute('aria-disabled')).toBe('true');
  await page.evaluate(() => {
    const { Serenity: S } = window as unknown as Record<string, any>;
    const element = document.body.appendChild(document.createElement('div'));
    const later: unknown = new S.PropertyGrid({ element, idPrefix: 'Later_', items: [{ name: 'Day', title: 'Day', editorType: S.DateEditor, required: true }] });
    Object.assign(window, { later });
  });
  expect(await page.getByRole('button', { name: 'Open the calendar: Day' }).count()).toBe(1);
  expect(await page.locator('[id="Later_Day"]').getAttribute('aria-required')).toBe('true');
  await page.close();
});

for (const { lang } of LANGUAGES)
  test.concurrent(`a date is typed in either digits, ${lang}`, async () => {
    const page = await open('bridge-fields', lang);
    const field = page.locator('.field:nth-child(10) input');
    /* Playwright has no Arabic keys: these are the events that a real one sends. The other browsers cannot be sent them from outside, so there the page makes them. */
    const session = isChromium ? await page.context().newCDPSession(page) : null;
    const press = async (key: string) => {
      if (session) for (const type of ['keyDown', 'keyUp'] as const) await session.send('Input.dispatchKeyEvent', { type, key, ...(type === 'keyDown' && { text: key }) });
      else
        await field.evaluate((input, letter) => {
          const send = (type: string, code: number) => input.dispatchEvent(new KeyboardEvent(type, { key: letter, charCode: code, keyCode: code, bubbles: true, cancelable: true }));
          if (send('keydown', 0) && send('keypress', letter.charCodeAt(0))) document.execCommand('insertText', false, letter);
          send('keyup', 0);
        }, key);
    };
    for (const [typed, shown] of [['٥١٢٢٠٢٦', '05/12/2026'], ['5122026', '05/12/2026'], ['۲۲/۱۲/۲۰۲۶', '22/12/2026']] as const) {
      await field.fill('');
      for (const key of typed) await press(key);
      expect([typed, await field.inputValue()]).toEqual([typed, shown]);
    }
    await field.fill('');
    await page.evaluate(() => document.execCommand('insertText', false, '٠١/٠٢/٢٠٢٧'));
    await field.blur();
    expect(await field.inputValue()).toBe('01/02/2027');
    await page.close();
  });

for (const { lang, dir } of LANGUAGES)
  test.concurrent(`the calendar works with the keyboard and says what it shows, ${lang}`, async () => {
    const page = await open('bridge-fields', lang);
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const here = () => page.evaluate(() => document.activeElement!.getAttribute('aria-label'));
    const field = page.locator('.field:nth-child(10) input');
    await page.locator('.field:nth-child(10) .ui-datepicker-trigger').press('Enter');
    const calendar = page.getByRole('dialog', { name: t('التقويم: تاريخ الطلب', 'Calendar: Order date'), exact: true });
    await calendar.waitFor();
    /* it stands below the start of the field */
    const [box, under] = [(await field.boundingBox())!, (await calendar.boundingBox())!];
    expect(Math.abs(dir === 'rtl' ? box.x + box.width - under.x - under.width : box.x - under.x)).toBeLessThan(2);
    /* the day that the form filled in */
    expect(await here()).toBe(t('الثلاثاء 22 ديسمبر 2026', 'Tuesday 22 December 2026'));
    expect(await calendar.locator('[aria-pressed="true"]').count()).toBe(1);
    const [next, back] = dir === 'rtl' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
    await page.keyboard.press(next!);
    expect(await here()).toBe(t('الأربعاء 23 ديسمبر 2026', 'Wednesday 23 December 2026'));
    await page.keyboard.press(back!);
    await page.keyboard.press(back!);
    await page.keyboard.press('ArrowDown');
    expect(await here()).toBe(t('الاثنين 28 ديسمبر 2026', 'Monday 28 December 2026'));

    /* Tab goes round: day, previous month, month, year, next month, day */
    const round = [];
    for (let i = 0; i < 5; i++) {
      await page.keyboard.press('Tab');
      round.push(await here());
    }
    expect(round).toEqual([t('الشهر السابق', 'Previous month'), t('الشهر', 'Month'), t('السنة', 'Year'), t('الشهر التالي', 'Next month'), expect.stringContaining('22')]);
    await page.keyboard.press('Shift+Tab');
    expect(await here()).toBe(t('الشهر التالي', 'Next month'));
    await page.keyboard.press('Enter');
    expect(await calendar.locator('.flatpickr-day').nth(15).getAttribute('aria-label')).toContain('2027');

    await page.keyboard.press('Escape');
    expect(await calendar.isVisible()).toBe(false);
    expect(await field.evaluate(node => node === document.activeElement)).toBe(true);
    expect(await field.inputValue()).toBe('22/12/2026');

    await page.locator('.field:nth-child(10) .ui-datepicker-trigger').press('Enter');
    await page.keyboard.press(next!);
    await page.keyboard.press('Enter');
    expect(await field.inputValue()).toBe('23/12/2026');
    await page.close();
  });

test.concurrent('Escape closes the calendar and leaves the dialog around it open', async () => {
  const page = await open('bridge-dialog', 'ar');
  await page.evaluate(() => {
    const { Serenity: S } = window as unknown as Record<string, any>;
    const field = document.querySelector('.modal .s-Form')!.appendChild(document.createElement('div'));
    field.className = 'field';
    void new S.DateEditor({ id: 'InDialog', element: (node: HTMLElement) => field.append(node) });
  });
  const calendar = page.locator('.modal .flatpickr-calendar');
  await page.locator('.modal .ui-datepicker-trigger').click();
  expect(await calendar.isVisible()).toBe(true);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  expect([await calendar.isVisible(), await page.locator('.modal.show').isVisible()]).toEqual([false, true]);
  await page.close();
});
