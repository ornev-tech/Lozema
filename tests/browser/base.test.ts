import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { isChromium, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { underlines } from '../lib/underlines.mjs';

/* The shared base in a real browser: direction, focus, fonts and motion. */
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

let pages = 0;
const open = async (body: string, lang: 'ar' | 'en' = 'ar', options: BrowserContextOptions = {}): Promise<Page> => {
  const url = `/base-${++pages}`;
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly"><title>base</title><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css"><body>${body}</body></html>`);
  const page = await browser.newPage(options);
  await page.goto(server.url + url);
  await page.evaluate(() => document.fonts.ready);
  return page;
};
const style = (page: Page, selector: string, name: string) => page.$eval(selector, (e, n) => getComputedStyle(e).getPropertyValue(n), name);

test('a mark that points somewhere turns around with the direction of its own part of the page', async () => {
  const page = await open('<i class="lz-flip" id="ar">x</i><div class="lz-scope" lang="en" dir="ltr"><i class="lz-flip" id="en">x</i></div>');
  expect([await style(page, '#ar', 'transform'), await style(page, '#en', 'transform')]).toEqual(['matrix(-1, 0, 0, 1, 0, 0)', 'none']);
  await page.close();
});

test('a phone number, a date with its time and a negative number keep their order inside Arabic text', async () => {
  const page = await open('<p>الهاتف <span class="lz-ltr">+966 11 234 5678</span> اليوم</p><p>في <span class="lz-ltr">22/12/2026 10:30</span> صباحًا</p><table><tr><td><bdi class="lz-num lz-ltr">22/12/2026 10:30</bdi></td><td><bdi class="lz-num">-1,250.00</bdi></td></tr></table>');
  const inOrder = await page.$$eval('.lz-ltr, .lz-num', list =>
    list.map(e => {
      const text = e.firstChild!;
      const at = [...text.textContent!].map((_, i) => {
        const range = document.createRange();
        range.setStart(text, i);
        range.setEnd(text, i + 1);
        return range.getBoundingClientRect().left;
      });
      return at.every((x, i) => i === 0 || x >= at[i - 1]!);
    }),
  );
  expect(inOrder).toEqual([true, true, true, true]);
  await page.close();
});

test('nothing is underlined, and a link between other words is heavier than they are', async () => {
  const page = await open('<p>راجع <a href="#x">الطلب</a> <u>الآن</u> <ins>جديد</ins> <abbr title="a">ض.ق.م</abbr> <mark>كر</mark>سي</p><a href="#y">منتج</a>');
  expect(await underlines(page)).toEqual([]);
  expect(Number(await style(page, 'p a', 'font-weight'))).toBeGreaterThan(Number(await style(page, 'p', 'font-weight')));
  /* Planted: one line that is there, one that comes under the pointer. */
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet();
    sheet.replaceSync('p a { text-decoration: underline; } @media (min-width: 1px) { body > a:hover { text-decoration: underline dotted; } }');
    document.adoptedStyleSheets.push(sheet);
  });
  const found = (await underlines(page)).join();
  expect(found).toContain('a.: الطلب');
  expect(found).toContain('rule body > a:hover');
  await page.close();
});

test('the keyboard shows one ring in the focus color, and the first stop leads to the content', async () => {
  const page = await open('<a class="lz-skip" href="#main">إلى المحتوى</a><button>حفظ</button><main id="main" tabindex="-1"></main>');
  const top = () => page.$eval('.lz-skip', e => e.getBoundingClientRect().bottom);
  expect(await top()).toBeLessThan(0);
  await page.keyboard.press('Tab');
  expect(await top()).toBeGreaterThan(0);
  await page.keyboard.press('Tab');
  const focus = await page.$eval('button', e => {
    const probe = document.body.appendChild(document.createElement('i'));
    probe.style.color = 'var(--lozema-border-focus)';
    const s = getComputedStyle(e);
    return { outline: [s.outlineStyle, s.outlineWidth, s.outlineOffset], inColor: s.outlineColor === getComputedStyle(probe).color };
  });
  expect(focus).toEqual({ outline: ['solid', '2px', '2px'], inColor: true });
  await page.close();
});

test('every letter and number comes from the two fonts of Lozema, bold ones included', async () => {
  const page = await open('<h1>الطلبات Orders</h1><p>نص <strong>مهم</strong> text <strong>bold</strong></p><p class="lz-num">1,250.00 <b>1,250.00</b></p>');
  /* A letter that is in neither font is drawn with the one that comes after them, so its width follows that one. */
  const strange = await page.evaluate(async () => {
    await document.fonts.ready;
    const found: string[] = [];
    for (const element of document.querySelectorAll('h1, p, strong, b')) {
      const { fontFamily, fontWeight } = getComputedStyle(element);
      const own = fontFamily.split(',').filter(name => /Poppins|IBM Plex/.test(name));
      const width = (letter: string, family: string) => {
        const span = document.body.appendChild(Object.assign(document.createElement('span'), { textContent: letter.repeat(20) }));
        Object.assign(span.style, { fontFamily: family, fontWeight, fontSize: '40px', position: 'absolute', whiteSpace: 'pre', letterSpacing: '0' });
        const size = span.getBoundingClientRect().width;
        span.remove();
        return size;
      };
      await Promise.all(own.map(name => document.fonts.load(`${fontWeight} 40px ${name}`, element.textContent!)));
      for (const letter of new Set(element.textContent!.trim())) {
        const [one, other] = ['monospace', 'serif'].map(last => width(letter, [...own, last].join(',')));
        if (own.length !== 2 || one !== other) found.push(`${element.tagName} ${letter}: ${one} and ${other} with ${own.join(',')}`);
      }
      if (width('W', 'monospace') === width('W', 'serif')) found.push('the two last fonts are the same, so this shows nothing');
    }
    return found;
  });
  expect(strange).toEqual([]);
  /* Only Chromium also names the font that drew a letter. */
  if (isChromium) await namesOfFonts(page);
  await page.close();
});

async function namesOfFonts(page: Page) {
  const session = await page.context().newCDPSession(page);
  await session.send('DOM.enable');
  await session.send('CSS.enable');
  const { root } = await session.send('DOM.getDocument');
  const fonts = async (selector: string) => {
    const { nodeId } = await session.send('DOM.querySelector', { nodeId: root.nodeId, selector });
    return (await session.send('CSS.getPlatformFontsForNode', { nodeId })).fonts;
  };
  for (const selector of ['h1', 'p', 'strong', 'p:nth-of-type(2)', 'b']) {
    const used = await fonts(selector);
    expect(used.length, selector).toBeGreaterThan(0);
    expect(used.every(f => f.isCustomFont), `${selector}: ${used.map(f => f.familyName).join(', ')}`).toBe(true);
  }
  expect((await fonts('b')).map(f => f.familyName).join()).toContain('IBM Plex');
}

test('motion is 120ms for colors and 200ms for overlays, and none for people who ask for less', async () => {
  const body = '<button class="lz-ease-colors">x</button><div class="lz-arrive">x</div>';
  const times = async (reducedMotion: 'reduce' | 'no-preference') => {
    const page = await open(body, 'ar', { reducedMotion });
    const found = [await style(page, 'button', 'transition-duration'), await style(page, '.lz-arrive', 'animation-duration')];
    await page.close();
    return found;
  };
  expect(await times('no-preference')).toEqual(['0.12s', '0.2s']);
  expect(await times('reduce')).toEqual(['0s', '0s']);
});

test('content starts 24px from the edge, 16px on a phone, and the menus are as wide in both languages', async () => {
  const read = async (width: number, lang: 'ar' | 'en') => {
    const page = await open('<main></main>', lang, { viewport: { width, height: 800 } });
    const found = await page.evaluate(() => ['--lozema-page-gap', '--lozema-side-width'].map(n => getComputedStyle(document.documentElement).getPropertyValue(n)));
    await page.close();
    return found;
  };
  expect(await read(1440, 'ar')).toEqual(['24px', '366px']);
  expect(await read(768, 'en')).toEqual(['24px', '366px']);
  expect(await read(390, 'ar')).toEqual(['16px', '366px']);
});

test('three densities, and touch sizes by themselves on a touch screen unless compact is chosen', async () => {
  const heights = async (options: BrowserContextOptions) => {
    const page = await open('<main></main>', 'ar', options);
    const found = await page.evaluate(() =>
      [undefined, 'regular', 'compact', 'touch'].map(density => {
        const root = document.documentElement;
        if (density) root.dataset['density'] = density;
        const now = getComputedStyle(root);
        return ['--lozema-control-height', '--lozema-grid-row'].map(n => now.getPropertyValue(n)).join(' ');
      }),
    );
    await page.close();
    return found;
  };
  expect(await heights({})).toEqual(['2rem 2.25rem', '2rem 2.25rem', '1.75rem 1.875rem', '2.75rem 3rem']);
  expect(await heights({ hasTouch: true, isMobile: true })).toEqual(['2.75rem 3rem', '2.75rem 3rem', '1.75rem 1.875rem', '2.75rem 3rem']);
});

test('in Arabic the currency stands to the left of every amount, positive or negative, and keeps its own order', async () => {
  const page = await open('<table><tbody></tbody></table><script type="module">import * as core from "/src/Lozema.Core/dist/lozema-core.js"; globalThis.core = core;</script>');
  await page.waitForFunction(() => 'core' in globalThis);
  const wrong = await page.evaluate(() => {
    const { core } = globalThis as unknown as { core: { formatMoney(value: number, currency: string, reader: object): string } };
    const strip = (text: string) => text.replace(/[\u061C\u200E\u200F\u2066-\u2069]/g, '');
    const out: string[] = [];
    for (const digits of ['latn', 'arab'])
      for (const currency of ['SAR', 'USD', 'KWD'])
        for (const amount of [1250.5, -1250.5]) {
          const cell = document.createElement('bdi');
          cell.className = 'lz-num';
          cell.textContent = core.formatMoney(amount, currency, { language: 'ar', digits });
          document.querySelector('tbody')!.insertRow().insertCell().append(cell);
          const node = cell.firstChild!;
          const text = node.textContent!;
          const shown = [...text].flatMap((letter, i) => {
            if (strip(letter).trim() === '') return [];
            const range = document.createRange();
            range.setStart(node, i);
            range.setEnd(node, i + 1);
            return [{ letter, left: range.getBoundingClientRect().left }];
          }).toSorted((a, b) => a.left - b.left).map(x => x.letter).join('');
          const [number = '', name = ''] = strip(text).split(' ');
          /* the eye reads the name from the left when it is Latin, from the right when it is Arabic */
          const nameShown = /[A-Z]/.test(name) ? name : [...name].toReversed().join('');
          /* Latin digits have the minus sign before them, Arabic ones after them, as the browser's own Arabic rules say */
          const numberShown = digits === 'arab' && number.startsWith('-') ? `${number.slice(1)}-` : number;
          if (shown !== nameShown + numberShown) out.push(`${currency} ${amount} ${digits}: ${shown} instead of ${nameShown + numberShown}`);
        }
    return out;
  });
  expect(wrong).toEqual([]);
  await page.close();
});

test('a chosen box or switch takes the accent, and its own colors only in Haly Red', async () => {
  const themes = ['haly', 'haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark', 'contrast'];
  const names = ['check-on', 'switch-on', 'switch-on-hover'];
  const page = await open(themes.map(theme => `<div data-lz-theme="${theme}">${['accent', ...names].map(name => `<i style="color:var(--lozema-${name})">x</i>`).join('')}</div>`).join(''));
  const colors = await page.$$eval('div', list => list.map(e => [e.dataset.lzTheme!, ...[...e.children].map(i => getComputedStyle(i).color)]));
  expect(colors).toHaveLength(themes.length);
  for (const [theme, accent, ...chosen] of colors) {
    expect([theme, ...chosen]).toEqual([theme, ...(theme === 'haly-red' ? ['rgb(49, 45, 42)', 'rgb(80, 130, 35)', 'rgb(67, 107, 29)'] : [accent, accent, accent])]);
  }
  await page.close();
});

test('quiet text on a chosen part turns darker in Haly White, and stays as it is in the other themes', async () => {
  const chosen = ['<div class="lz-drop-over">?</div>', '<div class="lz-cal"><div class="lz-in-range">?</div></div>', '<label class="lz-card-choice"><input type="checkbox" checked>?</label>', '<div class="slick-row checked-row">?</div>', '<div class="slick-highlight-active-row"><div class="slick-row active">?</div></div>', '<div class="slick-row-navigation"><div class="slick-row active">?</div></div>'];
  const quiet = '<i class="lz-muted">x</i>';
  const themes = ['lozema-white', 'haly', 'haly-red', 'azure-accessible', 'azure-classic', 'azure-dark', 'contrast'];
  const page = await open(themes.map(theme => `<section data-lz-theme="${theme}">${quiet}${chosen.map(part => part.replace('?', quiet)).join('')}<div class="slick-row">${quiet}</div></section>`).join(''));
  const colors = await page.$$eval('section', list => list.map(e => [...e.querySelectorAll('.lz-muted')].map(i => getComputedStyle(i).color)));
  expect(colors[0]).toEqual(['rgb(110, 110, 110)', ...chosen.map(() => 'rgb(79, 79, 79)'), 'rgb(110, 110, 110)']);
  for (const others of colors.slice(1)) expect(new Set(others).size).toBe(1);
  await page.close();
});

test('the notification count has the official red in Haly Red, the yellow of Haly Blue, and the color of a danger button elsewhere', async () => {
  const page = await open(['haly-red', 'azure-accessible', 'haly', 'azure-classic'].map(theme => `<div data-lz-theme="${theme}"><b class="lz-count">3</b><i style="background:var(--lozema-danger-action-bg)">x</i></div>`).join(''));
  const [red, blue, ...others] = await page.$$eval('div', list => list.map(e => [...e.children].map(i => getComputedStyle(i).backgroundColor)));
  expect(red).toEqual(['rgb(229, 36, 5)', 'rgb(179, 49, 31)']);
  expect(blue).toEqual(['rgb(255, 194, 32)', 'rgb(215, 27, 34)']);
  for (const [count, danger] of others) expect(count).toBe(danger);
  await page.close();
});
