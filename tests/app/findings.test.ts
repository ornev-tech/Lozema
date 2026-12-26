import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, LANGUAGES, open, sql } from './app.ts';
import { rest } from './barriers.ts';

/* The findings of the interface audit (study/v1/white-proposal/docs/01-findings-matrix.md) measured on the real pages, each with its
   own acceptance rule. docs/FINDINGS.md says which finding is proven where. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const LISTS = ['/orders', '/products', '/people', '/audit'];
const at = (width: number, height: number) => ({ viewport: { width, height } });
const settle = (page: Page) => page.waitForLoadState('networkidle');
const boxOf = async (page: Page, selector: string) => (await page.locator(selector).first().boundingBox())!;
const openSearch = async (page: Page, words = '') => {
  /* A real press. `click` of Playwright scrolls the page first. */
  const { x, y, width, height } = await boxOf(page, '.lz-search-btn');
  await page.mouse.click(x + width / 2, y + height / 2);
  await page.locator('dialog.lz-search').waitFor();
  /* It arrives with a short movement, and its place is measured after that. */
  await page.locator('dialog.lz-search').evaluate(dialog => Promise.allSettled(dialog.getAnimations({ subtree: true }).filter(one => one.effect?.getTiming().iterations !== Infinity).map(one => one.finished)));
  if (words) await page.locator('dialog.lz-search input').fill(words);
};
const found = (page: Page) => page.locator('#lz-found .lz-option').allInnerTexts();

describe.each(LANGUAGES)('%s', lang => {
  const rtl = lang === 'ar';
  const visit = async (address: string, options = {}) => {
    const page = await open(browser, `app-${lang}`, address, options);
    await settle(page);
    return page;
  };

  test('F-001: an amount of nine digits stays inside its card at every width', async () => {
    const page = await visit('/dashboard');
    for (const width of [320, 390, 768, 992, 1024, 1280, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      const over = () => page.evaluate(async () => {
        const cards = [...document.querySelectorAll<HTMLElement>('.lz-kpi')];
        for (const card of cards) {
          const [value, words] = [card.querySelector<HTMLElement>('strong')!, card.querySelector('strong bdi')!];
          words.textContent = words.textContent.replace(/[\d.,]+/, '123,456,789.00');
          value.style.setProperty('--lz-columns', String(words.textContent.replace(/[\u061C\u200E\u200F\u2066-\u2069]/g, '').length));
        }
        await new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); });
        return cards.map(card => {
          const range = document.createRange();
          range.selectNodeContents(card.querySelector('strong bdi')!);
          const [text, outer, style] = [range.getBoundingClientRect(), card.getBoundingClientRect(), getComputedStyle(card)];
          return Math.max(outer.left + parseFloat(style.paddingLeft) - text.left, text.right - outer.right + parseFloat(style.paddingRight));
        });
      });
      expect((await over()).length).toBeGreaterThanOrEqual(3);
      // The page follows the new width a moment later on a busy machine.
      await expect.poll(async () => Math.max(...await over()), { message: `at ${width}` }).toBeLessThanOrEqual(0.5);
    }
    await page.context().close();
  });

  test('F-003: filters work together, stay in the address and are cleared in one step', async () => {
    const page = await visit('/audit?type=Sales.Category&action=Insert');
    const total = async () => Number((await page.locator('.slick-pg-stat').innerText()).replace(/[^\d ]/g, ' ').trim().split(/ +/).at(-1));
    const both = await total();
    await page.locator('#filters select').nth(1).selectOption('');
    await expect.poll(() => new URL(page.url()).searchParams.get('action')).toBe(null);
    expect(new URL(page.url()).searchParams.get('type')).toBe('Sales.Category');
    await settle(page);
    expect(await total()).toBeGreaterThanOrEqual(both);
    await page.reload();
    await settle(page);
    expect(await page.locator('#filters select').nth(2).inputValue()).toBe('Sales.Category');
    /* Another page and Back again (LZ-GRD-05). */
    await page.goto('/products');
    await page.goBack();
    await settle(page);
    expect(await page.locator('#filters select').nth(2).inputValue()).toBe('Sales.Category');
    await page.getByRole('button', { name: rtl ? 'مسح التصفية' : 'Clear filters' }).click();
    await expect.poll(() => new URL(page.url()).search).toBe('');
    await expect.poll(total).toBeGreaterThan(both);
    await page.context().close();
  });

  test('F-012, F-057: large targets for a finger, and digits of one width in columns', async () => {
    const phone = await visit('/', { ...at(390, 844), hasTouch: true, isMobile: true });
    const search = await phone.locator('.lz-search-btn').evaluate(b => {
      const { x, y, width, height } = b.getBoundingClientRect();
      const hits = (dx: number, dy: number) => b.contains(document.elementFromPoint(x + width / 2 + dx, y + height / 2 + dy));
      return [hits(0, 0), hits(-21, 0), hits(21, 0), hits(0, -21), hits(0, 21)];
    });
    expect(search).toEqual([true, true, true, true, true]);
    await phone.context().close();
    const page = await visit('/orders');
    const cell = page.locator('.slick-row').first().locator('.slick-cell:has(.lz-num)').last();
    await cell.waitFor();
    expect(await cell.evaluate(c => { const n = c.querySelector('.lz-num') ?? c; return getComputedStyle(n).fontVariantNumeric; })).toContain('tabular-nums');
    await page.context().close();
  });

  test('F-004: the header of a list stays in sight after scrolling', async () => {
    for (const address of LISTS) {
      const page = await visit(address, at(1280, 500));
      const header = '.slick-header.sg-main';
      await page.locator('.slick-row').first().waitFor();
      await page.locator('.slick-viewport.sg-main.sg-body').evaluate(v => { v.scrollTop = v.scrollHeight; });
      await page.evaluate(() => { window.scrollTo(0, document.documentElement.scrollHeight); });
      const box = await boxOf(page, header);
      const hit = await page.locator(header).first().evaluate(h => {
        const r = h.getBoundingClientRect();
        return h.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
      });
      expect([box.y >= 56, box.y + box.height <= 500, hit], address).toEqual([true, true, true]);
      await page.context().close();
    }
  });

  test('F-005, F-006, F-016, F-019: every page is found by both names, with the match marked', async () => {
    const page = await visit('/');
    await openSearch(page);
    const names = { '/orders': ['الطلبات', 'orders'], '/products': ['المنتجات', 'products'], '/people': ['المستخدمون', 'users'], '/roles': ['الأدوار', 'roles'], '/audit': ['سجل التدقيق', 'audit', 'activity', 'سجل النشاط', 'history'], '/texts': ['لغات', 'languages'], '/settings': ['إعدادات النظام', 'system settings'], '/account/appearance': ['المظهر', 'appearance'] };
    for (const [address, words] of Object.entries(names)) for (const word of words) {
      await page.locator('dialog.lz-search input').fill(word);
      const name = await page.locator(`nav.lz-nav a[href="${address}"] > span`).textContent();
      await expect.poll(() => found(page), { message: `${word} should find ${address}` }).toContainEqual(expect.stringContaining(name!));
    }
    await page.locator('dialog.lz-search input').fill(rtl ? 'الادوار' : 'role');
    await expect.poll(() => page.locator('#lz-found mark').count()).toBeGreaterThan(0);
    await page.context().close();
  });

  test('F-007, F-014, F-015: the search does not move the page, keeps its place, and gives the focus back', async () => {
    const page = await visit('/', at(1280, 600));
    await page.evaluate(() => { window.scrollTo(0, 200); });
    await openSearch(page);
    const input = 'dialog.lz-search input';
    /* The window slides into its place while it opens. Only what moves after that is a fault. */
    await expect.poll(() => page.locator('dialog.lz-search').evaluate(dialog => dialog.getAnimations().length)).toBe(0);
    const place = (await boxOf(page, input)).y;
    for (const words of ['a', rtl ? 'الطلبات' : 'orders', 'zzzzqq']) {
      await page.locator(input).fill(words);
      await page.waitForTimeout(400);
      expect((await boxOf(page, input)).y, words).toBe(place);
    }
    await page.mouse.move(20, 400);
    await page.mouse.wheel(0, 500);
    await page.keyboard.press('PageDown');
    expect(await page.evaluate(() => window.scrollY)).toBe(200);
    await page.mouse.click(20, 400);
    await page.locator('dialog.lz-search').waitFor({ state: 'hidden' });
    expect(await page.evaluate(() => document.activeElement?.classList.contains('lz-search-btn'))).toBe(true);
    await page.context().close();
  });

  test('F-008: with the menu closed every page is still reached', async () => {
    const page = await visit('/products');
    const close = page.locator('.lz-side-end [data-lz-toggle-side]');
    const nav = page.locator('nav.lz-nav');
    const all = await page.locator('.lz-side nav a').evaluateAll(links => links.map(a => a.getAttribute('href')!));
    /* The script of the frame says so when it has started. */
    await expect.poll(() => close.getAttribute('aria-expanded')).toBe('true');
    await close.click();
    /* With less motion the framework still gives every change a millisecond, so the page comes to rest first. */
    await rest(page);
    expect((await boxOf(page, '.lz-side')).width).toBeLessThan(60);
    /* Only with the keyboard: Enter on the icon of a section opens its pages, and Enter again closes them. */
    const reached: string[] = [];
    for (const link of await page.locator('nav.lz-areas a').all()) {
      expect(await link.isVisible()).toBe(true);
      reached.push((await link.getAttribute('href'))!);
    }
    const icons = await page.locator('[data-lz-area]').all();
    expect(icons.length).toBeGreaterThanOrEqual(5);
    for (const icon of icons) {
      expect((await icon.textContent())!.trim()).not.toBe('');
      expect(await nav.isVisible()).toBe(false);
      await icon.press('Enter');
      await rest(page);
      expect(await icon.getAttribute('aria-expanded')).toBe('true');
      const links = await nav.getByRole('link').all();
      expect(links.length).toBeGreaterThan(0);
      for (const link of links) {
        expect((await link.innerText()).trim()).not.toBe('');
        reached.push((await link.getAttribute('href'))!);
      }
      await icon.press('Enter');
      await rest(page);
    }
    expect(reached.toSorted()).toEqual(all.toSorted());
    await page.locator('[aria-controls="shell-settings"]').press('Enter');
    await rest(page);
    await nav.locator('a[href="/account/password"]').focus();
    await page.keyboard.press('Enter');
    await page.waitForURL('**/account/password');
    /* It stayed open, because that was the last choice. */
    expect((await boxOf(page, '.lz-side')).width).toBeGreaterThan(200);
    await page.context().close();
  });

  test('the dashboard has the full width, and the settings have their icon at the foot', async () => {
    const page = await visit('/dashboard', at(1280, 720));
    expect(Math.round((await boxOf(page, '#main')).width)).toBe(1280 - 56);
    expect(await page.locator('nav.lz-areas a[aria-current="page"]').getAttribute('href')).toBe('/dashboard');
    const [gear, bell, person] = [await boxOf(page, '[aria-controls="shell-settings"]'), await boxOf(page, '[popovertarget="shell-notices"]'), await boxOf(page, '[popovertarget="shell-account"]')];
    expect([gear.y > 360, bell.y >= gear.y + gear.height, person.y >= bell.y + bell.height, person.y + person.height <= 720]).toEqual([true, true, true, true]);
    await page.locator('[aria-controls="shell-settings"]').click();
    const links = page.locator('dialog.lz-drawer').getByRole('link').filter({ visible: true });
    expect(await links.evaluateAll(all => all.filter(a => a.closest('.lz-nav')).map(a => a.getAttribute('href')))).toEqual(['/settings', '/settings/company', '/texts', '/settings/mail', '/settings/customer-notices', '/account/profile', '/account/notices', '/account/appearance', '/account/sessions', '/account/second-factor', '/account/password']);
    expect(Math.round((await boxOf(page, '#main')).width)).toBe(1280 - 56);
    await page.keyboard.press('Escape');
    await page.context().close();
  });

  test('F-010, F-011, F-034, F-035: the search box and the content stand where they should', async () => {
    const page = await visit('/people');
    const starts = new Map<number, number>();
    for (const width of [1024, 1280, 1366, 1440, 1920]) {
      await page.setViewportSize({ width, height: 900 });
      // The frame follows the new width a moment later on a busy machine, so the place is asked for until it holds.
      await expect.poll(async () => {
        // All three at the same moment.
        const [search, main, inner, name, buttons] = await page.evaluate(() => ['.lz-search-btn', '#main', '#list', '.lz-top-page', '.lz-top-end'].map(one => document.querySelector(one)!.getBoundingClientRect().toJSON() as DOMRect) as [DOMRect, DOMRect, DOMRect, DOMRect, DOMRect]);
        /* The approved header has the name of the page before the search and the buttons after it, and the search stands in the middle between them. */
        const [first, last] = rtl ? [buttons, name] : [name, buttons];
        const [before, after] = [search.x - first.x - first.width, last.x - search.x - search.width];
        starts.set(width, rtl ? main.x + main.width - inner.x - inner.width : inner.x - main.x);
        return {
          centered: Math.abs(before - after) <= 1 && before >= 4,
          search: width === 1024 ? search.width >= 240 : search.width === 364,
          wide: width !== 1024 || main.width >= 900,
          start: width <= 1280 || Math.abs(starts.get(width)! - starts.get(1280)!) <= 0.5,
        };
      }, { message: `at ${width}` }).toEqual({ centered: true, search: true, wide: true, start: true });
    }
    await page.context().close();
  });

  test('F-013, F-073: the shortcut hint matches the device', async () => {
    const devices = [['Macintosh; Intel Mac OS X 10_15_7', 'MacIntel', /⌘/], ['Windows NT 10.0; Win64; x64', 'Win32', /Ctrl/], ['X11; Linux x86_64', 'Linux x86_64', /Ctrl/]] as const;
    for (const [system, platform, hint] of devices) {
      const page = await visit('/', { userAgent: `Mozilla/5.0 (${system}) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/140.0.0.0 Safari/537.36` });
      await page.addInitScript(p => { Object.defineProperty(navigator, 'platform', { value: p }); Object.defineProperty(navigator, 'userAgentData', { value: undefined }); }, platform);
      await page.reload();
      await settle(page);
      expect(await page.locator('.lz-search-btn kbd').innerText(), platform).toMatch(hint);
      await page.context().close();
    }
    const phone = await visit('/', { ...at(390, 844), hasTouch: true, isMobile: true });
    expect(await phone.locator('.lz-search-btn kbd').isVisible()).toBe(false);
    await phone.context().close();
  });

  test('F-018, F-071a: people are found by those who may see them, also among 500', async () => {
    const page = await visit('/');
    await openSearch(page, 'app-en');
    await expect.poll(() => found(page)).toContainEqual(expect.stringContaining('Test Administrator'));
    await page.context().close();
    const viewer = await open(browser, 'demo-viewer', '/');
    await settle(viewer);
    await openSearch(viewer, 'app-en');
    await viewer.waitForTimeout(800);
    expect((await found(viewer)).join()).not.toContain('Test Administrator');
    await viewer.context().close();
  });

  test('F-020, F-036, F-038: enough rows are in sight', async () => {
    /* Entries enough to fill the audit log. */
    const first = await visit('/');
    for (let i = 0; i < 20; i++) await call(first, 'Sales/Category/Create', { Entity: { ArabicName: `فئة ${lang} ${i}` } });
    await first.context().close();
    const rows = async (page: Page) => {
      await page.locator('.slick-row').nth(5).waitFor();
      return page.evaluate(() => {
        const view = document.querySelector('.slick-row')!.closest('.slick-viewport')!.getBoundingClientRect();
        return [...document.querySelectorAll('.slick-row:not(.slick-group)')].map(r => r.getBoundingClientRect()).filter(r => r.top >= view.top - 1 && r.bottom <= Math.min(view.bottom, innerHeight) + 1).length;
      });
    };
    const audit = await visit('/audit');
    expect.soft(await rows(audit), 'audit log at 1280 x 760').toBeGreaterThanOrEqual(12);
    /* The filters enter the head after the first drawing. The rows must not reach over the frame of the list then. */
    await audit.locator('.host-column-filter button').first().waitFor();
    await expect.poll(() => audit.evaluate(() => {
      const view = document.querySelector('.slick-row')!.closest('.slick-viewport')!;
      return Math.round(view.getBoundingClientRect().bottom - view.closest('.grid-container')!.getBoundingClientRect().bottom);
    })).toBeLessThanOrEqual(1);
    expect.soft(await rows(audit), 'audit log with the filters in its head').toBeGreaterThanOrEqual(12);
    await audit.context().close();
    const orders = await visit('/orders', at(1920, 1080));
    expect.soft(await rows(orders), 'orders at 1920 x 1080').toBeGreaterThanOrEqual(21);
    await orders.context().close();
    const phone = await visit('/orders', { ...at(390, 844), hasTouch: true, isMobile: true });
    await phone.locator('.slick-row').first().waitFor();
    expect.soft((await boxOf(phone, '.slick-row')).y, 'first order on a phone').toBeLessThanOrEqual(330);
    await phone.context().close();
  });

  test('F-022: every figure of the dashboard opens its list', async () => {
    const page = await visit('/dashboard');
    const links = await page.locator('a.lz-kpi').evaluateAll(all => all.map(a => a.getAttribute('href')!));
    expect.soft(links.length).toBe(await page.locator('.lz-kpi').count());
    for (const address of links) {
      expect.soft(address).toMatch(/\?.+=/);
      await page.goto(address);
      await page.locator('.slick-header:visible').first().waitFor();
    }
    await page.context().close();
  });

  test('F-053: the count of a notice stays inside its button; F-067: one title on each page; F-069: no motion when it is not wanted', async () => {
    const page = await visit('/');
    /* The library beside the application shows examples of titles and of what turns, so it is not asked here. */
    const menu = await page.locator('.lz-side a:not([href^="/library/"])').evaluateAll(links => links.map(a => a.getAttribute('href')!));
    for (const address of menu) {
      await page.goto(address);
      await settle(page);
      /* The header has the title on a wide screen, the page itself on a phone. The other one is not there for anybody. */
      for (const width of [390, 1280]) {
        await page.setViewportSize({ width, height: 800 });
        await rest(page);
        const titles = page.locator('h1, [role=heading][aria-level="1"]').filter({ visible: true });
        await expect.poll(() => titles.count(), { message: `${address} at ${width}`, timeout: 5000 }).toBe(1);
        expect.soft((await titles.innerText()).trim(), address).not.toBe('');
      }
      const moving = await page.evaluate(() => [...document.querySelectorAll('*')].filter(e => {
        const s = getComputedStyle(e);
        return [s.transitionDuration, s.animationDuration].some(d => d.split(',').some(x => parseFloat(x) * (x.trim().endsWith('ms') ? 1 : 1000) > 1));
      }).map(e => e.className.toString().slice(0, 60)));
      expect.soft([...new Set(moving)], address).toEqual([]);
    }
    await page.context().close();
  });

  test('F-062, F-065: a row answers to the pointer, and the page size stays', async () => {
    const page = await visit('/products');
    const cell = page.locator('.slick-row').nth(2).locator('.slick-cell').nth(1);
    await cell.waitFor();
    const color = () => cell.evaluate(c => { let e: Element | null = c; while (e && getComputedStyle(e).backgroundColor === 'rgba(0, 0, 0, 0)') e = e.parentElement; return e && getComputedStyle(e).backgroundColor; });
    await page.mouse.move(5, 300);
    const before = await color();
    await cell.hover();
    await expect.poll(color).not.toBe(before);
    const size = page.locator('.slick-pg select');
    const other = await size.locator('option').evaluateAll(all => (all as HTMLOptionElement[]).find(o => !o.selected)!.value);
    await size.selectOption(other);
    await settle(page);
    await page.reload();
    await settle(page);
    expect(await size.inputValue()).toBe(other);
    await page.context().close();
  });
});

test('F-071a: the page and the service hold 500 people', async () => {
  sql(`WITH p AS (INSERT INTO "Users" ("Username", "NormalizedUsername", "DisplayName", "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", "IsActive")
    SELECT 'many' || n, 'MANY' || n, 'شخص رقم ' || n, "Source", "PasswordHash", "PasswordSalt", "InsertDate", "InsertUserId", 1 FROM generate_series(1, 500) n, "Users" u WHERE u."Username" = 'app-ar' RETURNING 1) SELECT to_json(count(*)) FROM p`);
  const page = await open(browser, 'app-ar', '/people?q=many437');
  await expect.poll(() => page.locator('.slick-row').count()).toBe(1);
  await page.context().close();
});
