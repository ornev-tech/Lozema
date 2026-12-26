import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-02.2. Fields: what is typed, what is stored, and what is said about it. */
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
const open = (lang: Lang, name = 'fields') => openExample(browser, server, name, lang);
/** The field takes over an error that the control found a moment later. Waited for in the page, because `expect.poll` loses its test when several run at once. */
const settles = async (control: Locator, isWrong: boolean) => {
  await control.page().waitForFunction(([e, wrong]) => (e?.getAttribute('aria-invalid') === 'true') === wrong, [await control.elementHandle(), isWrong] as const);
};
/** The texts that `aria-describedby` points to, as a screen reader says them. */
const description = (field: Locator) => field.evaluate(e => (e.getAttribute('aria-describedby') ?? '').split(' ').map(id => (id ? document.getElementById(id)?.textContent ?? `MISSING ${id}` : '')).join(' ').replace(/\s+/g, ' ').trim());
const values = async (page: Page) => JSON.parse((await page.locator('[data-test="values"]').textContent()) ?? '') as (number | null)[];
const paste = (field: Locator, text: string) =>
  field.evaluate((e, data) => {
    const clipboardData = new DataTransfer();
    clipboardData.setData('text', data);
    /* Firefox leaves the data out of an event that is made here. */
    e.dispatchEvent(Object.defineProperty(new ClipboardEvent('paste', { bubbles: true, cancelable: true }), 'clipboardData', { value: clipboardData }));
  }, text);
const words = {
  ar: { supplier: 'اسم المورد', supplierError: 'اكتب اسم المورد.', product: /^اسم المنتج/, required: 'اسم المنتج (مطلوب)', email: 'البريد', emailError: 'اكتب عنوانًا كاملًا، مثل name@example.com', notes: 'ملاحظات', over: 'عدد الحروف الزائدة عن المسموح: 5', left: 'عدد الحروف المتبقية: 2', weight: 'الوزن', weightHint: 'من 0 إلى 500. كجم', number: 'اكتب رقمًا، مثل 12', most: 'أعلى قيمة مسموحة هي 500', decimals: 'عدد الخانات العشرية المسموحة: 2', quantity: 'الكمية', more: 'زيادة', less: 'إنقاص', price: 'السعر', sar: 'ر.س', kuwait: 'السعر في الكويت', store: 'المخزن', discount: 'الخصم', password: 'كلمة المرور الجديدة', show: 'إظهار كلمة المرور', all: 'تحقق 4 من 4 شروط', wrongCode: 'الرمز غير صحيح.', files: 'مرفقات الطلب', type: 'هذا النوع من الملفات غير مسموح', big: 'الملف أكبر من المسموح، وهو 1 م.ب', again: 'إعادة رفع ', lost: 'انقطع الاتصال. حاول مرة أخرى.', stop: 'إيقاف رفع ', remove: 'إزالة ', done: 'تم الرفع' },
  en: { supplier: 'Supplier name', supplierError: 'Enter the supplier name.', product: /^Product name/, required: 'Product name (required)', email: 'Email', emailError: 'Enter a full address, like name@example.com', notes: 'Notes', over: 'Letters over the limit: 5', left: 'Letters left: 2', weight: 'Weight', weightHint: 'From 0 to 500. kg', number: 'Enter a number, like 12', most: 'The highest value is 500', decimals: 'Decimals allowed: 2', quantity: 'Quantity', more: 'Increase', less: 'Decrease', price: 'Price', sar: 'SAR', kuwait: 'Price in Kuwait', store: 'Store', discount: 'Discount', password: 'New password', show: 'Show password', all: '4 of 4 rules met', wrongCode: 'This code is not correct.', files: 'Order attachments', type: 'This type of file is not allowed', big: 'The file is larger than 1 MB', again: 'Upload ', lost: 'The connection was lost. Try again.', stop: 'Stop uploading ', remove: 'Remove ', done: 'uploaded' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];

  test('name, hint and error are linked to the field', async () => {
    const page = await open(lang);
    const supplier = page.getByRole('textbox', { name: w.supplier, exact: true });
    expect([await supplier.getAttribute('aria-invalid'), await description(supplier)]).toEqual(['true', w.supplierError]);
    const product = page.getByRole('textbox', { name: w.product });
    expect([await product.getAttribute('aria-required'), await product.getAttribute('aria-invalid')]).toEqual(['true', null]);
    expect(await page.getByRole('textbox', { name: w.required, exact: true }).count()).toBe(1);
    await page.close();
  });

  test('a wrong email address is reported after leaving the field, with an example', async () => {
    const page = await open(lang);
    const email = page.getByRole('textbox', { name: w.email, exact: true });
    await email.pressSequentially('sara@');
    expect(await description(email)).toBe('');
    await email.blur();
    await settles(email, true);
    expect([await email.getAttribute('aria-invalid'), await description(email)]).toEqual(['true', w.emailError]);
    await email.pressSequentially('example.com');
    await settles(email, false);
    expect([await email.getAttribute('aria-invalid'), await description(email)]).toEqual([null, '']);
    await page.close();
  });

  test('an address runs from left to right, and an empty one starts where the page starts', async () => {
    const page = await open(lang);
    const email = page.getByRole('textbox', { name: w.email, exact: true });
    const look = () => email.evaluate(e => [getComputedStyle(e).direction, getComputedStyle(e).textAlign.replace('start', 'left').replace('end', 'right')]);
    expect(await look()).toEqual(['ltr', lang === 'ar' ? 'right' : 'left']);
    await email.fill('a@example.com');
    expect(await look()).toEqual(['ltr', 'left']);
    await page.close();
  });

  test('text keeps its order: the direction follows the first letter', async () => {
    const page = await open(lang);
    const product = page.getByRole('textbox', { name: w.product });
    for (const [text, direction] of [['شركة ABC 123', 'rtl'], ['ABC شركة 123', 'ltr']] as const) {
      await product.fill(text);
      expect([await product.inputValue(), await product.evaluate(e => getComputedStyle(e).direction)]).toEqual([text, direction]);
    }
    await page.close();
  });

  test('a text area grows up to its limit and never cuts a pasted text', async ({ expect: within }) => {
    const page = await open(lang);
    const notes = page.getByRole('textbox', { name: w.notes, exact: true });
    const height = () => notes.evaluate(e => e.clientHeight);
    const before = await height();
    await notes.fill('1\n2\n3\n4\n5');
    const five = await height();
    await notes.fill('1\n2\n3\n4\n5\n6');
    const six = await height();
    await notes.fill('1\n2\n3\n4\n5\n6\n7\n8\n9');
    expect([before < five, five < six, await height(), await notes.evaluate(e => e.scrollHeight > e.clientHeight)]).toEqual([true, true, six, true]);
    await notes.fill('x'.repeat(58));
    await within.poll(() => page.locator('.lz-field-count output').textContent()).toBe(w.left);
    await notes.fill('x'.repeat(65));
    await within.poll(async () => [(await notes.inputValue()).length, await notes.getAttribute('aria-invalid')]).toEqual([65, 'true']);
    expect(await description(notes)).toContain(w.over);
    await page.close();
  });

  test('Arabic and Latin digits store the same number', async () => {
    const page = await open(lang);
    const weight = page.getByRole('textbox', { name: w.weight, exact: true });
    expect(await description(weight)).toBe(w.weightHint);
    for (const typed of ['١٢٫٥', '12.5', ' 12.50 ', '۱۲٫۵', '\u200F١٢٫٥']) {
      await weight.fill('');
      expect((await values(page))[0]).toBe(null);
      await weight.fill(typed);
      expect([typed, (await values(page))[0]]).toEqual([typed, 12.5]);
    }
    await weight.blur();
    expect([await weight.inputValue(), await weight.getAttribute('aria-invalid')]).toEqual(['12.5', null]);
    await page.close();
  });

  test('a number that cannot be used is kept and explained, never changed', async () => {
    const page = await open(lang);
    const weight = page.getByRole('textbox', { name: w.weight, exact: true });
    for (const [typed, error] of [['abc', w.number], ['12,5', w.number], ['900', w.most], ['1.255', w.decimals]] as const) {
      await weight.fill(typed);
      await weight.blur();
      await page.waitForFunction(([e, text]) => [...document.querySelectorAll('.lz-field-error')].some(shown => e?.getAttribute('aria-describedby')?.split(' ').includes(shown.id) && shown.textContent.includes(text)), [await weight.elementHandle(), error] as const);
      expect(await description(weight)).toContain(error);
      expect([await weight.inputValue(), await weight.getAttribute('aria-invalid')]).toEqual([typed, 'true']);
    }
    await weight.fill('100');
    await settles(weight, false);
    expect(await weight.getAttribute('aria-invalid')).toBe(null);
    await page.close();
  });

  test('arrow keys and buttons change by one step within the limits', async () => {
    const page = await open(lang);
    const quantity = page.getByRole('textbox', { name: w.quantity, exact: true });
    await quantity.press('ArrowUp');
    expect((await values(page))[1]).toBe(41);
    await quantity.press('ArrowDown');
    await quantity.press('ArrowDown');
    expect((await values(page))[1]).toBe(39);
    await page.getByRole('button', { name: w.more }).click();
    expect((await values(page))[1]).toBe(40);
    await quantity.fill('100');
    expect(await page.getByRole('button', { name: w.more }).isDisabled()).toBe(true);
    await quantity.press('ArrowUp');
    expect((await values(page))[1]).toBe(100);
    await page.getByRole('button', { name: w.less }).click();
    expect((await values(page))[1]).toBe(99);
    await page.close();
  });

  test('the currency decides the decimals and is part of the description', async () => {
    const page = await open(lang);
    const [price, kuwait] = [page.getByRole('textbox', { name: w.price, exact: true }), page.getByRole('textbox', { name: w.kuwait, exact: true })];
    expect([await price.inputValue(), await kuwait.inputValue()]).toEqual(['1,250.00', '3.250']);
    expect(await description(price)).toContain(w.sar);
    await kuwait.fill('1,234.567');
    await price.fill('٩٬٩٩٩٫٩٩');
    await price.blur();
    expect([(await values(page)).slice(2), await price.inputValue()]).toEqual([[9999.99, 1234.567], '9,999.99']);
    await page.close();
  });

  test('there is one look for a disabled field, with and without a unit', async () => {
    const page = await open(lang);
    const look = (field: Locator) => field.evaluate(e => { const { backgroundColor, borderTopColor, color } = getComputedStyle(e.closest('.lz-box') ?? e); return [backgroundColor, borderTopColor, color]; });
    const [store, discount] = [page.getByRole('textbox', { name: w.store, exact: true }), page.getByRole('textbox', { name: w.discount, exact: true })];
    expect(await look(discount)).toEqual(await look(store));
    expect(await discount.evaluate(e => getComputedStyle(e).color)).toBe((await look(store))[2]);
    await page.close();
  });

  test('a password can be shown, and its rules are read out after a pause', async () => {
    const page = await open(lang, 'secrets');
    const password = page.getByLabel(w.password, { exact: true });
    const show = page.getByRole('button', { name: w.show });
    expect([await password.getAttribute('type'), await password.getAttribute('autocomplete')]).toEqual(['password', 'new-password']);
    await show.click();
    expect([await password.getAttribute('type'), await show.getAttribute('aria-pressed')]).toEqual(['text', 'true']);
    await password.fill('Haly-2026-Teal');
    await page.locator('.lz-rules output', { hasText: w.all }).waitFor({ state: 'attached' });
    expect(await page.locator('.lz-rules .lz-met').count()).toBe(4);
    await page.close();
  });

  test('a code is typed, corrected and pasted from left to right', async () => {
    const page = await open(lang, 'secrets');
    const boxes = page.locator('.lz-code-boxes input');
    const shown = () => boxes.evaluateAll(all => all.map(e => (e as HTMLInputElement).value).join('|'));
    const [first, second] = [await boxes.nth(0).boundingBox(), await boxes.nth(1).boundingBox()];
    expect(first!.x).toBeLessThan(second!.x);
    await boxes.first().focus();
    await page.keyboard.type('129');
    expect(await shown()).toBe('1|2|9|||');
    await page.keyboard.press('Backspace');
    expect(await shown()).toBe('1|2||||');
    await page.keyboard.type('4');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.type('3');
    expect(await shown()).toBe('1|2|3|||');
    await paste(boxes.nth(2), '٩٩٩ ٩٩٩');
    expect([await shown(), await page.locator('[data-test="code"]').textContent()]).toEqual(['9|9|9|9|9|9', '999999']);
    expect([await boxes.first().getAttribute('aria-invalid'), await description(page.getByRole('group'))]).toEqual(['true', w.wrongCode]);
    await paste(boxes.first(), '١٢٣٤٥٦');
    expect([await page.locator('[data-test="code"]').textContent(), await boxes.first().getAttribute('aria-invalid')]).toEqual(['123456', null]);
    expect(await boxes.first().getAttribute('autocomplete')).toBe('one-time-code');
    await page.close();
  });

  test('files: refused with a reason, sent, repeated after a failure, stopped and removed', async () => {
    const page = await open(lang, 'secrets');
    const input = page.getByLabel(w.files);
    const file = (name: string, mimeType: string, size = 2000) => ({ name, mimeType, buffer: Buffer.alloc(size) });
    const row = (name: string) => page.locator('.lz-files > li', { hasText: name });
    await input.setInputFiles([file('فاتورة 12.pdf', 'application/pdf'), file('tool.exe', 'application/x-msdownload'), file('photo.png', 'image/png', 1_100_000), file('fail.pdf', 'application/pdf'), file('slow.pdf', 'application/pdf')]);
    expect(await row('tool.exe').locator('.lz-field-error').textContent()).toBe(w.type);
    expect((await row('photo.png').locator('.lz-field-error').textContent())?.replaceAll('\u00A0', ' ')).toBe(w.big);
    await row('فاتورة 12.pdf').getByText(w.done).waitFor();
    await row('fail.pdf').getByText(w.lost).waitFor();
    await row('fail.pdf').getByRole('button', { name: w.again }).click();
    await row('fail.pdf').getByText(w.done).waitFor();
    expect(await row('slow.pdf').getByRole('progressbar').getAttribute('value')).toBe('50');
    await row('slow.pdf').getByRole('button', { name: w.stop }).click();
    expect(await row('slow.pdf').count()).toBe(0);
    await row('tool.exe').getByRole('button', { name: w.remove }).press('Delete');
    expect([await page.locator('.lz-files > li').count(), await input.evaluate(e => e === document.activeElement)]).toEqual([3, true]);
    await page.close();
  });
});

test('a dropped file is taken, and the field edge has a contrast of at least 3:1 in every theme', async () => {
  const page = await open('ar', 'secrets');
  await page.locator('.lz-drop').evaluate(e => {
    const dataTransfer = new DataTransfer();
    dataTransfer.items.add(new File(['x'], 'dropped.pdf', { type: 'application/pdf' }));
    e.dispatchEvent(new DragEvent('drop', { dataTransfer, bubbles: true, cancelable: true }));
  });
  expect(await page.locator('.lz-files bdi').first().textContent()).toBe('dropped.pdf');
  const weak = await page.evaluate(() => {
    const canvas = new OffscreenCanvas(1, 1).getContext('2d', { willReadFrequently: true })!;
    const light = (color: string, under: string) => {
      for (const c of [under, color]) { canvas.fillStyle = c; canvas.fillRect(0, 0, 1, 1); }
      const [r, g, b] = [...canvas.getImageData(0, 0, 1, 1).data].map(v => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as [number, number, number, number];
      return 0.2126 * r + 0.7152 * g + 0.0722 * b;
    };
    const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const found: string[] = [];
    const field = document.querySelector('.lz-code-boxes input')!;
    for (const theme of ['haly', 'haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark', 'contrast']) {
      document.documentElement.dataset['lzTheme'] = theme;
      field.getAnimations().forEach(a => a.finish());
      const [style, body] = [getComputedStyle(field), getComputedStyle(document.body).backgroundColor];
      const edge = light(style.borderTopColor, body);
      for (const [name, color] of [['bg-page', body], ['bg-field', style.backgroundColor]] as const) {
        const r = ratio(edge, light(color, body));
        if (r < 3) found.push(`${theme}: border-control on ${name}`);
      }
    }
    return found;
  });
  /* The locked colors of Azure Classic are weak here. That is on record and allowed nowhere else. */
  const known = JSON.parse(fs.readFileSync(path.join(ROOT, 'tests/tokens/known-weak-pairs.json'), 'utf8')) as Record<string, string[]>;
  const recorded = Object.entries(known).flatMap(([theme, pairs]) => pairs.map(pair => `${theme}: ${pair}`));
  expect(weak.filter(pair => !recorded.includes(pair))).toEqual([]);
  await page.close();
});
