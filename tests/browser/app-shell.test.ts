import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* The frame of an application and its look as React components: LZ-NAV-01, LZ-NAV-16 and LZ-FND-08. How the frame itself works is tested in shell.test.ts, and every state of it in frame.test.ts. */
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
  ar: { dashboard: 'لوحة التحكم', products: 'المنتجات', all: 'كل المنتجات', orders: 'الطلبات', sales: 'المبيعات', settings: 'الإعدادات', system: 'إعدادات النظام', side: 'القائمة الجانبية', window: 'يفتح في نافذة جديدة', invoice: 'الفاتورة: بعد الشحن', readAll: 'تحديد الكل كمقروء' },
  en: { dashboard: 'Dashboard', products: 'Products', all: 'All products', orders: 'Orders', sales: 'Sales', settings: 'Settings', system: 'System settings', side: 'Side menu', window: 'opens in a new window', invoice: 'Invoice: after shipping', readAll: 'Mark all as read' },
} as const;

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = async (width = 1300) => {
    /* Each test has cookies of its own. */
    const context = await browser.newContext({ viewport: { width, height: 900 }, reducedMotion: 'reduce' });
    const page = await openExample(context as unknown as Browser, server, 'application', lang);
    /* A page that the browser loaded anew would not have it. */
    await page.evaluate(() => { document.body.dataset['same'] = 'yes'; });
    return page;
  };
  const heard = (page: Page) => page.locator('[data-test="heard"]').innerText();
  const root = (page: Page) => page.evaluate(() => {
    const { lang: language, dir, dataset } = document.documentElement;
    return { language, dir, theme: dataset['lzTheme'], density: dataset['density'], side: document.body.dataset['lzSide'], same: document.body.dataset['same'] };
  });
  const area = (page: Page) => page.locator('.lz-area:visible h2').innerText();

  test('a link opens its page through the router, and the menu shows the section of that page', async ({ expect: within }) => {
    const page = await open();
    await within.poll(() => area(page)).toBe(w.sales);
    await page.getByRole('navigation').getByRole('link', { name: w.products }).click();
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(w.products);
    await within.poll(() => page.locator('.lz-nav [aria-current="page"]').innerText()).toBe(w.products);
    /* The person looks at another section, and then goes on in the first one. */
    await page.getByRole('button', { name: w.settings }).click();
    await within.poll(() => area(page)).toBe(w.settings);
    await page.getByRole('main').getByRole('link', { name: w.all }).click();
    await within.poll(() => area(page)).toBe(w.settings);
    await page.getByRole('link', { name: w.system }).click();
    await page.getByRole('main').getByRole('link', { name: w.all }).click();
    await within.poll(() => area(page)).toBe(w.sales);
    /* A page that is a section by itself has the full width. A section without pages has no icon. */
    await page.getByRole('link', { name: w.dashboard }).click();
    await within.poll(() => root(page)).toMatchObject({ side: 'none', same: 'yes' });
    within(await page.locator('.lz-areas > *').count()).toBe(2);
    await within.poll(() => heard(page)).toBe('/products /products /settings /products /dashboard');
    await page.goBack();
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(w.products);
    await within.poll(() => root(page)).toMatchObject({ side: 'open', same: 'yes' });
    await page.context().close();
  });

  test('a new window, a file, another place on the page and a changed event stay with the browser', async ({ expect: within }) => {
    const page = await open();
    await page.evaluate(() => {
      /* Nothing really opens here. This runs after the frame has decided. */
      window.addEventListener('click', event => { event.preventDefault(); });
    });
    await page.getByRole('main').getByRole('link', { name: `${w.orders} (${w.window})` }).click();
    await page.getByRole('main').getByRole('link', { name: lang === 'ar' ? 'ملف' : 'File' }).click();
    await page.getByRole('main').getByRole('link', { name: w.all }).click({ modifiers: ['Control'] });
    await page.getByRole('main').getByRole('link', { name: /^11077/ }).click();
    within(await heard(page)).toBe('');
    await page.keyboard.press('Home');
    await page.locator('.lz-skip').focus();
    await page.keyboard.press('Enter');
    within(await page.evaluate(() => [document.activeElement?.id, location.hash])).toEqual(['main', '']);
    /* What cannot be used now is no link. */
    within(await page.getByText(w.invoice).evaluate(one => [one.tagName, one.closest('a')])).toEqual(['SPAN', null]);
    within(await page.locator('main a[target="_blank"]').first().getAttribute('rel')).toBe('noopener noreferrer');
    await page.context().close();
  });

  test('on a phone the drawer closes when a page opens, and the quick search opens pages too', async ({ expect: within }) => {
    const page = await open(390);
    await page.locator('.lz-top [data-lz-toggle-side]').click();
    await page.getByRole('dialog').getByRole('link', { name: w.products }).click();
    await within.poll(() => page.getByRole('dialog').count()).toBe(0);
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(w.products);
    await page.keyboard.press('Control+KeyK');
    await page.getByRole('combobox').fill('abc');
    await page.getByRole('option', { name: 'abc 7' }).click();
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(w.system);
    await within.poll(() => heard(page)).toBe('/products /settings');
    await within.poll(async () => (await root(page)).same).toBe('yes');
    await page.context().close();
  });

  test('the look that a person chooses stays, and the one that the application asks for comes first', async ({ expect: within }) => {
    const page = await open();
    const choose = async (id: string) => {
      await page.locator('[popovertarget="shell-looks"]').click();
      await page.locator(`#shell-looks [data-lz-choose-theme="${id}"]`).click();
      await page.keyboard.press('Escape');
    };
    const pressed = () => page.locator('#shell-looks [aria-pressed="true"]').evaluateAll(all => all.map(one => (one as HTMLElement).dataset['lzChooseTheme']));
    await choose('haly-red');
    await within.poll(() => root(page)).toMatchObject({ theme: 'haly-red' });
    await within.poll(() => heard(page)).toBe('look:haly-red');
    /* The application changes it without the list. The cookie still says red. */
    await page.getByRole('button', { name: 'look' }).click();
    await within.poll(async () => (await root(page)).theme).toBe('contrast');
    await within.poll(pressed).toEqual(['contrast']);
    await page.getByRole('main').getByRole('link', { name: w.all }).click();
    await within.poll(async () => (await root(page)).theme).toBe('contrast');
    await within.poll(pressed).toEqual(['contrast']);
    /* Follows the device. */
    await choose('device');
    await within.poll(async () => (await root(page)).theme).toBe('azure-accessible');
    await page.emulateMedia({ colorScheme: 'dark' });
    await within.poll(async () => (await root(page)).theme).toBe('azure-dark');
    within(await pressed()).toEqual(['device']);
    await page.context().close();
  });

  test('language, direction and density reach the page, and a part has its own', async ({ expect: within }) => {
    const page = await open();
    const other = lang === 'ar' ? 'en' : 'ar';
    await within.poll(() => root(page)).toMatchObject({ language: lang, dir: lang === 'ar' ? 'rtl' : 'ltr', density: undefined });
    const part = () => page.locator('.lz-scope').evaluate(one => { const { lang: language, dir, dataset } = one as HTMLElement; return [language, dir, dataset['lzTheme'], dataset['density'], one.textContent]; });
    await within.poll(() => part()).toEqual([other, other === 'ar' ? 'rtl' : 'ltr', 'azure-dark', 'touch', `11077 (${words[other].window})`]);
    await page.locator('[popovertarget="shell-languages"]').click();
    await page.locator(`#shell-languages [lang="${other}"]`).click();
    await within.poll(() => root(page)).toMatchObject({ language: other, dir: other === 'ar' ? 'rtl' : 'ltr' });
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(words[other].orders);
    await within.poll(() => area(page)).toBe(words[other].sales);
    within((await part())[0]).toBe(lang);
    await page.getByRole('button', { name: 'density' }).click();
    await within.poll(async () => (await root(page)).density).toBe('compact');
    await page.getByRole('button', { name: 'density' }).click();
    await within.poll(async () => (await root(page)).density).toBeUndefined();
    await page.context().close();
  });

  test('notices are read one by one or all at once, and the menu says when it closes', async ({ expect: within }) => {
    const page = await open();
    const count = () => page.locator('.lz-count').evaluate(one => [one.textContent, (one as HTMLElement).hidden]);
      await within.poll(() => count()).toEqual(['2', false]);
    await page.locator('[popovertarget="shell-notices"]').click();
    await page.locator('[data-lz-notice="2"]').click();
    await within.poll(count).toEqual(['1', false]);
    await within.poll(() => page.getByRole('heading', { level: 1 }).innerText()).toBe(w.products);
    if (!(await page.locator('#shell-notices').isVisible())) await page.locator('[popovertarget="shell-notices"]').click();
    await page.getByRole('button', { name: w.readAll }).click();
    await within.poll(count).toEqual(['0', true]);
    await within.poll(() => page.locator('.lz-notice-new').count()).toBe(0);
    await page.keyboard.press('Escape');
    await page.locator('.lz-side-end [data-lz-toggle-side]').click();
    await within.poll(async () => (await root(page)).side).toBe('closed');
    /* It stays closed on the next page. */
    await page.getByRole('main').getByRole('link', { name: w.all }).click();
    await within.poll(async () => (await root(page)).side).toBe('closed');
    within((await heard(page)).split(' ').filter(one => !one.startsWith('/'))).toEqual(['notice:2', 'all', 'side:closed']);
    await page.context().close();
  });

  test('an application that takes the frame away leaves nothing behind, also with the drawer open', async ({ expect: within }) => {
    const page = await open(390);
    await page.locator('.lz-top [data-lz-toggle-side]').click();
    await page.getByRole('dialog').waitFor();
    await page.getByRole('button', { name: 'end', includeHidden: true }).evaluate(one => { (one as HTMLElement).click(); });
    await page.getByText('closed').waitFor();
    await within.poll(() => page.evaluate(() => [document.querySelectorAll('dialog, .lz-tip, .lz-side').length, document.body.className, document.body.dataset['lzSide']])).toEqual([0, '', undefined]);
    await page.context().close();
  });
});
