import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-02.1. Buttons and menus with a keyboard and a pointer, in both directions. */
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
const open = (lang: Lang, options: BrowserContextOptions = {}, name = 'actions') => openExample(browser, server, name, lang, options);
const last = (page: Page) => page.locator('[data-test="last"]').textContent();
const focused = (page: Page) => page.evaluate(() => document.activeElement?.textContent?.trim() || document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
const words = {
  ar: { actions: 'إجراءات', edit: 'تعديل', copy: 'نسخ', move: 'نقل إلى', store: 'المخزن الرئيسي', archive: 'أرشفة', remove: 'حذف', row: 'إجراءات الطلب 11077', options: 'خيارات أخرى', saveClose: 'حفظ وإغلاق', refresh: 'تحديث', day: 'يوم', week: 'أسبوع', month: 'شهر', more: 'المزيد', tools: 'أدوات الطلبات', deleted: 'إظهار المحذوف', tip: 'السعر قبل الضريبة', code: 'نسخ الرمز', copied: 'تم النسخ', failed: 'منع المتصفح النسخ. انسخ النص يدويًا.' },
  en: { actions: 'Actions', edit: 'Edit', copy: 'Copy', move: 'Move to', store: 'Main store', archive: 'Archive', remove: 'Delete', row: 'Actions for order 11077', options: 'More options', saveClose: 'Save and close', refresh: 'Refresh', day: 'Day', week: 'Week', month: 'Month', more: 'More', tools: 'Order tools', deleted: 'Show deleted', tip: 'Price before tax', code: 'Copy code', copied: 'Copied', failed: 'The browser blocked copying. Copy the text by hand.' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const [forward, back] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];

  test('a double click sends one request, and the button works again afterwards', async () => {
    const page = await open(lang);
    const save = page.locator('[data-test="save"]');
    /* The clock stands still, so the request runs on however slow the machine is. */
    await page.clock.install();
    await page.clock.pauseAt(Date.now() + 60_000);
    await save.dblclick();
    expect(await page.locator('[data-test="saves"]').textContent()).toBe('1');
    expect([await save.getAttribute('aria-busy'), await save.getAttribute('aria-disabled'), await save.isEnabled()]).toEqual(['true', 'true', false]);
    await page.clock.runFor(5000);
    await page.waitForFunction(() => !document.querySelector('[data-test="save"]')!.hasAttribute('aria-busy'));
    await save.press('Enter');
    expect(await page.locator('[data-test="saves"]').textContent()).toBe('2');
    await page.close();
  });

  test('a menu works with the keyboard alone and gives the focus back', async () => {
    const page = await open(lang);
    const button = page.getByRole('button', { name: w.actions, exact: true });
    await button.focus();
    await page.keyboard.press('ArrowDown');
    expect([await button.getAttribute('aria-expanded'), await focused(page)]).toEqual(['true', `${w.edit}Ctrl E`]);
    await page.keyboard.press('ArrowUp');
    expect(await focused(page)).toBe(w.remove);
    await page.keyboard.press('Home');
    /* Playwright knows no Arabic keys, so the event is sent as a keyboard would. */
    await page.locator(':focus').dispatchEvent('keydown', { key: w.copy[0], bubbles: true });
    expect(await focused(page)).toBe(w.copy);
    await page.keyboard.press('End');
    await page.keyboard.press('Escape');
    expect([await focused(page), await page.getByRole('menu').count()]).toEqual([w.actions, 0]);
    await page.keyboard.press('ArrowUp');
    expect(await focused(page)).toBe(w.remove);
    await page.keyboard.press('Enter');
    expect([await last(page), await focused(page)]).toEqual(['delete', w.actions]);
    await page.keyboard.press('Enter');
    await page.keyboard.press('Tab');
    expect(await page.getByRole('menu').count()).toBe(0);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup'))).toBe('menu');
    expect(await focused(page)).not.toBe(w.actions);
    await page.close();
  });

  test('a submenu opens toward the end of the line, with the arrow that points there', async () => {
    const page = await open(lang);
    await page.getByRole('button', { name: w.actions, exact: true }).click();
    const item = page.getByRole('menuitem', { name: w.move });
    await item.focus();
    await page.keyboard.press(forward);
    expect(await focused(page)).toBe(w.store);
    const [outer, inner] = [await item.boundingBox(), await page.getByRole('menuitem', { name: w.store }).boundingBox()];
    expect(lang === 'ar' ? inner!.x < outer!.x : inner!.x > outer!.x).toBe(true);
    await page.keyboard.press(back);
    expect([await focused(page), await page.getByRole('menu').count()]).toEqual([w.move, 1]);
    await page.keyboard.press(forward);
    await page.keyboard.press('Enter');
    expect([await last(page), await focused(page), await page.getByRole('menu').count()]).toEqual(['main store', w.actions, 0]);
    await page.close();
  });

  test('an unavailable item can be read and does nothing; a press outside closes the menu', async () => {
    const page = await open(lang);
    await page.getByRole('button', { name: w.actions, exact: true }).click();
    await page.getByRole('menuitem', { name: w.archive }).click({ force: true });
    expect([await last(page), await page.getByRole('menu').count()]).toEqual(['', 1]);
    await page.mouse.click(5, 5);
    expect(await page.getByRole('menu').count()).toBe(0);
    await page.close();
  });

  test('row actions name their record, hide what is not allowed and do not open the row', async () => {
    const page = await open(lang);
    await page.getByRole('button', { name: w.row }).click();
    expect(await page.getByRole('menuitem', { name: w.remove }).count()).toBe(0);
    expect(await page.getByRole('separator').count()).toBe(2);
    await page.getByRole('menuitem', { name: w.edit }).click();
    expect(await last(page)).toBe('edit');
    await page.locator('[data-test="row"] td').first().click();
    expect(await last(page)).toBe('row opened');
    await page.close();
  });

  test('the menu of a split button stays in the window at both edges', async () => {
    for (const width of [390, 1000]) {
      const page = await open(lang, { viewport: { width, height: 800 } });
      await page.getByRole('button', { name: w.options }).click();
      const box = (await page.getByRole('menu').boundingBox())!;
      expect(box.x).toBeGreaterThanOrEqual(8);
      expect(box.x + box.width).toBeLessThanOrEqual(width - 8);
      await page.getByRole('menuitem', { name: w.saveClose }).click();
      expect(await last(page)).toBe('save and close');
      await page.close();
    }
  });

  test('a joined group is round only at its outer ends', async () => {
    const page = await open(lang);
    const corners = await page.$eval('.lz-group-joined', group =>
      [...group.querySelectorAll('button')].map(b => {
        const s = getComputedStyle(b);
        return [s.borderTopLeftRadius !== '0px', s.borderTopRightRadius !== '0px'];
      }),
    );
    const ends = [[true, false], [false, false], [false, true]];
    expect(corners).toEqual(lang === 'ar' ? ends.toReversed() : ends);
    await page.close();
  });

  test('segments follow the eye, skip what is off, and are named without text', async () => {
    const page = await open(lang);
    const chosen = () => page.$eval('.lz-seg input:checked', e => (e as HTMLInputElement).value);
    await page.getByRole('radio', { name: w.week }).focus();
    await page.keyboard.press(forward);
    expect(await chosen()).toBe('month');
    await page.keyboard.press(forward);
    expect(await chosen()).toBe('day');
    await page.keyboard.press(back);
    expect(await chosen()).toBe('month');
    expect(await page.locator('.lz-seg').nth(1).getByRole('radio').evaluateAll(all => all.every(r => r.closest('label')!.textContent !== ''))).toBe(true);
    await page.close();
  });

  test('Tab enters a toolbar once and arrows move in it', async () => {
    const page = await open(lang);
    const bar = page.getByRole('toolbar', { name: w.tools });
    expect(await bar.evaluate(e => [...e.querySelectorAll('button')].filter(b => b.tabIndex === 0 && !b.disabled).length)).toBe(1);
    await bar.getByRole('button').first().focus();
    await page.keyboard.press(forward);
    expect(await focused(page)).toBe(w.refresh);
    await page.keyboard.press(back);
    await page.keyboard.press(back);
    expect(await page.evaluate(() => document.activeElement?.getAttribute('aria-haspopup'))).toBe('menu');
    await page.keyboard.press('Tab');
    expect(await bar.evaluate(e => e.contains(document.activeElement))).toBe(false);
    await page.close();
  });

  test('toolbar items without room move into the More menu, and none is lost', async () => {
    const page = await open(lang, { viewport: { width: 390, height: 844 } });
    const bar = page.getByRole('toolbar', { name: w.tools });
    const visible = await bar.locator('.lz-toolbar-items > :not([data-over]) button').allTextContents();
    await bar.getByRole('button', { name: w.more }).click();
    const inMenu = await page.getByRole('menu').locator('[role^="menuitem"]').allTextContents();
    expect(visible.length + inMenu.length).toBe(7);
    expect(inMenu).toContain(w.deleted);
    await page.getByRole('menuitemcheckbox', { name: w.deleted }).click();
    await bar.getByRole('button', { name: w.more }).click();
    expect(await page.getByRole('menuitemcheckbox', { name: w.deleted }).getAttribute('aria-checked')).toBe('false');
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1200, height: 844 });
    await page.waitForFunction(() => !document.querySelector('[role="toolbar"] [data-over]'));
    expect(await bar.getByRole('button', { name: w.more }).count()).toBe(0);
    await page.close();
  });

  test('an explanation comes with the focus and the pointer, stays while read, and leaves with Escape', async () => {
    const page = await open(lang);
    const tip = page.getByRole('tooltip');
    await page.locator('[data-test="tip"]').hover();
    expect(await tip.textContent()).toBe(w.tip);
    expect(await page.locator('[data-test="tip"]').getAttribute('aria-describedby')).toBe(await tip.getAttribute('id'));
    await tip.hover();
    await page.waitForTimeout(250);
    expect(await tip.count()).toBe(1);
    await page.keyboard.press('Escape');
    expect(await tip.count()).toBe(0);
    await page.keyboard.press('Tab');
    await page.locator('[data-test="refresh"]').focus();
    expect(await tip.textContent()).toBe(w.refresh);
    await page.close();
  });

  test('copying keeps the order of the value and says when the browser refuses', async () => {
    const page = await open(lang, { permissions: ['clipboard-read', 'clipboard-write'] });
    /* Safari lets a page read the clipboard only after a question to the person, so there the test looks at what is written. */
    await page.evaluate(() => {
      const write = navigator.clipboard.writeText.bind(navigator.clipboard);
      navigator.clipboard.writeText = value => write(value).then(() => void (document.body.dataset['copied'] = value));
    });
    const copy = page.getByRole('button', { name: w.code });
    await copy.click();
    await page.getByRole('tooltip', { name: w.copied }).or(page.getByRole('tooltip').getByText(w.copied)).waitFor();
    expect(await page.locator('body').getAttribute('data-copied')).toBe('FU-1007');
    if (engine !== 'webkit') expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('FU-1007');
    await page.evaluate(() => {
      navigator.clipboard.writeText = () => Promise.reject(new Error('blocked'));
    });
    await copy.click();
    await page.getByRole('tooltip').getByText(w.failed).waitFor();
    expect(await page.locator('output.lz-sr').textContent()).toBe(w.failed);
    await page.close();
  });

  test('every target is 24px or more, and 44px with a finger', async () => {
    const small = async (options: BrowserContextOptions, least: number) => {
      const page = await open(lang, options);
      const found = await page.$$eval('.lz-btn:not(.lz-btn-sm), .lz-seg, .lz-seg label', (all, min) => all.filter(e => e.checkVisibility({ visibilityProperty: true }) && (e.getBoundingClientRect().height < (e.matches('label') ? 24 : min) || e.getBoundingClientRect().width < 24)).map(e => e.outerHTML.slice(0, 90)), least);
      await page.close();
      return found;
    };
    expect(await small({}, 24)).toEqual([]);
    expect(await small({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }, 44)).toEqual([]);
  });
});

test('on and off differ in shape, not only in color', async () => {
  const page = await open('en');
  const edge = (pressed: string) => page.$eval(`.lz-btn[aria-pressed="${pressed}"]`, e => getComputedStyle(e).borderTopWidth);
  expect([await edge('true'), await edge('false')]).toEqual(['2px', '1px']);
  await page.close();
});
