import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parts as all } from '../../docs/library/site/catalog.mjs';
import { allThemes, checkAccess, isSideways, languages, openStage, type Values } from '../lib/stage';

/* DS-09. The frame of an application and its parts as examples of the library. How the frame itself works is tested in shell.test.ts. */
let stage: Awaited<ReturnType<typeof openStage>>;
beforeAll(async () => { stage = await openStage(); });
afterAll(() => stage?.close());

const parts = all.filter(part => part.group.folder === 'shell');
/** Every value of every control, one after the other. */
const casesOf = (part: (typeof parts)[number]): Values[] => (part.controls ?? []).flatMap(({ name, kind, values = [] }) =>
  (kind === 'boolean' ? [true, false] : kind === 'number' ? [0, 120] : values).map((value): Values => ({ [name]: value })));

test('the navigation of the inventory, the notices, field add-ons and the form from C# have a page', () => {
  expect(parts.flatMap(part => part.covers ?? []).toSorted()).toEqual(['LZ-FRM-03', 'LZ-INP-11', 'LZ-NAV-01', 'LZ-NAV-02', 'LZ-NAV-03', 'LZ-NAV-04', 'LZ-NAV-05', 'LZ-NAV-06', 'LZ-NAV-09', 'LZ-NAV-11', 'LZ-NAV-12', 'LZ-NAV-13', 'LZ-NAV-16', 'LZ-OVL-09', 'LZ-OVL-10']);
});

describe.concurrent.each(languages)('%s', language => {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);

  describe.concurrent.each(parts.map(part => [part.name, part] as const))('%s', (name, part) => {
    test('has no accessibility fault in any theme or state, on a wide screen and on a phone', async ({ expect: within }) => {
      const { page, faults } = await stage.open(name, language);
      const found: string[] = [];
      for (const width of [1300, 390]) {
        await page.setViewportSize({ width, height: 900 });
        for (const theme of allThemes) {
          await stage.change(page, name, language, theme);
          found.push(...(await checkAccess(page, Boolean(part.frame))).map(one => `${theme} at ${width}: ${one}`));
        }
        for (const values of casesOf(part)) {
          await stage.change(page, name, language, 'haly', values);
          found.push(...(await checkAccess(page, Boolean(part.frame))).map(one => `${JSON.stringify(values)} at ${width}: ${one}`));
        }
      }
      await page.close();
      within([...new Set(found)]).toEqual([]);
      within(faults).toEqual([]);
    }, 180_000);

    test('fits from 320 to 1920 pixels', async ({ expect: within }) => {
      const { page } = await stage.open(name, language);
      const wrong: number[] = [];
      for (const width of [320, 390, 768, 1024, 1280, 1440, 1920]) {
        await page.setViewportSize({ width, height: 900 });
        if (await isSideways(page)) wrong.push(width);
      }
      await page.close();
      within(wrong).toEqual([]);
    }, 60_000);
  });

  test('the menu closes to icons on a wide screen and is a drawer on a phone, which gives the focus back', async ({ expect: within }) => {
    const { page } = await stage.open('AppShell', language);
    const width = () => page.locator('.lz-side').evaluate(one => one.getBoundingClientRect().width);
    const before = await width();
    await page.locator('.lz-side-end [data-lz-toggle-side]').click();
    await within.poll(width).toBeLessThan(before / 2);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.locator('.lz-top [data-lz-toggle-side]').click();
    await page.locator('dialog.lz-drawer').waitFor();
    await within.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-current'))).toBe('page');
    await page.keyboard.press('Escape');
    await page.locator('dialog.lz-drawer').waitFor({ state: 'detached' });
    await within.poll(() => page.evaluate(() => document.activeElement?.hasAttribute('data-lz-toggle-side'))).toBe(true);
    await page.close();
  });

  test('the first press of Tab shows the skip link, which leads to the content', async ({ expect: within }) => {
    const { page } = await stage.open('SkipLink', language);
    await page.keyboard.press('Tab');
    await within.poll(() => page.evaluate(() => document.activeElement?.className)).toBe('lz-skip');
    await page.keyboard.press('Enter');
    await within.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('main');
    await page.close();
  });

  test('pages without permission are not in the menu', async ({ expect: within }) => {
    const { page } = await stage.open('Sidebar', language, { values: { limited: true } });
    await within.poll(() => page.locator('.lz-nav a[href="#users"]').count()).toBe(0);
    await within.poll(() => page.locator('.lz-nav h2').allInnerTexts()).toEqual([t('المبيعات', 'Sales')]);
    await page.close();
  });

  test('an example starts in the theme that its address asks for, and its arrow can be used', async ({ expect: within }) => {
    const { page } = await stage.open('DashboardPattern', language, { theme: 'azure-dark' });
    await page.locator('.lz-side [aria-current]').first().waitFor({ state: 'attached' });
    await within.poll(() => page.locator('#shell-looks [aria-pressed="true"]').getAttribute('data-lz-choose-theme')).toBe('azure-dark');
    within(await page.locator('html').getAttribute('data-lz-theme')).toBe('azure-dark');
    within(await page.locator('[data-lz-back]').isEnabled()).toBe(true);
    await page.close();
  });

  test('a theme can be chosen, and the choice of this site is not touched', async ({ expect: within }) => {
    const { page } = await stage.open('ThemeSwitch', language);
    await page.locator('#shell-looks [data-lz-choose-theme="azure-dark"]').click();
    const html = page.locator('html');
    await within.poll(() => html.getAttribute('data-lz-theme')).toBe('azure-dark');
    await within.poll(() => page.locator('#shell-looks [aria-pressed="true"]').getAttribute('data-lz-choose-theme')).toBe('azure-dark');
    await within.poll(() => page.evaluate(() => document.cookie)).not.toContain('azure-dark');
    await page.close();
  });

  test('each language names itself, and the chosen one turns the page', async ({ expect: within }) => {
    const { page } = await stage.open('LanguageSwitch', language, { values: { open: false } });
    const html = page.locator('html');
    const other = language === 'ar' ? 'en' : 'ar';
    await page.locator('[popovertarget="shell-languages"]').click();
    await page.locator(`#shell-languages [lang="${other}"]`).click();
    await within.poll(() => html.getAttribute('dir')).toBe(other === 'ar' ? 'rtl' : 'ltr');
    await page.close();
  });

  test('the header keeps its height at the top while the page scrolls, and shows a large count short', async ({ expect: within }) => {
    const { page } = await stage.open('HeaderBar', language, { height: 300, values: { unread: 120 } });
    const place = () => page.locator('.lz-top').evaluate(one => { const { top, height } = one.getBoundingClientRect(); return { top, height }; });
    const before = await place();
    await page.evaluate(() => { document.getElementById('main')!.style.setProperty('min-block-size', '2000px'); scrollTo(0, 600); });
    await within.poll(() => page.evaluate(() => scrollY)).toBe(600);
    await within.poll(() => place()).toEqual({ ...before, top: 0 });
    /* A count that is read aloud stands in the name of the button. */
    await within.poll(async () => await page.locator('[popovertarget="shell-notices"]').getAttribute('aria-label') ?? page.locator('[popovertarget="shell-notices"] .lz-sr').textContent()).toContain('120');
    await page.close();
  });

  test('an icon of the rail opens the pages of its section alone, and its name shows on focus', async ({ expect: within }) => {
    const { page } = await stage.open('IconRail', language);
    const icon = page.locator('[aria-controls="shell-area-administration"]');
    const names = await page.locator('.lz-areas .lz-sr').allTextContents();
    within(names.filter(Boolean)).toHaveLength(3);
    await icon.focus();
    await page.keyboard.press('Enter');
    await page.locator('#shell-area-administration').waitFor();
    await within.poll(() => page.locator('.lz-area:visible').count()).toBe(1);
    await within.poll(() => icon.getAttribute('aria-expanded')).toBe('true');
    await page.close();
  });

  test('the drawer opens from the start side of the page and holds the focus', async ({ expect: within }) => {
    const { page } = await stage.open('MobileDrawer', language, { width: 390, height: 800, values: { open: true } });
    const drawer = page.locator('dialog.lz-drawer');
    await drawer.waitFor();
    const { left, right } = await drawer.evaluate(one => { const box = one.getBoundingClientRect(); return { left: box.left, right: innerWidth - box.right }; });
    /* A part of a pixel beyond the edge rounds to -0. */
    within(Math.abs(Math.round(language === 'ar' ? right : left))).toBe(0);
    await within.poll(() => drawer.evaluate(one => one.matches(':modal'))).toBe(true);
    for (let i = 0; i < 12; i++) {
      await page.keyboard.press('Tab');
      await within.poll(() => page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement?.closest('dialog.lz-drawer')))).toBe(true);
    }
    await page.close();
  });

  test('the account menu opens with the keyboard, gives the focus back, and holds language and theme on a phone', async ({ expect: within }) => {
    const { page } = await stage.open('UserMenu', language, { values: { open: false } });
    const button = page.locator('[popovertarget="shell-account"]');
    const menu = page.locator('#shell-account');
    await button.focus();
    await page.keyboard.press('Enter');
    await menu.waitFor();
    await within.poll(() => menu.locator('[data-lz-choose-theme]').first().isVisible()).toBe(false);
    await page.keyboard.press('Escape');
    await menu.waitFor({ state: 'hidden' });
    await within.poll(() => button.evaluate(one => one === document.activeElement)).toBe(true);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.keyboard.press('Enter');
    await within.poll(() => menu.locator('[data-lz-choose-theme]').first().isVisible()).toBe(true);
    await page.close();
  });

  test('links are told apart by color and weight and never by a line, and a new window is announced', async ({ expect: within }) => {
    const { page } = await stage.open('Link', language);
    const links = page.locator('.site-stage a[href]');
    within(await links.count()).toBeGreaterThan(0);
    for (const link of await links.all()) {
      await link.hover();
      within(await link.evaluate(one => getComputedStyle(one).textDecorationLine)).toBe('none');
      within(await link.evaluate(one => getComputedStyle(one).color !== getComputedStyle(document.body).color)).toBe(true);
      if (await link.getAttribute('target') === '_blank') within(await link.innerText()).toContain(language === 'ar' ? 'نافذة جديدة' : 'new window');
    }
    await page.close();
  });

  test('a notice that is opened counts as read, and all of them at once', async ({ expect: within }) => {
    const { page } = await stage.open('NotificationCenter', language);
    const count = () => page.locator('.lz-count').innerText();
    await within.poll(() => count()).toBe('3');
    await page.locator('[data-lz-notice="order"]').click();
    await within.poll(count).toBe('2');
    if (!(await page.locator('#shell-notices').isVisible())) await page.locator('[popovertarget="shell-notices"]').click();
    await page.locator('[data-lz-read-all]').click();
    await within.poll(() => page.locator('.lz-count').isVisible()).toBe(false);
    await page.close();
  });

  test('the quick search finds pages and records in both languages, and says so when nothing is found or the server fails', async ({ expect: within }) => {
    const { page } = await stage.open('QuickSearch', language);
    await page.keyboard.press('Control+K');
    const field = page.getByRole('combobox');
    const names = () => page.locator('.lz-search [role="option"] .lz-found-text > bdi').allInnerTexts();
    /* In the other language than that of the page. */
    await field.fill(t('oak', 'بلوط'));
    await within.poll(names).toEqual([t('مكتب خشب بلوط', 'Oak desk')]);
    await field.fill(t('orders', 'الطلبات'));
    await within.poll(names).toEqual([t('الطلبات', 'Orders')]);
    await field.fill('zzz');
    await page.locator('.lz-search-note').getByText(t('لا توجد نتائج', 'No results')).or(page.locator('.lz-found-group').getByText(t('جرّب بدلًا منها', 'Try instead'))).first().waitFor();
    await page.keyboard.press('Escape');
    await within.poll(() => page.locator('.lz-search').count()).toBe(0);
    await stage.change(page, 'QuickSearch', language, 'haly', { records: 'failed', open: true });
    await field.fill(t('مكتب', 'desk'));
    await page.locator('.lz-found-failed').waitFor();
    await page.close();
  });

  test('vertical tabs move with the up and down keys and leave out a section that is off', async ({ expect: within }) => {
    const { page } = await stage.open('VerticalTabs', language);
    const chosen = () => page.locator('[role="tab"][aria-selected="true"]').innerText();
    await page.getByRole('tab').first().focus();
    await page.keyboard.press('ArrowDown');
    await within.poll(chosen).toContain(t('المرتجعات', 'Returns'));
    await page.keyboard.press('End');
    await within.poll(chosen).toContain(t('البريد', 'Mail'));
    await page.close();
  });

  test('the button inside a field empties it and then goes', async ({ expect: within }) => {
    const { page } = await stage.open('FieldAddons', language);
    const clear = page.getByRole('button', { name: t('مسح البحث', 'Clear search') });
    await clear.click();
    await within.poll(() => page.getByLabel(t('البحث', 'Search'), { exact: true }).inputValue()).toBe('');
    await within.poll(() => clear.count()).toBe(0);
    await page.close();
  });

  test('the form from C# hides a field by its condition and names what is missing', async ({ expect: within }) => {
    const { page } = await stage.open('PropertyForm', language);
    const lowest = page.locator('.field.Lowest');
    await within.poll(() => lowest.isVisible()).toBe(true);
    await page.locator('.field.Tracked input').uncheck();
    await within.poll(() => lowest.isVisible()).toBe(false);
    await page.locator('.field.Name input').fill('');
    await page.getByRole('button', { name: t('حفظ', 'Save'), exact: true }).click();
    await page.getByText(t('اكتب قيمة في هذا الحقل', 'Fill in this field')).first().waitFor();
    await page.close();
  });
});
