import fs from 'node:fs';
import path from 'node:path';
import type { Browser, ElementHandle, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, test } from 'vitest';
import { SCENES } from '../app-pictures/pages.ts';
import { isChromium, launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { underlines } from '../lib/underlines.mjs';
import { THEMES } from '../visual/scenes.mjs';
import { LANGUAGES, open, sql } from './app.ts';
import { findings, narrow, outOfSight, rest, walk } from './barriers.ts';

/* QA-03.2: every page of the application as somebody meets it who uses only the keyboard, a screen reader, large text or a narrow
   window. Only in Chromium: Safari's Tab key passes over links and buttons unless a setting of the Mac says otherwise. The numbers go to artifacts/every-page.jsonl, from where docs/ACCESSIBILITY-AND-SPEED.md has them. */
const NUMBERS = path.join(ROOT, 'artifacts/every-page.jsonl');
/* Pages that only an address in a message leads to are not in the menu. The steps of an order have a test of their own (order-keyboard). */
const EXTRA = ['/account/notices/choices', '/account/confirm-password', '/account/invitation'];
const PAGES = [
  ...new Set(SCENES.filter(scene => !scene.act && !scene.look && scene.person === undefined).map(scene => scene.address)),
  '/account/sign-in', ...EXTRA,
];
const SIGNED_OUT = ['/account/sign-in', '/account/invitation'];
/* A card or a few words in the middle of the window, without menus. */
const WITHOUT_FRAME = [...SIGNED_OUT, '/nothing-here'];

let browser: Browser;
let records: { product: number; order: number; person: number };
beforeAll(async () => {
  browser = await launch();
  records = sql(`SELECT json_build_object('product', (SELECT min("ProductId") FROM "Products"), 'order', (SELECT min("OrderId") FROM "Orders"), 'person', (SELECT "UserId" FROM "Users" WHERE "Username" = 'demo-editor'))`);
  fs.mkdirSync(path.dirname(NUMBERS), { recursive: true });
  fs.rmSync(NUMBERS, { force: true });
});
afterAll(async () => { await browser?.close(); });

async function arrive(address: string, lang: 'ar' | 'en'): Promise<Page> {
  const view = { viewport: { width: 1280, height: 800 } };
  const to = address.replace('{product}', String(records.product)).replace('{order}', String(records.order)).replace('{person}', String(records.person));
  const page = SIGNED_OUT.includes(address)
    ? await (await browser.newContext({ ...view, baseURL: inject('app').url, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, reducedMotion: 'reduce', locale: lang })).newPage()
    : await open(browser, `app-${lang}`, '/health/live', view);
  await page.goto(to);
  if (await page.evaluate(() => document.documentElement.lang) !== lang)
    await Promise.all([page.waitForEvent('load'), page.click(`button[name=language][value=${lang}]`)]);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !document.querySelector('.host-waiting, .host-late, #filters:empty'));
  /* Only then what was out of sight comes into view, and in a new browser that takes a moment. */
  await rest(page);
  return page;
}

test.runIf(isChromium)('a planted fault of each kind is found', async () => {
  const page = await arrive('/account/profile', 'en');
  await page.evaluate(() => {
    const main = document.querySelector('main')!;
    main.insertAdjacentHTML('afterbegin', '<div class="planted-cut"><button>No ring here</button></div><button class="planted-away">Not in sight</button><p class="planted-wide">Too wide for a phone</p>');
    const style = new CSSStyleSheet();
    style.replaceSync('.planted-cut { overflow: hidden; inline-size: fit-content; } .planted-cut button { display: block; margin: 0; } .planted-away { position: fixed; inset-inline-start: -900px; } .planted-wide { inline-size: 700px; text-align: end; }');
    document.adoptedStyleSheets.push(style);
  });
  const { faults } = await walk(page);
  expect(faults.filter(fault => fault.includes('No ring here')).join()).toContain('no ring');
  expect(faults.filter(fault => fault.includes('Not in sight')).join()).toContain('not in sight');
  await page.setViewportSize({ width: 320, height: 640 });
  expect((await outOfSight(page)).join()).toMatch(/too wide.*out of sight: Too wide for a phone/);
  await page.context().close();
});

describe.runIf(isChromium).each(LANGUAGES)('%s', lang => {
  test.each(PAGES)('%s', async address => {
    const page = await arrive(address, lang);
    const problems: string[] = [];
    const { stops, faults } = await walk(page);
    problems.push(...faults);
    expect(await page.evaluate(() => document.getAnimations().filter(one => Number(one.effect?.getComputedTiming().duration) > 10).length), 'moves although nobody wants it').toBe(0);

    problems.push(...await findings(page));
    /* The content uses the whole width beside the menus, also on a large screen. */
    if (!WITHOUT_FRAME.includes(address)) {
      await page.setViewportSize({ width: 1920, height: 1000 });
      expect(await page.evaluate(() => {
        const main = document.querySelector('.lz-main')!;
        const [style, box, parts] = [getComputedStyle(main), main.getBoundingClientRect(), [...main.children].filter(part => part.checkVisibility()).map(part => part.getBoundingClientRect().width)];
        const free = innerWidth - box.width - document.querySelector('.lz-side')!.getBoundingClientRect().width;
        return [Math.round(free), Math.round(box.width - Number.parseFloat(style.paddingLeft) - Number.parseFloat(style.paddingRight) - Math.max(...parts))];
      }), 'pixels that stay empty beside the page and in it').toEqual([0, 0]);
      await page.setViewportSize({ width: 1280, height: 800 });
    }
    problems.push(...(await underlines(page)).map(one => `underlined: ${one}`));
    /* The check of the pictures (tests/app-pictures) looks at the other pages in every theme. */
    if (EXTRA.includes(address)) for (const theme of THEMES) {
      await page.evaluate(name => { document.documentElement.dataset['lzTheme'] = name; }, theme);
      await rest(page);
      problems.push(...(await findings(page, true)).map(fault => `${theme}: ${fault}`));
    }
    problems.push(...await narrow(page));
    fs.appendFileSync(NUMBERS, `${JSON.stringify({ lang, address, stops, problems })}\n`);
    expect(problems).toEqual([]);
    await page.context().close();
  });
});

/* What opens on each page, beside everything that says so itself with aria-haspopup. The hint of a button (lz-tip) comes back with the
   focus and is not meant here. */
/* On a wide screen the main button of a page stands in the header. */
const ADD = ':is(main, .lz-top-actions) .lz-btn-main:visible';
const OPENERS: { address: string; more?: string | RegExp }[] = [
  { address: '/dashboard', more: '.lz-top [popovertarget]:visible, .lz-top [aria-haspopup]:visible, .lz-side-own [popovertarget]:visible' },
  { address: '/products', more: /^(استيراد منتجات|Import products)$/ },
  { address: '/products/{product}', more: /^(حذف|Delete)$/ },
  { address: '/orders' }, { address: '/orders?order={order}' }, { address: '/orders/new', more: '#Lines' },
  { address: '/categories', more: ADD },
  { address: '/refunds' }, { address: '/stock-movements' },
  { address: '/warehouses', more: ADD },
  { address: '/reports' },
  { address: '/people', more: ADD },
  { address: '/invitations', more: ADD },
  { address: '/roles', more: ADD },
  { address: '/audit' },
  { address: '/audit/retention', more: /^(تعليق جديد|New hold)$/ },
];

const inside = (page: Page) => page.evaluate(() => Boolean(document.activeElement!.closest('dialog[open], [popover]')));

describe.runIf(isChromium).each(LANGUAGES)('what opens, %s', lang => {
  test.each(OPENERS)('$address', async ({ address, more }) => {
    const page = await arrive(address, lang);
    const problems: string[] = [];
    const own = more === undefined ? [] : await (typeof more === 'string' ? page.locator(more) : page.getByRole('button', { name: more })).elementHandles();
    /* One row stands for the others, but each kind of button in it is tried. */
    const all = [...own, ...await page.locator(':is(main, .lz-top-actions) [aria-haspopup]:visible').elementHandles()];
    const met = new Set<string>();
    for (const opener of all) {
      const name = await (opener as ElementHandle<HTMLElement>).evaluate(node => {
        const cell = node.closest('.slick-cell');
        return cell ? `row, ${[...cell.classList].find(one => /^l\d/.test(one))}` : (node.ariaLabel ?? node.textContent!).trim();
      });
      if (met.has(name)) continue;
      met.add(name);
      await opener.focus();
      await page.keyboard.press('Enter');
      try { await page.waitForFunction(() => document.querySelector('dialog[open], :popover-open:not(.lz-tip)'), undefined, { timeout: 5000 }); } catch { problems.push(`${name}: nothing opens`); continue; }
      await page.waitForLoadState('networkidle');
      await rest(page);
      /* The menus of the header are lists right after their button, where the next Tab leads. The others take the focus. */
      if (await (opener as ElementHandle<HTMLElement>).evaluate(node => node.hasAttribute('popovertarget'))) await page.keyboard.press('Tab');
      if (!await inside(page)) problems.push(`${name}: the focus stays outside`);
      problems.push(...(await findings(page)).map(fault => `${name}: ${fault}`));
      if (await page.evaluate(() => Boolean(document.activeElement!.closest('dialog[open]')))) {
        const { faults } = await walk(page, 12);
        problems.push(...faults.map(fault => `${name}: ${fault}`));
        if (!await page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement!.closest('dialog[open]')))) problems.push(`${name}: the focus leaves the dialog`);
      }
      await page.keyboard.press('Escape');
      try { await page.waitForFunction(() => !document.querySelector('dialog[open], :popover-open:not(.lz-tip)'), undefined, { timeout: 5000 }); } catch { problems.push(`${name}: Escape does not close it`); break; }
      if (!await opener.evaluate(async node => { await new Promise(done => { setTimeout(done, 50); }); return document.activeElement === node; })) problems.push(`${name}: the focus does not come back`);
    }
    fs.appendFileSync(NUMBERS, `${JSON.stringify({ lang, address, opened: met.size, problems })}\n`);
    expect(met.size).toBeGreaterThan(0);
    expect(problems).toEqual([]);
    await page.context().close();
  });

  test('arranging the dashboard takes the focus and gives it back', async () => {
    const page = await arrive('/dashboard', lang);
    const arrange = page.getByRole('button', { name: /^(ترتيب اللوحة|Arrange)$/ });
    await arrange.focus();
    await page.keyboard.press('Enter');
    await page.waitForFunction(() => document.activeElement?.closest('.host-board-tools'));
    await page.getByRole('button', { name: /^(إنهاء الترتيب|Stop arranging)$/ }).focus();
    await page.keyboard.press('Enter');
    await expect.poll(() => arrange.evaluate(node => node === document.activeElement)).toBe(true);
    await page.context().close();
  });
});
