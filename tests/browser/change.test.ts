import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { isChromium, launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import entries from './data/audit-entries.json';

/* IM-02.6. The component, on made-up pairs and on audit entries that the server saved.
   The finding F-002 stays open: only the owner closes it, on the audit page itself. */
interface AuditChange {
  Field: string;
  Type: string;
  Old?: string | number | boolean;
  New?: string | number | boolean;
  OldText?: string;
  NewText?: string;
}
/* The two moments of the file, in Riyadh. The first one is already the next day there. */
const MOMENTS: Record<string, string> = { '2026-12-22T21:30:00Z': '23/12/2026 00:30', '2026-12-24T09:00:00Z': '24/12/2026 12:00' };
/** What a person should read for a saved value, written apart from the component. */
const readable = (value: string | number | boolean, type: string, lang: 'ar' | 'en'): string => {
  if (typeof value === 'boolean') return { ar: ['لا', 'نعم'], en: ['No', 'Yes'] }[lang][Number(value)]!;
  if (typeof value === 'number') return value.toLocaleString('en-US');
  return type === 'date' ? (MOMENTS[value] ?? value.split('-').toReversed().join('/')) : value;
};

/* How far a letter may stand from its place, in px. Firefox and Safari round the place of each letter, Safari to whole pixels. The narrowest letter is wider than this, so letters in another order are still found. */
const ROOM = isChromium ? 0.5 : 1.5;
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

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  test('132 pairs and 24 empty ones: old first, arrow to the new one, and every value as if it stood alone', async () => {
    const page = await openExample(browser, server, 'change-pairs', lang, { viewport: { width: 1200, height: 900 } });
    const result = await page.evaluate(({ rtl, room }) => {
      const box = (e: Element) => e.getBoundingClientRect();
      /* Where each letter stands, measured from the first edge of its value. */
      const letters = (bdi: Element) => {
        const text = bdi.firstChild!;
        const { left } = box(bdi);
        return [...text.textContent!].map((_, i) => {
          const range = document.createRange();
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          return range.getBoundingClientRect().left - left;
        });
      };
      const isSame = (here: number[], there: number[]) => here.length === there.length && here.every((x, i) => Math.abs(x - there[i]!) < room);
      const alone = new Map([...document.querySelectorAll<HTMLElement>('.lib-alone > li')].map(li => [li.dataset['value']!, letters(li.firstElementChild!)]));
      const isBefore = (a: Element, b: Element) => (rtl ? box(a).left >= box(b).right - 1 : box(a).right <= box(b).left + 1);
      const problems: string[] = [];
      const pairs = [...document.querySelectorAll<HTMLElement>('.lib-pairs > li')];
      for (const li of pairs) {
        const { before = '', after = '' } = li.dataset;
        const parts = [...li.querySelectorAll('.lz-change > :not(.lz-sr)')];
        const [first, arrow, second] = parts as [Element, Element, Element];
        const say = (what: string) => problems.push(`${before} > ${after}: ${what}`);
        if (parts.length !== 3) say('parts missing');
        if (!isBefore(first, arrow) || !isBefore(arrow, second)) say('wrong order');
        if (getComputedStyle(arrow).transform !== (rtl ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none')) say('arrow points to the old value');
        if (first.tagName !== (before ? 'DEL' : 'SPAN') || second.tagName !== (after ? 'INS' : 'SPAN')) say('old and new are mixed up');
        if (before && (first.textContent !== before || !isSame(letters(first.firstElementChild!), alone.get(before)!))) say('the old value is changed by its place');
        if (after && (second.textContent !== after || !isSame(letters(second.firstElementChild!), alone.get(after)!))) say('the new value is changed by its place');
        if (!before && !first.textContent) say('empty is not said');
        if (!after && !second.textContent) say('removed is not said');
      }
      return { count: pairs.length, problems };
    }, { rtl: lang === 'ar', room: ROOM });
    expect(result).toEqual({ count: 156, problems: [] });
    await page.close();
  });

  test('every saved audit entry: the right values, old first, each as if it stood alone', async () => {
    /* The device is in New York and the page in Riyadh: the page decides. */
    const page = await openExample(browser, server, 'change-audit', lang, { timezoneId: 'America/New_York', viewport: { width: 1200, height: 900 } });
    const expected = (entries as { Action: string; Changes: AuditChange[] }[]).flatMap(({ Action, Changes }, entry) =>
      Changes.map(({ Field, Type, Old, New, OldText, NewText }) => {
        const [from, to] = [OldText ?? Old, NewText ?? New].map(value => (value === undefined ? null : readable(value, Type, lang)));
        const field = `${entry} ${Field}`;
        if (Type === 'secret') return { field, secret: true };
        return Action === 'Insert' ? { field, only: to } : { field, from, to };
      }),
    );
    const { shown, problems } = await page.evaluate(({ rtl, room }) => {
      const box = (e: Element) => e.getBoundingClientRect();
      const letters = (bdi: Element) => {
        const text = bdi.firstChild!;
        const { left } = box(bdi);
        return [...text.textContent!].map((_, i) => {
          const range = document.createRange();
          range.setStart(text, i);
          range.setEnd(text, i + 1);
          return range.getBoundingClientRect().left - left;
        });
      };
      const isSame = (here: number[], there: number[]) => here.length === there.length && here.every((x, i) => Math.abs(x - there[i]!) < room);
      const isBefore = (a: Element, b: Element) => (rtl ? box(a).left >= box(b).right - 1 : box(a).right <= box(b).left + 1);
      const found: string[] = [];
      /* Arabic numbers carry a hidden direction mark. */
      const seen = (e: Element) => e.textContent!.replace(/[\u200E\u200F]/g, '');
      const all = [...document.querySelectorAll<HTMLElement>('.lib-pairs > li')].map(li => {
        const field = li.dataset['field']!;
        const root = li.querySelector('.lz-change')!;
        for (const bdi of root.querySelectorAll('bdi')) {
          const alone = document.createElement('bdi');
          alone.className = bdi.className;
          alone.textContent = bdi.textContent;
          document.body.append(alone);
          const [here, there] = [letters(bdi), letters(alone)];
          alone.remove();
          if (!isSame(here, there)) found.push(`${field}: a value is changed by its place, ${here.map(Math.round).join(' ')} instead of ${there.map(Math.round).join(' ')}`);
          /* Numbers, dates, codes and phone numbers run from left to right in both languages. */
          if (!/\p{L}/u.test(bdi.textContent!) && here.some((x, i) => i > 0 && x < here[i - 1]! - (room > 1 ? 1 : 0))) found.push(`${field}: ${bdi.textContent} is turned around`);
        }
        const parts = [...root.querySelectorAll(':scope > :not(.lz-sr)')];
        if (parts.length === 0) return { field, secret: root.classList.contains('lz-change-none') };
        if (parts.length === 1) return { field, only: seen(parts[0]!) };
        const [first, arrow, second] = parts as [Element, Element, Element];
        if (!isBefore(first, arrow) || !isBefore(arrow, second)) found.push(`${field}: wrong order`);
        if (getComputedStyle(arrow).transform !== (rtl ? 'matrix(-1, 0, 0, 1, 0, 0)' : 'none')) found.push(`${field}: the arrow points to the old value`);
        return { field, from: first.tagName === 'DEL' ? seen(first) : null, to: second.tagName === 'INS' ? seen(second) : null };
      });
      return { shown: all, problems: found };
    }, { rtl: lang === 'ar', room: ROOM });
    expect(problems).toEqual([]);
    expect(shown).toEqual(expected);
    await page.close();
  });

  test('it is read as From and to, and added and removed are said in words', async () => {
    const page = await openExample(browser, server, 'change', lang);
    const read = await page.$$eval('tr .lz-change', all => all.map(e => e.textContent!.replace(/[\u200E\u200F]/g, '').replace(/\s+/g, ' ').trim()));
    const expected =
      lang === 'ar'
        ? ['من مسودة إلى متاح', 'من 1,120 إلى 1,090.5', 'من 250 إلى -1,250', 'من 22/12/2026 10:30 إلى 24/12/2026 09:00', 'من Mesh Chair (2026) إلى كرسي شبكي (2026)', 'من FU-1007 إلى FU-1007/B', 'من فارغ إلى كرسي مكتب بظهر شبكي', 'من شركة النور إلى محذوف', 'من لا إلى نعم', 'كرسي مكتب']
        : ['From Draft to On sale', 'From 1,120 to 1,090.5', 'From 250 to -1,250', 'From 22/12/2026 10:30 to 24/12/2026 09:00', 'From Mesh Chair (2026) to كرسي شبكي (2026)', 'From FU-1007 to FU-1007/B', 'From Empty to Office chair with a mesh back', 'From Al Noor Trading to Removed', 'From No to Yes', 'Office chair'];
    expect(read).toEqual(expected);
    await page.close();
  });

  test('a long value is cut on one line, or shown in full', async () => {
    const page = await openExample(browser, server, 'change', lang, { viewport: { width: 390, height: 844 } });
    const [cut, full] = await page.$$eval('p .lz-change', all => all.map(e => ({ height: e.getBoundingClientRect().height, cut: e.querySelector('del')!.scrollWidth > e.querySelector('del')!.clientWidth, inside: e.getBoundingClientRect().width <= e.parentElement!.clientWidth, seen: e.querySelector('ins')!.getBoundingClientRect().width > 20 })));
    expect(cut).toMatchObject({ cut: true, inside: true, seen: true });
    expect(cut!.height).toBeLessThan(40);
    expect(full).toMatchObject({ cut: false, inside: true, seen: true });
    await page.close();
  });

  test('in a narrow column the value gives way, never the words Empty and Removed or the arrow', async () => {
    const page = await openExample(browser, server, 'change', lang);
    const crossed = await page.$$eval('tr .lz-change', all => all.filter(e => e.querySelector('.lz-change-none')).flatMap(e => {
      /* On one line, as in the cell of a list. */
      e.classList.remove('lz-change-wrap');
      e.style.maxInlineSize = '10rem';
      const range = document.createRange();
      const boxes = [...e.children].filter(one => !one.classList.contains('lz-sr')).map(one => {
        if (!one.classList.contains('lz-change-none')) return one.getBoundingClientRect();
        range.selectNodeContents(one);
        return range.getBoundingClientRect();
      }).toSorted((a, b) => a.left - b.left);
      return boxes.slice(1).map((box, at) => Math.round(boxes[at]!.right - box.left)).filter(over => over > 0);
    }));
    expect(crossed).toEqual([]);
    await page.close();
  });
});
