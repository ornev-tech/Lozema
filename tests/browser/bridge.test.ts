import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { TAKEN_BACK, underlines } from '../lib/underlines.mjs';
import { LANGUAGES, scenes, THEMES } from '../visual/scenes.mjs';

/* The free widgets of the framework follow the tokens in every theme and direction (IM-05.1). */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function open(name: string, lang: 'ar' | 'en', problems: string[] = []): Promise<Page> {
  const scene = scenes(ROOT).find(s => s.name === name)!;
  const url = `/bridge-${name}-${lang}`;
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly">${scene.html(lang)}</html>`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  page.on('pageerror', e => problems.push(e.message));
  page.on('response', r => { if (r.status() >= 400) problems.push(`${r.status()} ${r.url()}`); });
  await page.goto(server.url + url);
  return page;
}

/* What must have the value of which token. */
const RULES: Record<string, [selector: string, property: string, token: string][]> = {
  'bridge-fields': [
    ['.field:first-child input', 'border-top-color', '--lozema-border-control'],
    ['.field:first-child input', 'background-color', '--lozema-bg-field'],
    ['.field:first-child input', 'color', '--lozema-text-field'],
    ['input.error', 'border-top-color', '--lozema-danger-field'],
    ['input[type="checkbox"]:checked', 'background-color', '--lozema-accent'],
    ['.select2-container', 'border-top-color', '--lozema-border-control'],
  ],
  'bridge-grid': [
    ['.tool-button.btn-primary', 'background-color', '--lozema-action-bg'],
    ['.slick-header', 'background-color', '--lozema-grid-head-bg'],
    ['.slick-header-column', 'color', '--lozema-grid-head-text'],
    ['.slick-cell a', 'color', '--lozema-text-link'],
  ],
  'bridge-dialog': [
    ['.modal-content', 'background-color', '--lozema-bg-raised'],
    ['.modal-footer .btn-primary', 'background-color', '--lozema-action-bg'],
    ['.toast-success', 'background-color', '--lozema-toast-success-bg'],
    ['.toast-error', 'background-color', '--lozema-toast-danger-bg'],
  ],
};

for (const [name, rules] of Object.entries(RULES))
  for (const { lang } of LANGUAGES)
    test.concurrent(`${name}, ${lang}: every part has the value of its token in every theme`, async () => {
      const problems: string[] = [];
      const page = await open(name, lang, problems);
      for (const theme of THEMES)
        problems.push(...(await page.evaluate(([mode, list]) => {
          document.documentElement.dataset['lzTheme'] = mode;
          /* A color that fades to its new value is measured at its end. */
          for (let i = 0; i < 20; i++) {
            const fades = document.getAnimations().filter(a => a instanceof CSSTransition);
            if (!fades.length) break;
            for (const fade of fades) fade.finish();
          }
          const probe = document.body.appendChild(document.createElement('i'));
          const wrong: string[] = [];
          for (const [selector, property, token] of list) {
            const part = document.querySelector(selector);
            probe.style.color = `var(${token})`;
            const want = getComputedStyle(probe).color;
            const have = part ? getComputedStyle(part).getPropertyValue(property) : 'no such part';
            if (have !== want) wrong.push(`${mode}: ${selector} ${property} is ${have}, ${token} is ${want}`);
          }
          probe.remove();
          return wrong;
        }, [theme, rules] as const)));
      await page.close();
      expect(problems).toEqual([]);
    });

for (const { lang, dir } of LANGUAGES) {
  const atStart = dir === 'rtl' ? 'right' : 'left';
  const atEnd = dir === 'rtl' ? 'left' : 'right';

  test.concurrent(`fields, ${lang}: the caption stands at the reading side, the arrow of a list at the other`, async () => {
    const page = await open('bridge-fields', lang);
    const box = async (selector: string) => (await page.locator(selector).first().boundingBox())!;
    const caption = await box('.field:nth-child(7) .caption');
    const list = await box('.field:nth-child(7) .select2-choice');
    const arrow = await box('.field:nth-child(7) .select2-arrow');
    expect(caption.x > list.x).toBe(atStart === 'right');
    expect(arrow.x + arrow.width / 2 > list.x + list.width / 2).toBe(atEnd === 'right');
    /* the two buttons of a time field stay beside it on a phone */
    await page.setViewportSize({ width: 390, height: 844 });
    const [time, now] = [await box('.field:nth-child(11) input'), await box('.field:nth-child(11) .inplace-now')];
    expect(Math.abs(time.y - now.y)).toBeLessThan(4);
    await page.close();
  });

  test.concurrent(`an open list, calendar and menu, ${lang}: on the page, above it, in the font of the design`, async () => {
    const page = await open('bridge-fields', lang);
    await page.locator('.field:nth-child(7) .select2-choice').click();
    const list = page.locator('.select2-drop-active');
    await list.waitFor();
    expect(await list.locator('.select2-result').count()).toBe(5);
    await page.keyboard.press('Escape');
    await page.locator('.field:nth-child(10) .ui-datepicker-trigger').click();
    const calendar = page.locator('.flatpickr-calendar.open');
    await calendar.waitFor();
    const [first, second] = [(await calendar.locator('.flatpickr-day').nth(0).boundingBox())!, (await calendar.locator('.flatpickr-day').nth(1).boundingBox())!];
    expect(second.x < first.x).toBe(dir === 'rtl');
    await calendar.locator('.flatpickr-day:not(.prevMonthDay)').nth(14).click();
    expect(await page.locator('.field:nth-child(10) input').first().inputValue()).toMatch(/^15\/\d\d\/\d{4}$/);
    await page.close();

    const actions = await open('bridge-grid', lang);
    await actions.locator('[data-at="toolbar"] .dropdown-toggle').first().click();
    const menu = actions.locator('.dropdown-menu.show');
    await menu.waitFor();
    const [place, font] = [(await menu.boundingBox())!, await menu.evaluate(e => getComputedStyle(e).fontFamily)];
    expect(place.x >= 0 && place.x + place.width <= 1280).toBe(true);
    expect(font).toContain('Poppins');
    await actions.close();
  });

  test.concurrent(`numbers of a table, ${lang}: at the end side and with every digit equally wide`, async () => {
    const page = await open('bridge-grid', lang);
    const [cell, text] = await page.locator('.slick-cell.align-right').first().evaluate(e => {
      const pick = (r: DOMRect) => ({ left: r.left, right: r.right });
      return [pick(e.getBoundingClientRect()), pick(e.querySelector('bdi')!.getBoundingClientRect())] as const;
    });
    expect(text.right - cell.right > cell.left - text.left).toBe(atEnd === 'right');
    expect(await page.locator('.slick-cell .lz-num').first().evaluate(e => getComputedStyle(e).fontVariantNumeric)).toContain('tabular-nums');
    await page.close();
  });

  test.concurrent(`short messages, ${lang}: at the lower end corner, clear of an open dialog`, async () => {
    const page = await open('bridge-dialog', lang);
    const place = (await page.locator('[id="toast-container"]').boundingBox())!;
    const dialog = (await page.locator('.modal-content').boundingBox())!;
    expect(dir === 'rtl' ? place.x : 1280 - place.x - place.width).toBeLessThan(40);
    expect(900 - place.y - place.height).toBeLessThan(40);
    expect(place.y).toBeGreaterThan(dialog.y + dialog.height);
    /* on a phone the dialog fills the screen, and its buttons stay free */
    await page.setViewportSize({ width: 390, height: 844 });
    const low = (await page.locator('[id="toast-container"]').boundingBox())!;
    const buttons = (await page.locator('.modal-footer .btn-primary').boundingBox())!;
    expect(low.y + low.height).toBeLessThanOrEqual(buttons.y);
    await page.close();
  });
}

test("the underlines of the framework's own stylesheets are taken back", async () => {
  const page = await open('bridge-fields', 'ar');
  await page.evaluate(() => document.body.insertAdjacentHTML('beforeend', '<a href="#x">a</a><abbr title="x">b</abbr><a href="#x" class="btn-link">c</a><button class="btn btn-link">d</button><p class="text-decoration-underline">e</p><ul class="select2-results"><li class="select2-result-selectable"><span class="select2-match">f</span></li><li class="select2-result-unselectable"><span class="select2-match">g</span></li></ul>'));
  /* Without the rules of the framework this would prove nothing. */
  expect((await underlines(page, [])).toSorted()).toEqual(TAKEN_BACK.map(one => `rule ${one}`).toSorted());
  expect(await underlines(page)).toEqual([]);
  await page.close();
});
