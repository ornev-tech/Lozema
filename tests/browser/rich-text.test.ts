import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-04.3, fourth part: formatted text. What is saved is simple HTML, and nothing that could run gets into it. */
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
  ar: { name: 'وصف المنتج', first: 'كرسي', other: 'Chair (2026)', tools: 'تنسيق النص', bold: 'عريض', style: 'نوع الفقرة', title: 'عنوان', bullets: 'قائمة نقطية', rtl: 'الفقرة من اليمين إلى اليسار', ltr: 'الفقرة من اليسار إلى اليمين', undo: 'تراجع', link: 'رابط', address: 'عنوان الرابط', saveLink: 'حفظ الرابط', removeLink: 'إزالة الرابط', badLink: 'اكتب عنوان موقع أو بريدًا إلكترونيًا.', table: 'جدول', addTable: 'إدراج جدول', removeRow: 'حذف الصف', removeTable: 'حذف الجدول', save: 'حفظ', needed: 'اكتب وصفًا.', another: 'سجل آخر', anotherText: 'نص آخر', saved: 'الوصف المحفوظ', own: 'rtl', next: 'ArrowLeft' },
  en: { name: 'Description of the product', first: 'Chair', other: 'كرسي (2026)', tools: 'Formatting', bold: 'Bold', style: 'Kind of paragraph', title: 'Title', bullets: 'List', rtl: 'Paragraph from right to left', ltr: 'Paragraph from left to right', undo: 'Undo', link: 'Link', address: 'Address of the link', saveLink: 'Save the link', removeLink: 'Remove the link', badLink: 'Write the address of a website or an email address.', table: 'Table', addTable: 'Insert a table', removeRow: 'Delete the row', removeTable: 'Delete the table', save: 'Save', needed: 'Write a description.', another: 'Another record', anotherText: 'Another text', saved: 'The saved description', own: 'ltr', next: 'ArrowRight' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = async (name = 'rich-text-empty') => {
    const page = await openExample(browser, server, name, lang);
    await page.getByRole('toolbar').waitFor();
    return page;
  };
  /* Playwright writes Arabic so fast in Firefox that letters are lost. With real keys, sent by the driver of Firefox itself, every letter arrives. */
  const write = (page: Page, letters: string) => (engine === 'firefox' ? page.evaluate(all => document.execCommand('insertText', false, all), letters) : page.keyboard.type(letters));
  const text = (page: Page) => page.getByRole('textbox', { name: w.name });
  const saved = (page: Page, html: string) => page.waitForFunction(wanted => document.querySelector<HTMLElement>('[data-text]')!.dataset['text'] === wanted, html);
  const now = (page: Page) => page.locator('[data-text]').getAttribute('data-text');
  const tool = (page: Page, name: string) => page.getByRole('toolbar').getByRole('button', { name, exact: true });

  test('each paragraph follows its first letter until a direction is chosen for it', async () => {
    const page = await open();
    await text(page).click();
    await write(page, w.first);
    await page.keyboard.press('Enter');
    await write(page, w.other);
    await saved(page, `<p dir="auto">${w.first}</p><p dir="auto">${w.other}</p>`);
    const sides = await text(page).locator('p').evaluateAll(all => all.map(one => getComputedStyle(one).direction));
    expect(sides).toEqual(lang === 'ar' ? ['rtl', 'ltr'] : ['ltr', 'rtl']);
    await tool(page, w[w.own]).click();
    await saved(page, `<p dir="auto">${w.first}</p><p dir="${w.own}">${w.other}</p>`);
    expect(await tool(page, w[w.own]).getAttribute('aria-pressed')).toBe('true');
    await tool(page, w[w.own]).click();
    await saved(page, `<p dir="auto">${w.first}</p><p dir="auto">${w.other}</p>`);
    /* The joined letters of Arabic stay joined. */
    expect(await text(page).evaluate(element => getComputedStyle(element).fontVariantLigatures)).toBe('normal');
    await page.close();
  });

  test('bold, titles and lists, also from the keyboard, and undo', async () => {
    const page = await open();
    await text(page).click();
    await page.keyboard.press('Control+b');
    await write(page, w.first);
    await saved(page, `<p dir="auto"><strong>${w.first}</strong></p>`);
    await page.keyboard.press('Alt+F10');
    expect(await page.getByLabel(w.style).evaluate(element => element === document.activeElement)).toBe(true);
    await page.getByLabel(w.style).selectOption({ label: w.title });
    await saved(page, `<h2 dir="auto"><strong>${w.first}</strong></h2>`);
    /* What happens within half a second is undone together. */
    await page.waitForTimeout(700);
    await tool(page, w.bullets).click();
    expect(await now(page)).toContain(`<ul dir="${w.own}"><li><p dir="auto">`);
    await tool(page, w.undo).click();
    await saved(page, `<h2 dir="auto"><strong>${w.first}</strong></h2>`);
    await page.close();
  });

  test('a link is checked, changed and removed', async () => {
    const page = await open();
    await text(page).click();
    await write(page, w.first);
    await page.keyboard.press('Control+a');
    await tool(page, w.link).click();
    await page.getByLabel(w.address).fill('javascript:alert(1)');
    await page.getByRole('button', { name: w.saveLink }).click();
    await page.getByText(w.badLink).waitFor();
    await page.getByLabel(w.address).fill('example.com');
    await page.keyboard.press('Enter');
    await saved(page, `<p dir="auto"><a target="_blank" rel="noopener noreferrer nofollow" href="https://example.com">${w.first}</a></p>`);
    expect(await text(page).evaluate(element => element === document.activeElement)).toBe(true);
    await tool(page, w.link).click();
    expect(await page.getByLabel(w.address).inputValue()).toBe('https://example.com');
    await page.getByRole('button', { name: w.removeLink }).click();
    await saved(page, `<p dir="auto">${w.first}</p>`);
    await page.close();
  });

  test('a table is inserted, changed and removed', async () => {
    const page = await open();
    const table = async (item: string) => {
      await tool(page, w.table).click();
      await page.getByRole('menuitem', { name: item }).click();
    };
    await text(page).click();
    await table(w.addTable);
    expect(await text(page).locator('tr').count()).toBe(3);
    await write(page, 'A');
    await page.keyboard.press('Tab');
    await write(page, 'B');
    expect(await text(page).locator('th').allTextContents()).toEqual(['A', 'B', '']);
    expect(await now(page)).not.toMatch(/style|colgroup/);
    await table(w.removeRow);
    expect(await text(page).locator('tr').count()).toBe(2);
    await table(w.removeTable);
    await saved(page, '');
    await page.close();
  });

  test('a list and a table stand on the side of their own text, whatever the page is, and opening a text does not change it', async () => {
    const page = await open('rich-text');
    const html = (await now(page))!;
    expect(html).toContain('<ul><li><p>');
    const sides = () => page.locator('.lz-rich-text :is(ul, table)').evaluateAll(all => all.map(one => getComputedStyle(one).direction));
    expect(await sides()).toEqual(Array.from({ length: 4 }, () => w.own));
    await page.close();
    const empty = await open();
    await text(empty).evaluate(element => {
      const data = new DataTransfer();
      data.setData('text/html', '<ul><li><p>(1) شحن</p></li><li><p>x</p></li></ul><p>-</p><ol><li><p>2. Shipping</p></li><li><p>ش</p></li></ol>');
      /* Firefox leaves the data out of an event that is made here. */
      element.dispatchEvent(Object.defineProperty(new ClipboardEvent('paste', { bubbles: true, cancelable: true }), 'clipboardData', { value: data }));
    });
    await empty.waitForFunction(() => document.querySelector<HTMLElement>('[data-text]')!.dataset['text'] !== '');
    expect(await now(empty)).toMatch(/^<ul dir="rtl">.*<ol dir="ltr">/);
    await empty.close();
  });

  test('nothing that could run is pasted or shown', async () => {
    const page = await open();
    await text(page).click();
    await text(page).evaluate(element => {
      const data = new DataTransfer();
      data.setData('text/html', '<h1 style="color:red" onclick="x()">Title</h1><script>window.bad=1</script><p class="MsoNormal">One <b>two</b><img src="x" onerror="window.bad=1"></p><p><a href="javascript:window.bad=1">three</a></p><iframe src="https://example.com"></iframe>');
      /* Firefox leaves the data out of an event that is made here. */
      element.dispatchEvent(Object.defineProperty(new ClipboardEvent('paste', { bubbles: true, cancelable: true }), 'clipboardData', { value: data }));
    });
    await page.waitForFunction(() => document.querySelector<HTMLElement>('[data-text]')!.dataset['text']!.includes('three'));
    const html = (await now(page))!;
    expect(html).not.toMatch(/script|style|onclick|onerror|class|img|iframe|<a/);
    expect(html).toContain('<strong>two</strong>');
    expect(await page.evaluate(() => 'bad' in window)).toBe(false);
    await page.close();
  });

  test('the name and the error belong to the text, and another record replaces it', async () => {
    const page = await open();
    await page.getByRole('button', { name: w.save, exact: true }).click();
    await page.getByText(w.needed).waitFor();
    await page.waitForFunction(() => document.querySelector('[role="textbox"]')?.getAttribute('aria-invalid') === 'true');
    await page.locator('label', { hasText: w.name }).click();
    expect(await text(page).evaluate(element => element === document.activeElement)).toBe(true);
    await page.getByRole('button', { name: w.another }).click();
    await page.waitForFunction(wanted => document.querySelector('[role="textbox"]')?.textContent === wanted, w.anotherText);
    const shown = page.getByRole('document', { name: w.saved });
    expect(await shown.textContent()).toBe(w.anotherText);
    expect(await shown.getAttribute('contenteditable')).toBe('false');
    await page.close();
  });

  test('the tools are one stop of the Tab key and fit a phone', async () => {
    const page = await open('rich-text');
    await page.setViewportSize({ width: 320, height: 700 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    /* React sets it a moment after the tools are drawn. */
    await page.getByRole('toolbar').locator('[tabindex="0"]').first().waitFor();
    expect(await page.getByRole('toolbar').locator('[tabindex="0"]').count()).toBe(1);
    await tool(page, w.bold).focus();
    await page.keyboard.press(w.next);
    expect(await page.evaluate(() => document.activeElement!.getAttribute('aria-label'))).toBe(lang === 'ar' ? 'مائل' : 'Italic');
    await page.close();
  });
});
