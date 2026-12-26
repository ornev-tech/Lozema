import type { Browser, BrowserContext, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { shellPage } from '../../docs/library/examples/shell.mjs';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* IM-03.2. The frame of every page, from plain HTML. Each address is a page of its own, as in the real application. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
type Lang = 'ar' | 'en';
const PAGES = ['home', 'products', 'orders', 'users', 'audit', 'settings', 'library', 'sign-in'];
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
  for (const lang of ['ar', 'en'] as const)
    for (const current of PAGES)
      for (const [name, side, sections] of [['open', 'open', true], ['closed', 'closed', true], ['list', 'closed', false]] as const)
        server.pages.set(
          `/${name}-${lang}-${current}`,
          `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly"><meta name="viewport" content="width=device-width"><title>${current}</title><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css">${shellPage(lang, { current, side, sections, at: `/${name}-${lang}-` })}</html>`,
        );
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const visit = async (page: Page, address: string) => {
  await page.goto(`${server.url}/${address}`);
  await page.waitForFunction(() => 'stopShell' in globalThis);
};
const open = async (address: string, width = 1300, options: BrowserContextOptions = {}): Promise<{ page: Page; context: BrowserContext }> => {
  const context = await browser.newContext({ viewport: { width, height: 800 }, reducedMotion: 'reduce', ...options });
  const page = await context.newPage();
  await visit(page, address);
  return { page, context };
};
const words = {
  ar: { menu: 'القائمة الجانبية', back: 'الرجوع إلى الصفحة السابقة', main: 'القائمة الرئيسية', sales: 'المبيعات', people: 'الأشخاص والصلاحيات', settings: 'الإعدادات', dashboard: 'لوحة التحكم', find: 'ابحث في الصفحات', none: 'لا توجد صفحة بهذا الاسم', products: 'المنتجات', typed: 'orders', orders: 'الطلبات', users: 'المستخدمون', audit: 'سجل التدقيق', account: 'حساب منى أحمد', theme: 'المظهر', red: 'هالي ريد', contrast: 'تباين عالٍ', device: 'مثل الجهاز', out: 'تسجيل الخروج' },
  en: { menu: 'Side menu', back: 'Back to the previous page', main: 'Main menu', sales: 'Sales', people: 'People and rights', settings: 'Settings', dashboard: 'Dashboard', find: 'Find a page', none: 'No page has this name', products: 'Products', typed: 'الطلبات', orders: 'Orders', users: 'Users', audit: 'Audit log', account: 'Account of Mona Ahmed', theme: 'Theme', red: 'Haly Red', contrast: 'High contrast', device: 'Same as the device', out: 'Sign out' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', (lang: Lang) => {
  const w = words[lang];
  const button = (page: Page, name: string) => page.getByRole('button', { name, exact: true });
  const menuButton = (page: Page) => page.locator('.lz-top [data-lz-toggle-side]');
  const arrows = (page: Page) => page.locator('.lz-side-end > [data-lz-toggle-side]');
  const isFocused = (one: ReturnType<Page['locator']>) => one.evaluate(e => e === document.activeElement);
  const sideWidth = (page: Page) => page.locator('.lz-shell > .lz-side').evaluate(e => e.getBoundingClientRect().width);
  const at = (page: Page) => new URL(page.url()).pathname.replace(/^\/(open|closed|list)-(ar|en)-/, '');

  test('the header is always there, nothing overlaps and nothing scrolls sideways', async () => {
    for (const width of [320, 390, 768, 992, 1199, 1200, 1440]) {
      const { page, context } = await open(`open-${lang}-products`, width);
      await page.evaluate(() => { document.querySelector<HTMLElement>('main')!.style.setProperty('block-size', '3000px'); window.scrollTo(0, 900); });
      const result = await page.evaluate(() => {
        const box = (e: Element) => e.getBoundingClientRect();
        const parts = [...document.querySelectorAll('.lz-top :is(button, a), .lz-side :is(.lz-logo, .lz-side-own button)')].filter(e => e.checkVisibility() && !e.closest('[popover]')).map(box);
        const overlaps = parts.flatMap((a, i) => parts.slice(i + 1).filter(b => a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1).map(b => `${a.left}-${a.right} ${b.left}-${b.right}`));
        const { top, height } = box(document.querySelector('.lz-top')!);
        return { top, height, overlaps, sideways: document.documentElement.scrollWidth > innerWidth, inside: parts.every(p => p.left >= 0 && p.right <= innerWidth) };
      });
      expect([width, result]).toEqual([width, { top: 0, height: width < 992 ? 48 : 56, overlaps: [], sideways: false, inside: true }]);
      await context.close();
    }
  });

  test('the side menu has the agreed widths, and its icons alone from 992 to 1199', async () => {
    for (const [width, expected] of [[1440, 366], [1382, 366], [1300, 284], [1200, 264], [1199, 56], [992, 56], [991, 0]] as const) {
      const { page, context } = await open(`open-${lang}-products`, width);
      expect([width, await sideWidth(page)]).toEqual([width, expected]);
      await context.close();
    }
  });

  test('the two arrows at the foot close the panel and open it again, and the choice is kept', async () => {
    const { page, context } = await open(`open-${lang}-products`);
    const saved = async () => (await context.cookies()).find(c => c.name === 'lozema-side')?.value;
    /* The arrows stand between the sections and the settings, and the header does not repeat them. */
    const [two, settings] = [(await arrows(page).boundingBox())!, (await button(page, w.settings).boundingBox())!];
    expect([await menuButton(page).isVisible(), two.x, settings.y - two.y < 60, settings.y > two.y]).toEqual([false, settings.x, true, true]);
    expect([await arrows(page).getAttribute('aria-expanded'), await arrows(page).getAttribute('aria-label')]).toEqual(['true', w.menu]);
    const turned = () => arrows(page).locator('.lz-icon').first().evaluate(e => getComputedStyle(e).rotate);
    expect(await turned()).toBe('none');
    /* One arrow stands in the bar, the way back. The name of the section has none beside it. */
    expect(await page.locator('.lz-area > header :is(button, a)').count()).toBe(0);
    await arrows(page).click();
    expect([await sideWidth(page), await arrows(page).getAttribute('aria-expanded'), await isFocused(arrows(page)), await menuButton(page).isVisible()]).toEqual([56, 'false', true, false]);
    await expect.poll(turned).toBe('180deg');
    expect((await context.cookies()).find(c => c.name === 'lozema-side')).toMatchObject({ value: 'closed', sameSite: 'Lax', path: '/' });
    await page.keyboard.press('Enter');
    expect([await sideWidth(page) > 200, await saved(), await arrows(page).getAttribute('aria-expanded'), await isFocused(arrows(page))]).toEqual([true, 'open', 'true', true]);
    await arrows(page).click();
    expect([await sideWidth(page), await saved(), await isFocused(arrows(page))]).toEqual([56, 'closed', true]);
    await context.close();
  });

  test('the bar above the side menu and the header are one piece: one color, one height and no line between them', async () => {
    for (const start of ['open', 'list']) {
      const { page, context } = await open(`${start}-${lang}-products`);
      if (start === 'list') await arrows(page).click();
      expect(await sideWidth(page)).toBeGreaterThan(200);
      for (const theme of ['azure-accessible', 'azure-classic', 'azure-dark', 'haly', 'haly-red', 'lozema-white', 'contrast']) {
        for (const header of ['', 'menu']) {
          await page.evaluate(([name, color]) => { document.documentElement.dataset['lzTheme'] = name; if (color) document.body.dataset['lzHeader'] = color; else delete document.body.dataset['lzHeader']; }, [theme, header]);
          const seen = () => page.evaluate(() => {
            const [side, top, nav] = [document.querySelector('.lz-side')!, document.querySelector('.lz-top')!, document.querySelector('.lz-nav')!];
            const look = (style: CSSStyleDeclaration) => [style.backgroundColor, style.boxShadow, style.borderInlineEndWidth];
            const [a, b] = [side.getBoundingClientRect(), top.getBoundingClientRect()];
            return {
              isOneLook: JSON.stringify(look(getComputedStyle(side, '::after'))) === JSON.stringify(look(getComputedStyle(top))),
              gap: getComputedStyle(side).direction === 'rtl' ? a.left - b.right : b.left - a.right,
              edge: getComputedStyle(side).borderInlineEndWidth,
              /* The pages, with their line and their scroll bar, begin below it. */
              pages: nav.getBoundingClientRect().top - b.bottom,
            };
          });
          await expect.poll(seen, { message: `${start} ${theme} ${header}` }).toEqual({ isOneLook: true, gap: 0, edge: '0px', pages: 0 });
        }
      }
      if (start === 'open') {
        /* The name of the section stays there while its pages scroll. */
        const place = await page.evaluate(() => {
          document.querySelector<HTMLElement>('.lz-area:not([hidden]) > a')!.style.marginBlockEnd = '2000px';
          document.querySelector('.lz-nav')!.scrollTop = 500;
          const box = document.querySelector('.lz-area:not([hidden]) > header')!.getBoundingClientRect();
          return [document.querySelector('.lz-nav')!.scrollTop, box.top, box.height, box.width];
        });
        expect(place).toEqual([500, 0, 56, await sideWidth(page) - 56]);
      }
      await context.close();
    }
  });

  test('the rail has an icon for each section, and beside it stand the pages of one section only', async () => {
    const { page, context } = await open(`open-${lang}-products`);
    const menu = page.getByRole('navigation', { name: w.main });
    const icon = (name: string) => button(page, name);
    const names = () => menu.getByRole('link').evaluateAll(links => links.map(link => link.querySelector('span')!.textContent));
    expect(await names()).toEqual([w.products, w.orders]);
    expect(await menu.getByRole('heading').allInnerTexts()).toEqual([w.sales]);
    expect([await icon(w.sales).getAttribute('aria-expanded'), await icon(w.sales).getAttribute('aria-current')]).toEqual(['true', 'true']);
    await icon(w.people).click();
    expect([await names(), at(page)]).toEqual([[w.users, w.audit], 'products']);
    expect([await icon(w.sales).getAttribute('aria-expanded'), await icon(w.people).getAttribute('aria-expanded'), await icon(w.people).evaluate(e => e === document.activeElement)]).toEqual(['false', 'true', true]);
    /* The settings stand at the foot, and below them the notices and the person. */
    const [settings, account] = [(await icon(w.settings).boundingBox())!, (await icon(w.account).boundingBox())!];
    expect([settings.y > 400, account.y >= settings.y + settings.height, account.y + account.height <= 800]).toEqual([true, true, true]);
    await icon(w.settings).press('Enter');
    expect(await names()).toEqual([w.settings]);
    /* Pressing the icon of what shows closes it, and any icon opens the menu again. */
    await icon(w.settings).press('Enter');
    expect([await sideWidth(page), await menu.isVisible(), (await context.cookies()).find(c => c.name === 'lozema-side')?.value]).toEqual([56, false, 'closed']);
    await icon(w.sales).click();
    expect([await names(), await sideWidth(page) > 200]).toEqual([[w.products, w.orders], true]);
    await arrows(page).click();
    expect([await sideWidth(page), await icon(w.sales).getAttribute('aria-expanded'), await isFocused(arrows(page))]).toEqual([56, 'false', true]);
    await context.close();
  });

  test('the field of a section finds its pages by their names in both languages', async () => {
    const { page, context } = await open(`open-${lang}-products`);
    const links = page.getByRole('navigation', { name: w.main }).getByRole('link');
    const field = page.getByRole('textbox', { name: w.find });
    const none = page.locator('.lz-area:not([hidden]) [data-lz-no-page]');
    await field.fill(w.typed);
    expect([await links.count(), await none.innerText()]).toEqual([1, '']);
    await field.fill('zzz');
    expect([await links.count(), await none.innerText()]).toEqual([0, w.none]);
    await field.press('Escape');
    expect([await field.inputValue(), await links.count(), await none.innerText()]).toEqual(['', 2, '']);
    /* Another section starts with all of its pages, and so does this one the next time. */
    await field.fill('zzz');
    await button(page, w.people).click();
    await button(page, w.sales).click();
    expect([await field.inputValue(), await links.count()]).toEqual(['', 2]);
    await context.close();
  });

  test('a page that is a section by itself has the full width, and the pages of a section open above it', async () => {
    const { page, context } = await open(`open-${lang}-home`);
    const mainWidth = () => page.locator('main').evaluate(e => e.getBoundingClientRect().width);
    const before = await mainWidth();
    expect([await sideWidth(page), before]).toEqual([56, 1300 - 56]);
    expect(await page.locator('.lz-areas').getByRole('link', { name: w.dashboard, exact: true }).getAttribute('aria-current')).toBe('page');
    await button(page, w.sales).click();
    const drawer = page.locator('dialog.lz-drawer');
    const box = (await drawer.boundingBox())!;
    expect([await mainWidth(), box.y, await drawer.getByRole('link', { name: w.orders }).isVisible()]).toEqual([before, 0, true]);
    /* The icons go on working there. */
    await button(page, w.people).click();
    expect([await drawer.count(), await drawer.getByRole('link', { name: w.users }).isVisible(), await drawer.getByRole('link', { name: w.orders }).isVisible()]).toEqual([1, true, false]);
    await page.keyboard.press('Escape');
    expect([await drawer.count(), await button(page, w.sales).evaluate(e => e === document.activeElement), await mainWidth()]).toEqual([0, true, before]);
    /* The arrows open and close the pages there too. */
    await arrows(page).click();
    expect([await drawer.count(), await arrows(page).getAttribute('aria-expanded'), await mainWidth()]).toEqual([1, 'true', before]);
    await arrows(page).click();
    expect([await drawer.count(), await arrows(page).getAttribute('aria-expanded'), await isFocused(arrows(page))]).toEqual([0, 'false', true]);
    /* It was not a choice about the other pages. */
    expect((await context.cookies()).find(c => c.name === 'lozema-side')).toBeUndefined();
    await button(page, w.sales).click();
    await drawer.getByRole('link', { name: w.orders }).click();
    await page.waitForURL('**orders');
    expect(await sideWidth(page)).toBeGreaterThan(200);
    await context.close();
  });

  test('from 992 to 1199 an icon opens its pages above the content, and on a phone in the drawer', async () => {
    const { page, context } = await open(`open-${lang}-products`, 1100);
    const drawer = page.locator('dialog.lz-drawer');
    await button(page, w.people).click();
    expect([await drawer.getByRole('link', { name: w.users }).isVisible(), await page.locator('main').evaluate(e => e.getBoundingClientRect().width)]).toEqual([true, 1100 - 56]);
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 390, height: 800 });
    await menuButton(page).click();
    expect(await drawer.getByRole('link', { name: w.orders }).isVisible()).toBe(true);
    await button(page, w.settings).click();
    await drawer.getByRole('link', { name: w.settings }).click();
    await page.waitForURL('**settings');
    await context.close();
  });

  test('with the menu closed each icon of a section says its name', async () => {
    const { page, context } = await open(`closed-${lang}-products`);
    const people = button(page, w.people);
    await people.hover();
    const tip = page.locator('.lz-tip:popover-open');
    expect(await tip.textContent()).toBe(w.people);
    const [a, b] = [(await tip.boundingBox())!, (await people.boundingBox())!];
    expect(lang === 'ar' ? a.x + a.width <= b.x + 1 : a.x >= b.x + b.width - 1).toBe(true);
    await context.close();
  });

  test('the name of an icon goes when the window gets another size, and never covers the button of the menu', async () => {
    const { page, context } = await open(`open-${lang}-products`, 1100);
    /* The drawer gives the focus back to the icon that opened it, and the keyboard shows its name. */
    await button(page, w.people).press('Enter');
    await page.keyboard.press('Escape');
    const tip = page.locator('.lz-tip:popover-open');
    await tip.waitFor();
    expect(await tip.textContent()).toBe(w.people);
    await page.setViewportSize({ width: 390, height: 800 });
    await expect.poll(() => tip.count()).toBe(0);
    await menuButton(page).click();
    expect(await page.locator('dialog.lz-drawer').getByRole('link', { name: w.orders }).isVisible()).toBe(true);
    await context.close();
  });

  test('in one list, every page can be reached with the menu closed, and each icon says its name', async () => {
    const { page, context } = await open(`list-${lang}-products`);
    const menu = page.getByRole('navigation', { name: w.main });
    expect(await menu.getByRole('link').count()).toBe(6);
    expect(await menu.locator('[aria-current="page"]').count()).toBe(1);
    const users = menu.getByRole('link', { name: w.users });
    await users.hover();
    const tip = page.locator('.lz-tip:popover-open');
    expect(await tip.textContent()).toBe(w.users);
    const [a, b] = [(await tip.boundingBox())!, (await users.boundingBox())!];
    expect(lang === 'ar' ? a.x + a.width <= b.x + 1 : a.x >= b.x + b.width - 1).toBe(true);
    await page.keyboard.press('Escape');
    expect(await tip.count()).toBe(0);
    await users.click();
    await page.waitForURL('**users');
    await context.close();
  });

  test('below 1200 the menu opens as a drawer from the start side; the page behind is locked', async () => {
    for (const width of [390, 1100]) {
      const { page, context } = await open(`open-${lang}-products`, width);
      /* On a tablet the icons stand there, and they open it. */
      const opener = width < 992 ? menuButton(page) : button(page, w.sales);
      expect(await menuButton(page).isVisible()).toBe(width < 992);
      await opener.click();
      const drawer = page.getByRole('dialog', { name: width < 992 ? w.menu : w.sales });
      const box = (await drawer.boundingBox())!;
      expect(box.width).toBeLessThan(width);
      expect(lang === 'ar' ? Math.round(box.x + box.width) : box.x).toBe(lang === 'ar' ? width : 0);
      expect(await page.evaluate(() => [getComputedStyle(document.documentElement).overflowY, document.activeElement?.getAttribute('aria-current')])).toEqual(['hidden', width < 992 ? 'page' : 'true']);
      for (let i = 0; i < 12; i++) {
        await page.keyboard.press('Tab');
        expect(await page.evaluate(() => document.activeElement === document.body || document.activeElement!.closest('dialog') !== null)).toBe(true);
      }
      await page.keyboard.press('Escape');
      expect([await drawer.count(), await opener.evaluate(e => e === document.activeElement), await page.locator('.lz-shell > .lz-side').count()]).toEqual([0, true, 1]);
      await opener.click();
      await page.mouse.click(lang === 'ar' ? 5 : width - 5, 400);
      expect(await drawer.count()).toBe(0);
      await opener.click();
      await drawer.getByRole('link', { name: w.orders }).click();
      await page.waitForURL('**orders');
      await context.close();
    }
  });

  test('the back arrow stays in the application, passes the sign-in page and can be stopped', async () => {
    const { page, context } = await open(`open-${lang}-home`);
    expect(await button(page, w.back).isDisabled()).toBe(true);
    /* Opened from a link in a message: there is nothing before it, so the arrow goes home. */
    const second = await context.newPage();
    await visit(second, `open-${lang}-orders`);
    await button(second, w.back).click();
    await second.waitForURL('**home');
    /* After signing in, the page before is the sign-in page. */
    const third = await context.newPage();
    await visit(third, `open-${lang}-sign-in`);
    await visit(third, `open-${lang}-orders`);
    await button(third, w.back).click();
    await third.waitForURL('**home');
    await visit(page, `open-${lang}-products`);
    await visit(page, `open-${lang}-orders`);
    await page.evaluate(() => document.addEventListener('lozema:leave', event => event.preventDefault(), { once: true }));
    await button(page, w.back).click();
    expect(at(page)).toBe('orders');
    await button(page, w.back).click();
    await page.waitForURL('**products');
    await context.close();
  });

  test('the first Tab stop leads past the menus into the content', async () => {
    const { page, context } = await open(`open-${lang}-products`);
    await page.keyboard.press('Tab');
    const skip = page.locator('.lz-skip');
    expect([await skip.evaluate(e => e === document.activeElement), (await skip.boundingBox())!.y >= 0]).toEqual([true, true]);
    await page.keyboard.press('Enter');
    expect(await page.evaluate(() => document.activeElement?.id)).toBe('main');
    for (const role of ['banner', 'main'] as const) expect(await page.getByRole(role).count()).toBe(1);
    expect(await page.getByRole('navigation').count()).toBe(3);
    await context.close();
  });

  test('the list of the person opens beside the app menu, on a phone under its button, and works with the keyboard', async () => {
    for (const width of [1300, 390]) {
      const { page, context } = await open(`open-${lang}-products`, width);
      const account = button(page, w.account);
      await account.press('Enter');
      const list = page.locator('#account');
      /* The browser reports an open list a moment after it opens, and only then the list gets its place. */
      await page.waitForFunction(() => document.getElementById('account')!.style.top !== '');
      const [a, b] = [(await list.boundingBox())!, (await account.boundingBox())!];
      const away = width < 992 ? a.y >= b.y + b.height : lang === 'ar' ? a.x + a.width <= b.x : a.x >= b.x + b.width;
      expect([away, a.x >= 0, a.x + a.width <= width, a.y + a.height <= 800]).toEqual([true, true, true, true]);
      await page.keyboard.press('ArrowDown');
      await page.keyboard.press('ArrowUp');
      expect(await page.evaluate(() => document.activeElement?.textContent)).toBe(w.out);
      /* Signing out changes something on the server, so it is a form and not a link. */
      expect(await page.evaluate(() => (document.activeElement as HTMLButtonElement).form?.method)).toBe('post');
      await page.keyboard.press('Escape');
      expect([await list.isVisible(), await account.evaluate(e => e === document.activeElement)]).toEqual([false, true]);
      await context.close();
    }
  });

  test('a theme is shown at once, kept, and reported to the page', async () => {
    const { page, context } = await open(`open-${lang}-products`, 1300, { colorScheme: 'dark' });
    await page.evaluate(() => document.addEventListener('lozema:theme', event => { (globalThis as unknown as { told: unknown }).told = (event as CustomEvent).detail; }));
    const shown = () => page.evaluate(() => document.documentElement.dataset['lzTheme']);
    const choose = async (name: string) => {
      await button(page, w.theme).click();
      await page.locator('#looks').getByRole('button', { name }).click();
      expect(await page.locator('#looks').getByRole('button', { name }).getAttribute('aria-pressed')).toBe('true');
      await page.keyboard.press('Escape');
      return shown();
    };
    expect(await choose(w.red)).toBe('haly-red');
    expect(await page.evaluate(() => (globalThis as unknown as { told: unknown }).told)).toEqual({ theme: 'haly-red' });
    expect(await choose(w.contrast)).toBe('contrast');
    expect(await choose(w.device)).toBe('azure-dark');
    await page.emulateMedia({ colorScheme: 'light' });
    await page.waitForFunction(() => document.documentElement.dataset['lzTheme'] === 'haly-red');
    await page.reload();
    await page.waitForFunction(() => 'stopShell' in globalThis);
    expect(await shown()).toBe('haly-red');
    await context.close();
  });

  test('the name of a button is gone at once when the keyboard goes on, so it never covers the next control', async () => {
    const { page, context } = await open(`open-${lang}-products`);
    await page.keyboard.press('Tab');
    await page.evaluate(() => { document.querySelector<HTMLElement>('.lz-top [data-lz-back]')!.focus(); });
    await page.locator('.lz-tip:popover-open').waitFor();
    expect(await page.evaluate(() => {
      document.querySelector<HTMLElement>('.lz-search-btn')!.focus();
      return document.querySelectorAll('.lz-tip:popover-open').length;
    })).toBe(0);
    await context.close();
  });

  test('the name of a button stays away from its open list, and closing the list makes no error', async () => {
    const { page, context } = await open(`open-${lang}-products`, 390);
    const errors: string[] = [];
    page.on('pageerror', error => errors.push(error.message));
    const account = button(page, w.account);
    const [list, name] = [page.locator('#account'), page.locator('.lz-tip')];
    const frame = () => page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    await account.hover();
    await name.waitFor();
    await account.click();
    await page.mouse.move(5, 500);
    await account.hover();
    await frame();
    expect([await list.isVisible(), await name.isVisible()]).toEqual([true, false]);
    await list.getByRole('button', { name: w.red }).click();
    await page.keyboard.press('Escape');
    await list.waitFor({ state: 'hidden' });
    await frame();
    expect(await account.evaluate(e => e === document.activeElement)).toBe(true);
    /* The keyboard opens it too, while the name shows. */
    await account.press('Enter');
    await frame();
    expect([await list.isVisible(), await name.isVisible()]).toEqual([true, false]);
    expect(errors).toEqual([]);
    await context.close();
  });

  test('the strip keeps its color when the application has one area', async () => {
    const { page, context } = await open(`list-${lang}-products`);
    const color = await page.evaluate(() => {
      document.querySelector('.lz-areas')!.remove();
      return getComputedStyle(document.querySelector('.lz-side')!, '::before').backgroundColor;
    });
    /* Haly Teal has a brown app menu and a white header. */
    expect(color).toBe('rgb(71, 66, 62)');
    await context.close();
  });
});
