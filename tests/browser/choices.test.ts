import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-02.3. Check boxes, radio buttons, switches and lists, with a keyboard and a pointer. */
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
const open = (lang: Lang, name = 'choices', options: BrowserContextOptions = {}) => openExample(browser, server, name, lang, options);
const chosen = async (page: Page) => JSON.parse((await page.locator('[data-test="choices"]').textContent()) ?? '') as unknown[];
const options = (page: Page) => page.getByRole('option').allTextContents();
/** The text of the option that the field points to. */
const active = (page: Page) => page.evaluate(() => document.getElementById(document.activeElement?.getAttribute('aria-activedescendant') ?? '')?.textContent ?? null);
const words = {
  ar: { activeBox: 'نشط', all: 'تحديد الكل', tuesday: 'الثلاثاء', kind: 'نوع العميل', person: 'فرد', company: 'شركة', state: 'جهة حكومية', every: 'كل النتائج', status: 'الحالة', notices: 'الإشعارات', backup: 'النسخ الاحتياطي', denied: 'لا تملك صلاحية إيقاف النسخ.', customer: 'العميل', cities: 'المدن', product: /^المنتج/, clear: 'مسح', add: 'إضافة عميل', none: 'لا توجد نتائج', count: 'عدد النتائج: 1', failed: 'تعذر التحميل. غيّر البحث أو حاول مرة أخرى.', first: 'هذه أول 100 نتيجة. اكتب كلمة أخرى للتضييق.', remove: 'إزالة ', ahmed: 'أحمد سعيد', school: 'مدرسة النور', road: 'على الطريق للنقل', cooling: 'مؤسسة الرياض للتكييف', riyadh: 'الرياض', jeddah: 'جدة', seven: 'منتج 7', two: 'منتج 299' },
  en: { activeBox: 'Active', all: 'Select all', tuesday: 'Tuesday', kind: 'Customer type', person: 'Person', company: 'Company', state: 'Public body', every: 'All results', status: 'Status', notices: 'Notices', backup: 'Backup', denied: 'You may not turn off the backup.', customer: 'Customer', cities: 'Cities', product: /^Product/, clear: 'Clear', add: 'Add customer', none: 'No results', count: 'Results: 1', failed: 'Loading failed. Change the search or try again.', first: 'These are the first 100 results. Type another word to narrow them.', remove: 'Remove ', ahmed: 'Ahmed Saeed', school: 'Al Noor School', road: 'On The Road Transport', cooling: 'Riyadh Cooling', riyadh: 'Riyadh', jeddah: 'Jeddah', seven: 'Product 7', two: 'Product 299' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];

  test('the whole row of a check box can be pressed and is at least 24 pixels high, 44 on touch', async () => {
    const page = await open(lang);
    const box = page.getByRole('checkbox', { name: w.activeBox, exact: true });
    await page.getByText(w.activeBox, { exact: true }).click();
    expect(await box.isChecked()).toBe(false);
    await box.press('Space');
    expect(await box.isChecked()).toBe(true);
    const lowest = (p: Page) => p.locator('.lz-check').evaluateAll(all => Math.min(...all.map(e => e.getBoundingClientRect().height)));
    expect(await lowest(page)).toBeGreaterThanOrEqual(24);
    await page.close();
    const phone = await open(lang, 'choices', { hasTouch: true, isMobile: true, viewport: { width: 390, height: 800 } });
    expect(await lowest(phone)).toBeGreaterThanOrEqual(44);
    await phone.close();
  });

  test('select all is mixed while some are on, and leaves disabled ones alone', async () => {
    const page = await open(lang);
    const all = page.getByRole('checkbox', { name: w.all });
    const isMixed = () => all.evaluate(e => (e as HTMLInputElement).indeterminate);
    expect([await isMixed(), await all.isChecked()]).toEqual([true, false]);
    await all.click();
    expect([await isMixed(), await all.isChecked(), (await chosen(page))[0]]).toEqual([false, true, ['sun', 'mon', 'tue']]);
    await page.getByRole('checkbox', { name: w.tuesday }).click();
    expect([await isMixed(), (await chosen(page))[0]]).toEqual([true, ['sun', 'mon']]);
    await all.click();
    await all.click();
    expect([await isMixed(), await all.isChecked(), (await chosen(page))[0]]).toEqual([false, false, []]);
    await page.close();
  });

  test('radio buttons are one stop, and Left and Right follow the screen', async () => {
    const page = await open(lang);
    const group = page.getByRole('group', { name: w.kind });
    const [person, company, state] = [w.person, w.company, w.state].map(name => group.getByRole('radio', { name })) as [ReturnType<Page['locator']>, ReturnType<Page['locator']>, ReturnType<Page['locator']>];
    const x = async (radio: ReturnType<Page['locator']>) => (await radio.boundingBox())!.x;
    await company.focus();
    /* the disabled one between them is skipped */
    const isRight = (await x(state)) > (await x(company));
    await page.keyboard.press(isRight ? 'ArrowRight' : 'ArrowLeft');
    expect([await state.isChecked(), (await chosen(page))[1]]).toEqual([true, 'state']);
    await page.keyboard.press(isRight ? 'ArrowLeft' : 'ArrowRight');
    expect(await company.isChecked()).toBe(true);
    await page.keyboard.press('ArrowUp');
    expect(await person.isChecked()).toBe(true);
    await page.keyboard.press('Tab');
    expect(await group.evaluate(e => e.contains(document.activeElement))).toBe(false);
    await page.close();
  });

  test('a chosen card has a mark as well as a color', async () => {
    const page = await open(lang);
    const card = page.getByRole('radio', { name: w.every });
    await page.getByText(w.every, { exact: true }).click();
    expect([await card.isChecked(), await card.evaluate(e => getComputedStyle(e, '::after').content)]).toEqual([true, '""']);
    await page.close();
  });

  test('a long value does not widen the select, and an empty choice is null', async () => {
    const page = await open(lang);
    const status = page.getByRole('combobox', { name: w.status });
    const width = () => status.evaluate(e => e.getBoundingClientRect().width);
    const before = await width();
    await status.selectOption('long');
    expect([await width(), (await chosen(page))[3]]).toEqual([before, 'long']);
    await status.selectOption('');
    expect((await chosen(page))[3]).toBe(null);
    await page.close();
  });

  test('a switch waits for saving and goes back when saving fails', async () => {
    const page = await open(lang);
    /* The clock of the page stands still, so the saving lasts until the test has looked at it. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    const notices = page.getByRole('switch', { name: w.notices });
    await notices.click();
    expect([await notices.isChecked(), await notices.getAttribute('aria-busy')]).toEqual([true, 'true']);
    await page.clock.runFor(200);
    await page.locator('.lz-switch[aria-busy]').waitFor({ state: 'detached' });
    expect(await notices.isChecked()).toBe(true);
    const backup = page.getByRole('switch', { name: w.backup });
    await backup.press('Space');
    expect(await backup.isChecked()).toBe(false);
    await page.clock.runFor(200);
    await page.getByText(w.denied).waitFor();
    expect([await backup.isChecked(), await page.getByRole('status').filter({ hasText: w.denied }).count()]).toEqual([true, 1]);
    await page.close();
  });

  test('Arabic letter variants and both languages find the same customer', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.customer });
    const cases = [['احمد', w.ahmed], ['مدرسه', w.school], ['علي', w.road], ['Ahmed', w.ahmed], ['c-1005', w.cooling], ['١٠٠٥', w.cooling]] as const;
    for (const [typed, name] of cases) {
      await field.fill(typed);
      expect([typed, (await options(page)).length, (await options(page))[0]?.startsWith(name)]).toEqual([typed, 1, true]);
    }
    expect(await page.getByRole('status').filter({ hasText: w.count }).count()).toBe(1);
    await field.fill('zzz');
    expect([await options(page), await page.locator('.lz-pop-list p').textContent(), await field.getAttribute('aria-controls')]).toEqual([[], w.none, null]);
    await page.close();
  });

  test('a list works with the keyboard alone', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.customer });
    await field.focus();
    expect(await field.getAttribute('aria-expanded')).toBe('false');
    await page.keyboard.press('ArrowDown');
    expect([await field.getAttribute('aria-expanded'), (await options(page)).length, await active(page)]).toEqual(['true', 5, null]);
    await page.keyboard.press('ArrowUp');
    expect(await active(page)).toContain(w.cooling);
    /* the fourth one is disabled */
    await page.keyboard.press('ArrowUp');
    expect(await active(page)).toContain(w.road);
    await page.keyboard.press('Escape');
    expect([await field.getAttribute('aria-expanded'), (await chosen(page))[0]]).toEqual(['false', null]);
    await field.pressSequentially('1002');
    expect(await active(page)).toContain(w.school);
    await page.keyboard.press('Enter');
    expect([await field.inputValue(), (await chosen(page))[0], await field.getAttribute('aria-expanded')]).toEqual([w.school, 'c2', 'false']);
    /* what was typed and not chosen is not kept */
    await field.pressSequentially('xx');
    await field.blur();
    expect([await field.inputValue(), (await chosen(page))[0]]).toEqual([w.school, 'c2']);
    await page.getByRole('button', { name: w.clear }).click();
    expect([await field.inputValue(), (await chosen(page))[0], await field.evaluate(e => e === document.activeElement)]).toEqual(['', null, true]);
    await page.close();
  });

  test('a press outside closes the list, a press on an option chooses it', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.customer });
    await field.click();
    await page.getByRole('heading').click();
    expect(await page.getByRole('listbox').count()).toBe(0);
    await field.click();
    const [list, box] = [await page.locator('.lz-pop-list').boundingBox(), await page.locator('.lz-combo').first().boundingBox()];
    expect([Math.round(list!.x), list!.width >= Math.floor(box!.width)]).toEqual([Math.round(box!.x), true]);
    await page.getByRole('option').first().click();
    expect([(await chosen(page))[0], await field.inputValue(), await field.evaluate(e => e === document.activeElement)]).toEqual(['c1', w.ahmed, true]);
    await page.close();
  });

  test('a missing customer is added, chosen, and the focus returns', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.customer });
    await field.fill('Haly');
    await page.getByRole('button', { name: w.add }).click();
    await page.waitForFunction(() => document.querySelector('[data-test="choices"]')?.textContent?.includes('c9'));
    expect([await field.inputValue(), await field.evaluate(e => e === document.activeElement)]).toEqual(['Haly', true]);
    await page.close();
  });

  test('several cities: tags, a count, and Backspace', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.cities });
    await field.click();
    for (let i = 1; i < 6; i++) await page.getByRole('option').nth(i).click();
    expect([((await chosen(page))[1] as string[]).length, await page.locator('.lz-tag').count(), await page.locator('.lz-tags > .lz-muted').textContent()]).toEqual([6, 3, lang === 'ar' ? 'و3 غيرها' : 'and 3 more']);
    expect(await page.getByRole('option', { selected: true }).count()).toBe(6);
    await field.press('Backspace');
    expect(((await chosen(page))[1] as string[]).at(-1)).toBe('Dammam');
    await page.getByRole('option').nth(0).click();
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: w.remove + w.jeddah }).click();
    expect([(await chosen(page))[1], await field.evaluate(e => e === document.activeElement)]).toEqual([['Makkah', 'Madinah', 'Dammam'], true]);
    await page.close();
  });

  test('a service: the chosen text, loading, a failure, and too many results', async () => {
    const page = await open(lang, 'searching');
    const field = page.getByRole('combobox', { name: w.product });
    expect(await field.inputValue()).toBe(w.seven);
    await field.click();
    await page.getByText(w.first).first().waitFor();
    expect((await options(page)).length).toBe(100);
    await field.fill('fail');
    await page.locator('.lz-pop-list').getByText(w.failed).waitFor();
    await field.fill('299');
    await page.getByRole('option').waitFor();
    await page.keyboard.press('Enter');
    expect([await field.inputValue(), (await chosen(page))[2]]).toEqual([w.two, 'p299']);
    await page.close();
  });
});
