import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { LANGUAGES, open } from './app.ts';

/* The name of the page, the search, the buttons of the page and those of the frame share one line. On a narrow screen the logo and the person stand there too. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser.close(); });

const WIDTHS = [360, 390, 430, 767, 768, 800, 834, 912, 991, 992, 1024, 1199, 1200, 1280, 1440, 1920];

/* The dashboard has the most buttons of its own. */
test.each(LANGUAGES.flatMap(lang => ['/account/profile', '/dashboard'].flatMap(address => [false, true].map(touch => ({ lang, address, touch })))))('nothing in the header covers something else: $lang, $address, touch $touch', async ({ lang, address, touch }) => {
  const page = await open(browser, `app-${lang}`, address, { hasTouch: touch });
  if (touch) await page.addStyleTag({ content: ':root { --lozema-control-height: 2.75rem !important; }' });
  await page.locator('[data-task-new]').waitFor();
  const covered: string[] = [];
  for (const width of WIDTHS) {
    await page.setViewportSize({ width, height: 800 });
    /* The page takes its new width a moment after the window does. */
    const faults = () => page.evaluate(() => {
      const parts = [...document.querySelectorAll<HTMLElement>('.lz-top :is(button, a, h1), .lz-side > .lz-logo, .lz-side-own button')].filter(part => part.checkVisibility() && !part.closest('[popover]')).map(part => ({ name: part.ariaLabel ?? part.textContent!.trim(), box: part.getBoundingClientRect() }));
      return parts.flatMap((one, i) => [
        ...(one.box.left < 0 || one.box.right > innerWidth ? [`${one.name} is outside`] : []),
        ...parts.slice(i + 1).filter(({ box }) => Math.min(one.box.right, box.right) - Math.max(one.box.left, box.left) > 0.5 && Math.min(one.box.bottom, box.bottom) - Math.max(one.box.top, box.top) > 0.5).map(other => `${one.name} and ${other.name}`),
      ]);
    });
    await expect.poll(faults, { timeout: 3000 }).toEqual([]).catch(async () => { covered.push(...(await faults()).map(fault => `${width}: ${fault}`)); });
  }
  expect(covered).toEqual([]);
  await page.context().close();
});

test('however slow the form for a new task is, two presses open one, and the focus comes back', async () => {
  const page = await open(browser, 'app-en', '/account/profile');
  const button = page.locator('[data-task-new]');
  for (const part of ['**/pages/quick/quickTask*.js', '**/Services/Tasks/Quick/Form']) await page.route(part, async route => { await new Promise(done => { setTimeout(done, 400); }); await route.continue(); });
  await button.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('Enter');
  await page.locator('dialog[open]').waitFor();
  await page.waitForLoadState('networkidle');
  expect(await page.locator('dialog[open]').count()).toBe(1);
  await page.keyboard.press('Escape');
  await page.locator('dialog[open]').waitFor({ state: 'detached' });
  await expect.poll(() => button.evaluate(node => document.activeElement === node)).toBe(true);
  await page.context().close();
});

test.each(LANGUAGES)('the foot of the page names the version, below the content and never over it: %s', async lang => {
  const page = await open(browser, `app-${lang}`, '/account/profile');
  const foot = page.locator('.lz-main > .lz-footer');
  for (const width of [390, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await foot.locator('bdi').innerText()).toMatch(/\d/);
    const { top, last } = await foot.evaluate(one => ({ top: one.getBoundingClientRect().top, last: one.previousElementSibling!.getBoundingClientRect().bottom }));
    expect(top).toBeGreaterThanOrEqual(last);
    if (process.env['SHOT']) await page.screenshot({ path: `/tmp/foot-${lang}-${width}.png`, fullPage: true });
  }
  await page.context().close();
});
