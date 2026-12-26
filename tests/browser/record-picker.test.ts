import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* Choosing records from a long list on the server (IM-04.1): LZ-SEL-10. */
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
  ar: { title: 'اختيار أشخاص للدور', one: 'اختيار المسؤول', find: 'خالد', findOther: 'huda', names: ['سارة الأحمد', 'منى الحربي', 'سارة الشامي'], blocked: 'خالد العلي, في هذا الدور من قبل', all: 'اختيار كل ما في الصفحة', choose: 'اختيار', after: 'الصفحة التالية', before: 'الصفحة السابقة', chosen: 'المختار', place: '1 إلى 10 من 35', last: '31 إلى 35 من 35', count: 'عدد المختار: 2', remove: 'إزالة سارة الأحمد', nothing: 'لا توجد نتائج', failed: 'تعذّر تحميل القائمة', again: 'إعادة المحاولة', needOne: 'اختر سجلًا أولًا.' },
  en: { title: 'Choose people for the role', one: 'Choose the owner', find: 'Khaled', findOther: 'huda', names: ['Sara Alahmad', 'Mona Alharbi', 'Sara Alshami'], blocked: 'Khaled Alali, Already in this role', all: 'Choose all on this page', choose: 'Choose', after: 'Next page', before: 'Previous page', chosen: 'Chosen', place: '1 to 10 of 35', last: '31 to 35 of 35', count: 'Chosen: 2', remove: 'Remove Sara Alahmad', nothing: 'No results', failed: 'The list could not be loaded', again: 'Try again', needOne: 'Choose a record first.' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = async (name = 'record-picker', title: string = w.title, width = 1200) => {
    const page = await openExample(browser, server, name, lang, { viewport: { width, height: 900 } });
    await page.getByRole('button', { name: title }).click();
    await page.getByRole('row').nth(1).waitFor();
    return page;
  };
  const box = (page: Page, name: string) => page.getByRole('checkbox', { name, exact: true });
  const tags = (page: Page) => page.getByRole('list', { name: w.chosen }).locator('.lz-tag bdi').allTextContents();
  const find = async (page: Page, text: string, rows: number) => {
    await page.getByRole('searchbox').fill(text);
    await page.waitForFunction(count => document.querySelectorAll('.lz-picker-rows tbody tr').length === count, rows);
  };
  const place = (page: Page, text: string) => page.waitForFunction(wanted => document.querySelector('.lz-picker-pages output')?.textContent.replace(/\u200E/g, '') === wanted, text);

  test('what is chosen survives another search and another page, and can be taken back', async () => {
    const page = await open();
    await place(page, w.place);
    await box(page, w.names[0]).check();
    await find(page, w.findOther, 5);
    await page.getByRole('row').nth(1).getByRole('cell').nth(1).click();
    expect(await tags(page)).toHaveLength(2);
    await page.locator('output.lz-sr').getByText(w.count).waitFor({ state: 'attached' });
    await find(page, '', 10);
    for (let turn = 0; turn < 3; turn++) await page.getByRole('button', { name: w.after }).click();
    await place(page, w.last);
    expect(await page.getByRole('button', { name: w.after }).getAttribute('aria-disabled')).toBe('true');
    expect(await tags(page)).toHaveLength(2);
    await page.getByRole('button', { name: w.remove }).click();
    await page.getByRole('row').nth(1).getByRole('checkbox').check();
    await page.locator('.lz-dialog-foot').getByRole('button').first().click();
    expect(await page.locator('[data-chosen]').getAttribute('data-chosen')).toBe('7 31');
    expect(await page.getByRole('dialog').count()).toBe(0);
    await page.close();
  });

  test('a record that cannot be chosen says why, also when the whole page is chosen', async () => {
    const page = await open();
    expect(await box(page, w.blocked).isDisabled()).toBe(true);
    await box(page, w.all).check();
    expect(await tags(page)).toHaveLength(9);
    expect(await box(page, w.blocked).isChecked()).toBe(false);
    await box(page, w.all).uncheck();
    expect(await page.getByRole('list', { name: w.chosen }).count()).toBe(0);
    await page.locator('.lz-dialog-foot').getByRole('button').first().press('Enter');
    await page.locator('output.lz-sr').getByText(w.needOne).waitFor({ state: 'attached' });
    expect(await page.getByRole('dialog').count()).toBe(1);
    await page.close();
  });

  test('the Tab key enters the rows once, and arrow keys go from row to row', async () => {
    const page = await open();
    const here = () => page.evaluate(() => document.activeElement!.getAttribute('aria-label'));
    await box(page, w.all).focus();
    await page.keyboard.press('Tab');
    expect(await here()).toBe(w.names[0]);
    /* The one that cannot be chosen is passed. */
    await page.keyboard.press('ArrowDown');
    expect(await here()).not.toContain(w.blocked);
    await page.keyboard.press('Space');
    expect(await tags(page)).toHaveLength(1);
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    expect(await box(page, (await tags(page))[0]!).evaluate(element => element === document.activeElement)).toBe(true);
    await page.close();
  });

  test('Enter in the search searches, nothing found is said, and a failed list can be loaded again', async () => {
    const page = await open();
    const search = page.getByRole('searchbox');
    await search.fill('zzz');
    await search.press('Enter');
    await page.getByRole('heading', { name: w.nothing }).waitFor();
    expect(await page.getByRole('dialog').count()).toBe(1);
    await search.fill('offline');
    await page.getByText(w.failed).waitFor();
    await page.getByRole('button', { name: w.again }).click();
    await place(page, w.place);
    await page.close();
  });

  test('one record only, and nothing is wider than a small phone', async () => {
    const page = await open('record-picker-one', w.one, 320);
    const one = page.getByRole('radio');
    await one.first().check();
    await page.getByRole('radio', { disabled: false }).nth(1).check();
    expect(await page.locator('.lz-picker-rows :checked').count()).toBe(1);
    expect(await page.evaluate(() => [document.documentElement.scrollWidth <= 320, document.querySelector('.lz-dialog-body')!.scrollWidth <= document.querySelector('.lz-dialog-body')!.clientWidth])).toEqual([true, true]);
    await page.locator('.lz-dialog-foot').getByRole('button').first().click();
    expect(await page.locator('[data-chosen]').getAttribute('data-chosen')).toBe('3');
    await page.close();
  });

  /* CX-06. */
  const more = lang === 'ar'
    ? { open: 'اختيار منتجات', codes: 'لصق رموز', paste: 'الرموز', find: 'البحث عن الرموز', stopped: 'توقف البحث قبل أن يكتمل', on: 'متابعة', added: 'أُضيف إلى المختار: 4,992', unknown: 'غير معروف: 2', refused: 'لا يمكن اختياره: 1', twice: 'مكرر: 1', chosen: 'المختار', remove: 'إزالة منتج 3', removeAll: 'إزالة الكل', none: 'لم يُختر شيء بعد', rule: 'بشرط', add: 'إضافة شرط', fits: 'ينطبق الآن على: ', fill: 'أكمل هذا الشرط أو احذفه.', price: 'السعر: الكل', apply: 'تطبيق', value: 'القيمة', comparison: 'المقارنة', condition: 'الشرط 1' }
    : { open: 'Choose products', codes: 'Paste codes', paste: 'Codes', find: 'Find the codes', stopped: 'The search stopped before the end', on: 'Go on', added: 'Added to the chosen: 4,992', unknown: 'Unknown: 2', refused: 'Cannot be chosen: 1', twice: 'Twice: 1', chosen: 'Chosen', remove: 'Remove Product 3', removeAll: 'Remove all', none: 'Nothing chosen yet', rule: 'By condition', add: 'Add a condition', fits: 'Fits now: ', fill: 'Complete this condition or delete it.', price: 'Price: All', apply: 'Apply', value: 'Value', comparison: 'Comparison', condition: 'Condition 1' };
  const answerOf = (page: Page) => page.locator('[data-answer]').getAttribute('data-answer').then(text => JSON.parse(text!) as { count: number; rule: { rules: unknown[] } | null });
  const confirm = (page: Page) => page.locator('.lz-dialog-foot').getByRole('button').first().click();

  test('5,000 pasted codes are found in parts, and each one that is not chosen says why', async () => {
    const page = await open('record-picker-codes', more.open);
    await page.getByRole('tab', { name: more.codes }).click();
    /* With a zero at the start, some in Arabic digits, one twice, one of a hidden product and one of nothing. */
    const codes = [...Array.from({ length: 4995 }, (_, at) => String(at + 1).padStart(6, '0')), 'nothing'].map((one, at) => (at % 2 ? one : one.replaceAll(/\d/g, digit => String.fromCharCode(0x660 + Number(digit)))));
    /* It is not frozen until the last code: each part of the search reaches the page. A time, or a count of drawn frames, would only measure how busy this machine is. */
    await page.evaluate(() => {
      const seen = new Set<string>();
      (globalThis as unknown as { seen: Set<string> }).seen = seen;
      const look = () => {
        const now = document.querySelector('dialog [role=progressbar], dialog progress');
        if (now) seen.add(now.getAttribute('aria-valuenow') ?? String((now as HTMLProgressElement).value));
      };
      new MutationObserver(look).observe(document.body, { subtree: true, childList: true, attributes: true });
    });
    /* As a paste does it, at once. `fill` types line after line and takes half a minute. */
    await page.getByRole('textbox', { name: more.paste }).evaluate((area: HTMLTextAreaElement, text) => {
      Object.getOwnPropertyDescriptor(HTMLTextAreaElement.prototype, 'value')!.set!.call(area, text);
      area.dispatchEvent(new InputEvent('input', { bubbles: true, inputType: 'insertFromPaste' }));
    }, [...codes, ' 000009 '].join('\n'));
    await page.getByRole('button', { name: more.find }).click();
    await page.getByText(more.stopped).waitFor();
    await page.getByRole('button', { name: more.on }).click();
    await page.locator('.lz-picker p strong').getByText(more.added).waitFor();
    for (const [title, code] of [[more.unknown, '000007\nnothing'], [more.refused, '000005'], [more.twice, '000009']] as const) expect(await page.getByRole('region', { name: title }).locator('pre').textContent()).toBe(code);
    expect(await page.evaluate(() => (globalThis as unknown as { seen: Set<string> }).seen.size)).toBeGreaterThan(3);
    await page.getByRole('tab').first().click();
    expect(await page.getByRole('tab', { name: more.chosen }).textContent()).toContain('4,993');
    await confirm(page);
    expect((await answerOf(page)).count).toBe(4993);
    await page.close();
  });

  test('all that is chosen can be looked through and taken away with the keyboard', async () => {
    const page = await open('record-picker-codes', more.open);
    await page.getByRole('row').nth(1).getByRole('checkbox').check();
    await page.getByRole('tab', { name: more.chosen }).focus();
    await page.keyboard.press('Enter');
    const remove = page.getByRole('tabpanel').getByRole('button', { name: more.remove });
    await remove.press('Enter');
    await remove.waitFor({ state: 'detached' });
    await page.waitForFunction(() => document.activeElement?.closest('td') !== null);
    await page.getByRole('tabpanel').getByRole('button', { name: more.removeAll }).click();
    await page.getByRole('heading', { name: more.none }).waitFor();
    expect(await page.evaluate(() => document.activeElement?.closest('[role=dialog], dialog') !== null)).toBe(true);
    await page.close();
  });

  test('conditions are an answer of their own, and an unfinished one is not sent', async () => {
    const page = await open('record-picker-codes', more.open);
    await page.getByRole('tab', { name: more.rule }).click();
    await page.getByRole('button', { name: more.add }).click();
    await page.getByRole('tab').first().click();
    await confirm(page);
    await page.getByText(more.fill).waitFor();
    expect(await page.getByRole('dialog').count()).toBe(1);
    const row = page.getByRole('group', { name: more.condition });
    await row.getByRole('combobox').first().selectOption('Price');
    await row.getByRole('combobox').nth(1).selectOption('atLeast');
    await row.getByRole('textbox').fill('800');
    await page.locator('output').getByText(more.fits).waitFor();
    await confirm(page);
    expect(await answerOf(page)).toEqual({ count: 1, rule: { match: 'all', rules: [{ field: 'Price', operator: 'atLeast', value: 800 }] } });
    await page.close();
  });

  test('a filter above the list asks the server, and Enter in it does not close the dialog', async () => {
    const page = await open('record-picker-codes', more.open, 320);
    await page.getByRole('button', { name: more.price }).click();
    const panel = page.getByRole('dialog').last();
    await panel.getByRole('combobox', { name: more.comparison }).selectOption('atLeast');
    await panel.getByRole('textbox', { name: more.value }).fill('800');
    await panel.getByRole('textbox', { name: more.value }).press('Enter');
    await page.waitForFunction(() => document.querySelector('[data-asked]')?.getAttribute('data-asked')?.includes('atLeast'));
    await page.waitForFunction(() => [...document.querySelectorAll('[role=tabpanel]:not([hidden]) .lz-picker-rows tbody td:last-child')].every(cell => Number(cell.textContent) >= 800));
    expect(await page.getByRole('dialog').count()).toBe(1);
    expect(await page.evaluate(() => document.querySelector('.lz-dialog-body')!.scrollWidth <= document.querySelector('.lz-dialog-body')!.clientWidth)).toBe(true);
    await page.close();
  });
});
