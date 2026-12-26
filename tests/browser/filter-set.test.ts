import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-04: filters that people choose, include and exclude by. */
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

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async ({ part = 'FilterSet', scene = '', width = 1100 } = {}) => {
    const page = await browser.newPage({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/${part}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    return page;
  };
  const w = { date: t('تاريخ الطلب', 'Order date'), status: t('الحالة', 'Status'), customer: t('العميل', 'Customer'), city: t('المدينة', 'City'), total: t('الإجمالي', 'Total') };
  const namesOf = (page: Page) => page.locator('.lz-filters > fieldset > legend').allTextContents();
  /* Without the hidden marks that keep the direction of a value. */
  const activeOf = async (page: Page) => (await page.locator('.lz-tag-list bdi').allTextContents()).map(text => text.replaceAll(/[\u2068\u2069]/g, ''));
  const choose = (page: Page) => page.getByRole('button', { name: t('اختيار الفلاتر', 'Choose filters') });
  const dialogOf = (page: Page) => page.getByRole('dialog', { name: t('اختيار الفلاتر', 'Choose filters') });

  test('a person shows, hides and orders filters, and a required one stays', async ({ expect: within }) => {
    const page = await open();
    within(await namesOf(page)).toEqual([w.date, w.status, w.customer]);
    await choose(page).click();
    const dialog = dialogOf(page);
    within(await dialog.getByRole('checkbox', { name: w.date }).isDisabled()).toBe(true);
    await dialog.getByRole('checkbox', { name: w.status }).uncheck();
    await dialog.getByRole('checkbox', { name: w.city }).check();
    const earlier = dialog.getByRole('button', { name: t(`نقل ${w.city} إلى الأمام`, `Move ${w.city} earlier`) });
    await earlier.press('Enter');
    await earlier.press('Enter');
    await within.poll(() => earlier.evaluate(button => button === document.activeElement)).toBe(true);
    /* Nothing moves above the list before it is saved. */
    within(await namesOf(page)).toEqual([w.date, w.status, w.customer]);
    await dialog.getByRole('button', { name: t('حفظ', 'Save') }).click();
    await within.poll(() => namesOf(page)).toEqual([w.date, w.city, w.customer]);
    /* The hidden one still filters, and says so. */
    within((await activeOf(page)).at(-1)).toContain(w.status);
    await choose(page).click();
    await dialog.getByRole('button', { name: t('العودة إلى الترتيب المعتاد', 'Back to the usual order') }).click();
    await dialog.getByRole('button', { name: t('حفظ', 'Save') }).click();
    await within.poll(() => namesOf(page)).toEqual([w.date, w.status, w.customer]);
    await page.close();
  });

  test('each active filter goes alone, and the focus stays in the bar', async ({ expect: within }) => {
    const page = await open();
    within(await activeOf(page)).toEqual([t('تاريخ الطلب: آخر 30 يومًا', 'Order date: Last 30 days'), t('الحالة: ليس واحدًا من ملغي', 'Status: is none of Cancelled')]);
    const remove = page.locator('.lz-tag-list button');
    await remove.first().click();
    await within.poll(() => activeOf(page)).toHaveLength(1);
    within(await remove.first().evaluate(button => button === document.activeElement)).toBe(true);
    await page.keyboard.press('Delete');
    await within.poll(() => page.locator('.lz-tag-list').count()).toBe(0);
    await within.poll(() => page.evaluate(() => document.activeElement?.getAttribute('type'))).toBe('search');
    await page.getByText(t('لا توجد فلاتر مطبقة', 'No active filters')).waitFor({ state: 'attached' });
    await page.close();
  });

  test('a condition leaves out, and is read out with the others', async ({ expect: within }) => {
    const page = await open();
    await page.getByRole('button', { name: t('العميل: الكل', 'Customer: All') }).click();
    const panel = page.getByRole('dialog', { name: w.customer });
    await panel.getByRole('combobox', { name: t('المقارنة', 'Comparison') }).selectOption('without');
    await panel.getByRole('button', { name: t('تطبيق', 'Apply') }).click();
    await panel.locator('.lz-field-error').getByText(t('أكمل القيمة.', 'Complete the value.')).waitFor();
    const value = panel.getByRole('textbox', { name: t('القيمة', 'Value') });
    await value.fill('Noor');
    await value.press('Enter');
    await panel.waitFor({ state: 'detached' });
    within((await activeOf(page)).at(-1)).toBe(t('العميل: لا يحتوي على «Noor»', 'Customer: does not contain “Noor”'));
    within(await page.evaluate(() => document.activeElement?.className)).toContain('lz-filter-button');
    await page.locator('output', { hasText: 'Noor' }).first().waitFor({ state: 'attached' });
    await page.getByRole('button', { name: t('مسح التصفية', 'Clear filters') }).click();
    await within.poll(() => activeOf(page)).toEqual([]);
    await page.close();
  });

  test('two numbers in the wrong order are an error, and Escape changes nothing', async ({ expect: within }) => {
    const page = await open({ part: 'ConditionFilter', scene: 'between' });
    const panel = page.getByRole('dialog', { name: w.total });
    await panel.getByRole('textbox', { name: t('إلى', 'To') }).fill('10');
    await panel.getByRole('button', { name: t('تطبيق', 'Apply') }).click();
    await panel.locator('.lz-field-error').getByText(t('النهاية قبل البداية.', 'The end is before the start.')).waitFor();
    await page.keyboard.press('Escape');
    await panel.waitFor({ state: 'detached' });
    within(await page.locator('.lz-filter-button').textContent()).toContain('1,500');
    await page.close();
  });

  test('at 320 pixels the filters stand in a panel and the active ones below the bar', async ({ expect: within }) => {
    const page = await open({ width: 320 });
    within(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(320);
    within(await activeOf(page)).toHaveLength(2);
    await page.getByRole('button', { name: new RegExp(`^${t('التصفية', 'Filters')}`) }).click();
    const panel = page.getByRole('dialog', { name: t('التصفية', 'Filters') });
    await panel.getByRole('button', { name: t('العميل: الكل', 'Customer: All') }).click();
    const inner = page.getByRole('dialog', { name: w.customer });
    await inner.getByRole('textbox').fill('Noor');
    const box = (await inner.boundingBox())!;
    within([box.x >= 0, box.x + box.width <= 320]).toEqual([true, true]);
    await inner.getByRole('button', { name: t('تطبيق', 'Apply') }).click();
    await within.poll(() => activeOf(page)).toHaveLength(3);
    await page.close();
  });
});
