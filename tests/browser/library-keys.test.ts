import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { rest, walk } from '../app/barriers.ts';
import { isChromium, launch } from '../lib/browser.mjs';
import { orderFaults } from '../lib/order.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* DS-17. Every component alone on a page, as the playground shows it: with the keyboard, with wider text, with mixed text and both kinds of digits, and in the high contrast of Windows. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
const SITE = path.join(ROOT, 'docs/library/dist/site');
beforeAll(async () => {
  browser = await launch();
  server = await serve(SITE);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});
/* The page with all components at once belongs to the theme editor. */
const names = fs.readdirSync(path.join(SITE, 'ar/stage')).map(file => file.slice(0, -'.html'.length)).filter(name => /^[A-Z]/.test(name)).toSorted();
/* A page around the example, a day of another month whose number says it too, and the frame of a picture. Their background says nothing alone. */
const ONLY_LOOK = ['site-stage', 'lz-month-out', 'lz-image-picture'];
/** Every part that a background alone makes visible or shows as chosen. */
const filled = (page: Page) => page.evaluate(only => {
  const isClear = (color: string) => /^rgba\(.*, 0\)$|transparent/.test(color);
  return Object.fromEntries([...document.querySelectorAll<HTMLElement>('body *')].flatMap((element, at) => [null, '::before', '::after'].flatMap(part => {
    const style = getComputedStyle(element, part);
    const isChosen = element.matches('[aria-selected=true], [aria-checked=true], [aria-pressed=true], [aria-current]:not([aria-current=false]), :checked');
    const { width, height } = element.getBoundingClientRect();
    if (part ? ['none', 'normal'].includes(style.content) : !element.checkVisibility() || width < 2 || height < 2 || (element.innerText?.trim() && !isChosen) || only.some(one => element.classList.contains(one))) return [];
    let around = part ? element : element.parentElement;
    while (around && isClear(getComputedStyle(around).backgroundColor)) around = around.parentElement;
    const behind = around ? getComputedStyle(around).backgroundColor : 'rgb(255, 255, 255)';
    const isFilled = style.backgroundImage !== 'none' || (!isClear(style.backgroundColor) && style.backgroundColor !== behind);
    const hasLine = !isChosen && (['Top', 'Right', 'Bottom', 'Left'] as const).some(side => style[`border${side}Style`] !== 'none' && parseFloat(style[`border${side}Width`]) > 0 && !isClear(style[`border${side}Color`]));
    return [[`${at} ${element.tagName.toLowerCase()}.${element.getAttribute('class') ?? ''}${part ?? ''}`, { isFilled, hasLine }]];
  })));
}, ONLY_LOOK);

/* The numbers of the invented orders and purchases: a number that names a record is written as it is saved. */
const RECORDS = [[10738, 10760], [1001, 1006], [101, 125]].flatMap(([first, last]) => Array.from({ length: last! - first! + 1 }, (_, i) => String(first! + i)));
/* The grid of the framework writes numbers for the culture of the server, which has no choice of digits. */
const byServer = new Set((JSON.parse(fs.readFileSync(path.join(SITE, 'pages.json'), 'utf8')) as { pages: { name: string; framework: boolean }[] }).pages.filter(one => one.framework).map(one => one.name));
/** Waits for the example, and for the rows of a list. While they load, a layer lies over the list. */
const drawn = async (page: Page) => {
  await page.locator('.site-stage > *').first().waitFor({ state: 'attached' });
  await page.waitForFunction(() => !document.querySelector('.blockUI'));
};
/** The digits that the words of an example hold themselves, such as the number of an order. The component made the others. */
const ownDigits = (lang: string, name: string) => {
  const { react = '' } = (JSON.parse(/<script type="application\/json">(.*?)<\/script>/s.exec(fs.readFileSync(path.join(SITE, lang, `${name}.html`), 'utf8'))![1]!) as { codes: { react?: string } }).codes;
  return new Set([...react.matchAll(/'[^'\n]*'|"[^"\n]*"|`[^`]*`|>[^<>{}]+</g)].flatMap(([text]) => text.match(/\d+/g) ?? []).concat(RECORDS));
};

test('a number that turns around, and two texts that lie inside each other, are found', async () => {
  const page = await browser.newPage();
  const look = async (html: string) => {
    await page.setContent(`<!doctype html><html lang="ar" dir="rtl"><p>${html}</p>`);
    return (await orderFaults(page)).map(fault => fault.split(':')[0]);
  };
  expect(await look('الهاتف +966 11 234 5678 اليوم')).toEqual(['turned around']);
  expect(await look('في 2026-12-22 تم')).toEqual(['turned around']);
  expect(await look('الرصيد -5 جنيه')).toEqual(['turned around']);
  expect(await look('<span>شركة ABC</span> <span>12 kg</span> نص')).toEqual(['mixed']);
  expect(await look('<bdi>شركة ABC</bdi> <bdi>12 kg</bdi> في 22/12/2026، <bdi>+966 11 234 5678</bdi>، ٢٢/١٢/٢٠٢٦، <bdi dir="ltr">٢٢/١٢/٢٠٢٦ ١٤:٤٢</bdi>')).toEqual([]);
  await page.close();
});

const GROUPS = Array.from({ length: 6 }, (_, group) => group);

describe.concurrent.each(['ar', 'en'])('%s', lang => {
  describe.concurrent.each(GROUPS)('components %#', group => {
    test('the keyboard goes through every component: the focus is seen, is not covered and gets out again', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1000, height: 700 } });
      for (const name of names.filter((_, index) => index % GROUPS.length === group)) {
        await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}`);
        await drawn(page);
        const reachable = await page.evaluate(() => [...document.querySelectorAll<HTMLElement>('a[href], button, input, select, textarea, [tabindex]')].some(one => one.tabIndex >= 0 && one.checkVisibility() && !(one as HTMLButtonElement).disabled));
        const { stops, faults } = await walk(page, 80);
        problems.push(...faults.map(fault => `${name}: ${fault}`));
        if (reachable && !stops) problems.push(`${name}: the keyboard does not get in`);
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);

    test('mixed text, numbers and dates keep their order, in Latin and in Arabic digits', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 800 } });
      for (const name of names.filter((_, index) => index % GROUPS.length === group)) {
        for (const [content, digits] of [['mixed', 'latn'], ['numbers', 'latn'], ['mixed', 'arab'], ['usual', 'arab']] as const) {
          await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}&content=${content}&digits=${digits}`);
          await drawn(page);
          await rest(page);
          problems.push(...(await orderFaults(page)).map(fault => `${name}, ${content}, ${digits}: ${fault}`));
          if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${name}, ${content}, ${digits}: sideways`);
          /* An English text keeps its Latin digits. */
          if (content !== 'usual' || lang !== 'ar' || byServer.has(name)) continue;
          const own = ownDigits(lang, name);
          /* Codes and names that run from left to right stay as they are, and so does the code of a country. The inside of a file is shown as it was saved. */
          const shown = await page.evaluate(() => {
            for (const code of document.querySelectorAll('.site-stage :is(.lz-ltr, code, .lz-phone, .lz-doc-place)')) code.remove();
            return document.querySelector<HTMLElement>('.site-stage')!.innerText.match(/[0-9]+/g) ?? [];
          });
          problems.push(...shown.filter(one => !own.has(one)).map(one => `${name}: ${one} is written in Latin digits`));
        }
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 240_000);

    test('nothing is cut off with the wider text that a reader may set', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 800 } });
      for (const name of names.filter((_, index) => index % GROUPS.length === group)) {
        await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}`);
        await drawn(page);
        const cut = () => page.evaluate(() => {
          /* What has no room in a toolbar is hidden on a second line and stands in its menu. */
          const movedToMenu = (one: HTMLElement) => one.matches('.lz-toolbar-one-line > .lz-toolbar-items') && one.querySelector('[data-over]') !== null && one.parentElement!.querySelector(':scope > [aria-haspopup=menu]') !== null && [...one.children].every(child => child.matches('[data-over]') || child.getBoundingClientRect().bottom <= one.getBoundingClientRect().bottom + 1);
          return [...document.querySelectorAll<HTMLElement>('.site-stage *')].filter(one => {
          const { overflowX, overflowY, textOverflow, clipPath } = getComputedStyle(one);
          return one.checkVisibility() && one.innerText?.trim() && clipPath === 'none' && textOverflow !== 'ellipsis' && !movedToMenu(one) && ((overflowY === 'hidden' && one.scrollHeight > one.clientHeight + 1) || (overflowX === 'hidden' && one.scrollWidth > one.clientWidth + 1));
        }).map(one => `${one.tagName.toLowerCase()}.${one.className}`);
        });
        const before = await cut();
        /* The values of WCAG 1.4.12. */
        await page.addStyleTag({ content: '* { line-height: 1.5 !important; letter-spacing: 0.12em !important; word-spacing: 0.16em !important } p { margin-block-end: 2em !important }' });
        await rest(page);
        /* A part that measures itself answers a moment later, in Safari's engine more than one frame. What stays cut off is a fault. */
        let after = (await cut()).filter(one => !before.includes(one));
        for (let tries = 0; after.length && tries < 20; tries++) {
          await page.waitForTimeout(100);
          after = (await cut()).filter(one => !before.includes(one));
        }
        for (const one of new Set(after)) problems.push(`${name}: cut off: ${one}`);
        if (await page.evaluate(() => document.documentElement.scrollWidth > innerWidth)) problems.push(`${name}: sideways`);
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);

    /* Only Chromium can pretend it here. */
    test.runIf(isChromium)('what only a background says is still seen in the high contrast of Windows', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1000, height: 700 } });
      for (const name of names.filter((_, index) => index % GROUPS.length === group)) {
        await page.emulateMedia({ forcedColors: 'none' });
        await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}`);
        await drawn(page);
        const before = await filled(page);
        await page.emulateMedia({ forcedColors: 'active' });
        await rest(page);
        const now = await filled(page);
        for (const [part, { isFilled }] of Object.entries(before)) if (isFilled && now[part] && !now[part].isFilled && !now[part].hasLine) problems.push(`${name}: ${part}`);
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);
  });
});
