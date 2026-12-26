import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { shellPage } from '../../docs/library/examples/shell.mjs';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.3. Quick search with the keyboard only, in both languages; the shortcut of the device; notices that say in words that they are new. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
  for (const lang of ['ar', 'en'] as const)
    for (const current of ['products', 'orders', 'users', 'order-11077', 'notice-1'])
      server.pages.set(`/${lang}-${current}`, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly"><meta name="viewport" content="width=device-width"><title>${current}</title><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css">${shellPage(lang, { current, at: `/${lang}-`, find: '/find' })}</html>`);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const words = {
  ar: { name: 'البحث السريع', field: 'ابحث بالعربية أو الإنجليزية', pages: 'الصفحات', commands: 'الأوامر', group: 'الطلبات', typed: 'المستخدمون', other: 'users', orders: 'الطلبات', none: 'لا توجد نتائج', failed: 'تعذر البحث في السجلات', red: 'المظهر: هالي ريد', notices: 'الإشعارات', bell: 'الإشعارات (الجديد: 3)', bellLess: 'الإشعارات (الجديد: 2)', readAll: 'تحديد الكل كمقروء', unread: 'غير مقروء', close: 'إغلاق', count: 'عدد النتائج: ' },
  en: { name: 'Quick search', field: 'Search in Arabic or English', pages: 'Pages', commands: 'Commands', group: 'Orders', typed: 'Users', other: 'المستخدمون', orders: 'Orders', none: 'No results', failed: 'The records could not be searched', red: 'Theme: Haly Red', notices: 'Notices', bell: 'Notices (new: 3)', bellLess: 'Notices (new: 2)', readAll: 'Mark all as read', unread: 'Unread', close: 'Close', count: 'Results: ' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const start = async (options: BrowserContextOptions = {}, platform = 'Linux x86_64') => {
    const context = await browser.newContext({ viewport: { width: 1300, height: 800 }, reducedMotion: 'reduce', ...options });
    await context.addInitScript(name => Object.defineProperty(navigator, 'platform', { get: () => name }), platform);
    const page = await context.newPage();
    const asked: string[] = [];
    await page.route('**/find?*', async route => {
      const query = new URL(route.request().url()).searchParams.get('q')!;
      asked.push(query);
      if (query === 'broken') return route.fulfill({ status: 500 });
      const items = query.startsWith('110') ? [
        { title: `${w.group} 11077`, detail: 'شركة النور', where: 'Riyadh', url: `/${lang}-order-11077`, icon: 'cart' },
        { title: '11078 <img src=x onerror="globalThis.bad = 1">', url: 'javascript:globalThis.bad=2', icon: '"><b>' },
      ] : [];
      return route.fulfill({ json: [{ name: w.group, items }] });
    });
    await page.goto(`${server.url}/${lang}-products`);
    await page.waitForFunction(() => 'stopShell' in globalThis);
    return { page, context, asked };
  };
  const dialog = (page: Page) => page.getByRole('dialog', { name: w.name });
  const active = (page: Page) => page.evaluate(() => document.getElementById(document.activeElement?.getAttribute('aria-activedescendant') ?? '')?.textContent ?? null);
  const shortcut = async (page: Page, key = 'Control+k') => {
    await page.keyboard.press(key);
    await dialog(page).waitFor();
  };
  const at = (page: Page) => new URL(page.url()).pathname;

  test('the keyboard alone opens it, finds a page in either language and goes there', async () => {
    const { page, context } = await start();
    await shortcut(page);
    const field = page.getByRole('combobox', { name: w.field });
    expect(await field.evaluate(e => e === document.activeElement)).toBe(true);
    /* Before anything is typed, all pages and commands are there. */
    expect(await dialog(page).getByRole('group').evaluateAll(groups => groups.map(g => document.getElementById(g.getAttribute('aria-labelledby')!)?.textContent))).toEqual([w.pages, w.commands]);
    for (const query of [w.typed, w.other]) {
      await field.fill(query);
      await page.waitForFunction(() => document.querySelector('.lz-search output')?.textContent !== '');
      expect(await active(page)).toContain(w.typed);
    }
    await page.keyboard.press('Enter');
    await page.waitForURL(`**/${lang}-users`);
    await context.close();
  });

  test('arrows go around, Escape closes and gives the focus back', async () => {
    const { page, context } = await start();
    const button = page.locator('[data-lz-search]');
    await button.focus();
    await page.keyboard.press('Enter');
    await dialog(page).waitFor();
    const first = await active(page);
    await page.keyboard.press('ArrowUp');
    expect(await active(page)).toBe(await dialog(page).getByRole('option').last().textContent());
    await page.keyboard.press('ArrowDown');
    expect(await active(page)).toBe(first);
    expect(await dialog(page).locator('[aria-selected="true"]').count()).toBe(1);
    await page.keyboard.press('Escape');
    await dialog(page).waitFor({ state: 'detached' });
    expect(await button.evaluate(e => e === document.activeElement)).toBe(true);
    await button.click();
    await dialog(page).waitFor();
    await page.mouse.click(5, 600);
    await dialog(page).waitFor({ state: 'detached' });
    await context.close();
  });

  test('records come from the server, once typing stops, and their texts stay texts', async () => {
    const { page, context, asked } = await start();
    await shortcut(page);
    /* Five letters without a pause. Typed from here, a slow machine can pause long enough for a question in between. */
    await page.getByRole('combobox').evaluate((field: HTMLInputElement) => {
      for (const letter of '11077') {
        field.value += letter;
        field.dispatchEvent(new InputEvent('input', { bubbles: true, data: letter }));
      }
    });
    const record = page.getByRole('option', { name: '11077' });
    await record.waitFor();
    expect(asked).toEqual(['11077']);
    expect(await record.locator('mark').first().textContent()).toBe('11077');
    /* An address that is no web page does nothing, and markup in a title is only text. */
    await page.getByRole('option', { name: '11078' }).click();
    await dialog(page).waitFor({ state: 'detached' });
    expect(await page.evaluate(() => (globalThis as unknown as { bad?: number }).bad)).toBe(undefined);
    expect(at(page)).toBe(`/${lang}-products`);
    await shortcut(page);
    await page.keyboard.type('11077');
    await record.waitFor();
    await page.keyboard.press('Enter');
    await page.waitForURL(`**/${lang}-order-11077`);
    await context.close();
  });

  test('nothing found and a server that fails are said in words', async () => {
    const { page, context } = await start();
    await shortcut(page);
    const field = page.getByRole('combobox');
    const spoken = (text: string) => page.waitForFunction(wanted => document.querySelector('.lz-search output')?.textContent.includes(wanted), text);
    await field.fill('zzz');
    await spoken(w.none);
    expect([await field.getAttribute('aria-expanded'), await active(page)]).toEqual(['false', null]);
    await page.keyboard.press('Enter');
    expect(await dialog(page).isVisible()).toBe(true);
    await field.fill('broken');
    await spoken(w.failed);
    await dialog(page).getByText(w.failed).first().waitFor();
    await context.close();
  });

  test('a command runs like its button', async () => {
    const { page, context } = await start();
    await shortcut(page);
    await page.getByRole('combobox').fill('red');
    if (lang === 'ar') await page.getByRole('combobox').fill('هالي ريد');
    await page.getByRole('option', { name: w.red }).click();
    expect(await page.evaluate(() => document.documentElement.dataset['lzTheme'])).toBe('haly-red');
    await context.close();
  });

  test('a press counts also when the records arrive before it is released', async () => {
    const { page, context } = await start();
    let answer = () => {};
    const isAsked = new Promise<void>(asked => {
      void page.route('**/find?*', async route => {
        const later = new Promise<void>(resolve => { answer = resolve; });
        asked();
        await later;
        await route.fulfill({ json: [{ name: w.group, items: [{ title: 'red 1', url: '/red-1', icon: 'cart' }] }] });
      });
    });
    await shortcut(page);
    await page.getByRole('combobox').fill(lang === 'ar' ? 'هالي ريد' : 'red');
    await isAsked;
    await page.getByRole('option', { name: w.red }).hover();
    await page.mouse.down();
    const arrived = page.waitForResponse('**/find?*');
    answer();
    await (await arrived).finished();
    await page.waitForTimeout(200);
    await page.mouse.up();
    await page.waitForFunction(() => document.documentElement.dataset['lzTheme'] === 'haly-red');
    const isAskedAgain = page.waitForRequest('**/find?*');
    /* Whoever moves away before the release chooses nothing, and gets the records. */
    await shortcut(page);
    await page.getByRole('combobox').fill(lang === 'ar' ? 'هالي ريد' : 'red');
    await page.getByRole('option', { name: w.red }).hover();
    await page.mouse.down();
    await isAskedAgain;
    await page.waitForTimeout(400);
    answer();
    await page.getByRole('combobox').hover();
    await page.mouse.up();
    await page.getByRole('option', { name: 'red 1' }).waitFor();
    await context.close();
  });

  test('a Mac shows and uses its own key, a finger sees none', async () => {
    const mac = await start({}, 'MacIntel');
    expect(await mac.page.locator('.lz-search-btn kbd').textContent()).toBe('⌘ K');
    await mac.page.keyboard.press('Control+k');
    await shortcut(mac.page, 'Meta+k');
    await mac.context.close();
    const other = await start();
    expect(await other.page.locator('.lz-search-btn kbd').textContent()).toBe('Ctrl K');
    /* With Arabic letters the same key types another letter. */
    await other.page.evaluate(() => { document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'ن', code: 'KeyK', ctrlKey: true, bubbles: true, cancelable: true })); });
    await dialog(other.page).waitFor();
    await other.context.close();
    const touch = await start({ hasTouch: true, isMobile: true });
    expect(await touch.page.locator('.lz-search-btn kbd').isVisible()).toBe(false);
    await touch.context.close();
  });

  test('on a phone the search fills the width and has a button to close', async () => {
    const { page, context } = await start({ viewport: { width: 390, height: 700 }, hasTouch: true, isMobile: true });
    await page.locator('[data-lz-search]').tap();
    await dialog(page).waitFor();
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(390);
    await dialog(page).getByRole('button', { name: w.close }).tap();
    await dialog(page).waitFor({ state: 'detached' });
    await context.close();
  });

  /* Alone: in Firefox the page that opened last takes the focus from the others. */
  test('an open list stays at its button when the font arrives late', { concurrent: false }, async ({ expect: here }) => {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    let letGo = () => {};
    const late = new Promise<void>(resolve => { letGo = resolve; });
    await page.route('**/*.woff2', async route => {
      await late;
      await route.continue();
    });
    await page.goto(`${server.url}/${lang}-products`, { waitUntil: 'commit' });
    await page.waitForFunction(() => 'stopShell' in globalThis);
    const bell = page.locator('[popovertarget="notices"]');
    await bell.click();
    await page.locator('#notices:popover-open').waitFor();
    const gap = async () => (await page.locator('#notices').boundingBox())!.y - (await bell.boundingBox())!.y;
    await page.waitForFunction(() => document.querySelector<HTMLElement>('#notices')!.style.top !== '');
    letGo();
    await page.evaluate(() => document.fonts.ready);
    /* The font changes the height of the list, and at the foot of the window the height decides the place: 8px above the edge. Safari's engine tells of the font a little later. */
    await here.poll(() => page.locator('#notices').evaluate(list => innerHeight - list.getBoundingClientRect().top - (list as HTMLElement).offsetHeight)).toBeCloseTo(8, 1);
    /* And that is where it opens with the font there. */
    const after = await gap();
    await page.keyboard.press('Escape');
    await page.locator('#notices').waitFor({ state: 'hidden' });
    await bell.click();
    await page.locator('#notices:popover-open').waitFor();
    await here.poll(gap).toBeCloseTo(after, 1);
    await page.close();
  });

  test('notices say how many are new, and reading them changes the number and the words', async () => {
    const { page, context } = await start();
    await page.evaluate(() => {
      const told: unknown[] = [];
      Object.assign(globalThis, { told });
      for (const name of ['lozema:notice', 'lozema:notices']) document.addEventListener(name, event => told.push((event as CustomEvent).detail));
      /* The page stays, so that the state after the press can be read. */
      document.addEventListener('click', event => { if ((event.target as Element).closest('[data-lz-notice]')) event.preventDefault(); });
    });
    const bell = (name: string) => page.getByRole('button', { name, exact: true });
    await bell(w.bell).click();
    const list = page.getByRole('region', { name: w.notices });
    const said = () => list.getByText(w.unread).filter({ visible: true }).count();
    expect(await said()).toBe(3);
    await list.getByRole('link').first().click();
    expect(await said()).toBe(2);
    await bell(w.bellLess).waitFor();
    await list.getByRole('button', { name: w.readAll }).click();
    expect(await said()).toBe(0);
    await bell(w.notices).waitFor();
    expect(await page.locator('.lz-count').isVisible()).toBe(false);
    expect(await list.evaluate(e => e === document.activeElement)).toBe(true);
    expect(await page.evaluate(() => (globalThis as unknown as { told: unknown[] }).told)).toEqual(['1', null]);
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'hidden' });
    await context.close();
  });
});
