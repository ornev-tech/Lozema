import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { parts as all } from '../../docs/library/site/catalog.mjs';
import { allThemes, checkAccess, isSideways, languages, openStage, type Values } from '../lib/stage';

/* DS-10.3. Spacing, elevation, motion, columns, theme and focus: the acceptance tests of LZ-FND-03, 05, 06, 07, 08 and 09. */
let stage: Awaited<ReturnType<typeof openStage>>;
beforeAll(async () => { stage = await openStage(); });
afterAll(() => stage?.close());

const parts = all.filter(part => part.group.folder === 'foundations');
const casesOf = (part: (typeof parts)[number]): Values[] => (part.controls ?? []).flatMap(({ name, kind, values = [] }) => (kind === 'boolean' ? [true, false] : values).map((value): Values => ({ [name]: value })));

test('each of the six foundations has a page', () => {
  expect(parts.flatMap(part => part.covers ?? []).toSorted()).toEqual(['LZ-FND-03', 'LZ-FND-05', 'LZ-FND-06', 'LZ-FND-07', 'LZ-FND-08', 'LZ-FND-09']);
});

describe.concurrent.each(languages)('%s', language => {
  test.each(parts.map(part => [part.name, part] as const))('%s has no accessibility fault in any theme or setting, on a wide screen and on a phone', async (name, part) => {
    const { page, faults } = await stage.open(name, language);
    const found: string[] = [];
    for (const width of [1300, 320]) {
      await page.setViewportSize({ width, height: 900 });
      for (const [theme, values] of [...allThemes.map(one => [one, {}] as const), ...casesOf(part).map(one => ['haly', one] as const)]) {
        await stage.change(page, name, language, theme, values);
        found.push(...(await checkAccess(page, false)).map(one => `${theme} ${JSON.stringify(values)} at ${width}: ${one}`));
        if (await isSideways(page)) found.push(`${theme} ${JSON.stringify(values)} at ${width}: sideways`);
      }
    }
    await page.close();
    expect([...new Set(found)]).toEqual([]);
    expect(faults).toEqual([]);
  }, 120_000);

  test('colors: a role shows the color that the theme gives it, and another one in a dark theme', async () => {
    const { page } = await stage.open('Colors', language);
    const read = () => page.locator('.site-role').evaluate(one => {
      const { color, backgroundColor, borderTopColor } = getComputedStyle(one);
      return [color, backgroundColor, borderTopColor].join(' | ');
    });
    const { controls = [] } = all.find(part => part.name === 'Colors')!;
    const roles = controls.find(one => one.name === 'role')!.values!.map(String);
    const seen: string[] = [];
    for (const role of roles) {
      await stage.change(page, 'Colors', language, 'haly', { role });
      const light = await read();
      await stage.change(page, 'Colors', language, 'azure-dark', { role });
      expect(await read(), role).not.toBe(light);
      seen.push(light);
    }
    expect(new Set(seen).size).toBe(roles.length);
    await page.close();
  });

  test('typography: the letters of both languages come from the fonts of Lozema, and titles are larger than text', async () => {
    const { page } = await stage.open('Typography', language);
    await page.evaluate(() => document.fonts.ready);
    const loaded = await page.evaluate(() => [...document.fonts].filter(one => one.status === 'loaded').map(one => one.family.replaceAll('"', '')));
    expect(loaded).toEqual(expect.arrayContaining(['Poppins', 'IBM Plex Sans Arabic']));
    const sizes = await page.locator('.site-stage').evaluate(one => ['h2', 'h3', '.lz-small'].map(name => parseFloat(getComputedStyle(one.querySelector(name)!).fontSize)));
    expect(sizes).toEqual(sizes.toSorted((a, b) => b - a));
    expect(sizes[0]).toBeGreaterThan(sizes[2]!);
    await page.close();
  });

  test('print: on paper the page is without its buttons and without what is marked', async () => {
    const { page } = await stage.open('Print', language);
    const marked = page.locator('.lz-no-print');
    expect(await marked.isVisible()).toBe(true);
    await page.emulateMedia({ media: 'print' });
    expect(await marked.isVisible()).toBe(false);
    expect(await page.locator('.site-stage button').isVisible()).toBe(false);
    expect(await page.locator('.site-stage p').first().isVisible()).toBe(true);
    await page.emulateMedia({ media: 'screen' });
    /* The playground shows the paper on the screen, and what is not marked stays. */
    await stage.change(page, 'Print', language, 'haly', { paper: true, marked: false });
    await page.locator('.site-stage button').waitFor({ state: 'hidden' });
    expect(await page.locator('.site-stage p').count()).toBe(2);
    expect(await page.locator('.site-stage p').last().isVisible()).toBe(true);
    await stage.change(page, 'Print', language, 'haly');
    await page.locator('.site-stage button').waitFor({ state: 'visible' });
    await page.close();
  });

  test('spacing: no text is cut when the density changes, and the steps grow', async () => {
    const { page } = await stage.open('Spacing', language);
    const heights: number[] = [];
    for (const density of ['compact', 'regular', 'touch']) {
      await stage.change(page, 'Spacing', language, 'haly', { density });
      heights.push(await page.locator('.fnd-form button').evaluate(one => one.getBoundingClientRect().height));
      expect(await page.locator('.fnd-form :is(button, input, label)').evaluateAll(list => list.filter(one => one.scrollHeight > one.clientHeight + 1 && one.clientHeight > 0).length)).toBe(0);
    }
    expect(heights).toEqual([28, 32, 44]);
    const steps = await page.locator('.fnd-bar').evaluateAll(list => list.map(one => one.getBoundingClientRect().width));
    expect(steps).toEqual([4, 6, 8, 10, 12, 14, 16, 20, 24, 28, 32, 36, 40, 48, 56]);
    await page.close();
  });

  test('elevation: every level has an edge, which high contrast keeps without the shadows', async () => {
    const { page } = await stage.open('Elevation', language, { theme: 'contrast' });
    const read = () => page.locator('.fnd-level').evaluateAll(list => list.map(one => { const { boxShadow, borderTopWidth, borderTopColor, backgroundColor } = getComputedStyle(one); return { shadow: boxShadow !== 'none', edge: Number.parseFloat(borderTopWidth) >= 1 && borderTopColor !== backgroundColor }; }));
    expect((await read()).filter(one => !one.edge || one.shadow)).toEqual([]);
    await stage.change(page, 'Elevation', language, 'haly');
    expect((await read()).map(one => one.shadow)).toEqual([false, true, true, true, true]);
    await page.close();
  });

  test('motion: nothing moves for people who ask for less, and the start side is that of the language', async () => {
    const { page } = await stage.open('Motion', language);
    const places = () => page.locator('.fnd-runner').evaluateAll(list => list.map(one => Math.round(one.getBoundingClientRect().left)));
    const durations = () => page.locator('.fnd-runner').evaluateAll(list => list.map(one => getComputedStyle(one).transitionDuration));
    expect(await durations()).toEqual(['0s', '0s', '0s']);
    const [before] = await places();
    await page.getByRole('button').click();
    const after = await places();
    /* At the end at once, all three. */
    expect(new Set(after).size).toBe(1);
    expect(Math.sign(after[0]! - before!)).toBe(language === 'ar' ? -1 : 1);
    await page.emulateMedia({ reducedMotion: 'no-preference' });
    expect(await durations()).toEqual(['0.12s', '0.2s', '0.32s']);
    await page.close();
  });

  test('columns: one at 390, eight and four on a tablet, and the first at the start of the line', async () => {
    const { page } = await stage.open('LayoutGrid', language, { width: 390 });
    const boxes = () => page.locator('.lz-cols > *').evaluateAll(list => list.map(one => { const { left, top, width } = one.getBoundingClientRect(); return { left, top, width }; }));
    let [main, summary] = await boxes();
    expect([main!.width === summary!.width, summary!.top > main!.top, await isSideways(page)]).toEqual([true, true, false]);
    await page.setViewportSize({ width: 768, height: 900 });
    [main, summary] = await boxes();
    expect(main!.top).toBe(summary!.top);
    /* Twelve columns with eleven gaps of 16 pixels: eight of them are twice four and one gap. */
    expect(Math.abs(main!.width - (2 * summary!.width + 16))).toBeLessThan(1);
    expect(main!.left < summary!.left).toBe(language === 'en');
    const rows = async () => new Set((await boxes()).map(one => Math.round(one.top))).size;
    await stage.change(page, 'LayoutGrid', language, 'haly', { layout: 'equal' });
    expect(await rows()).toBe(2);
    await page.setViewportSize({ width: 1300, height: 900 });
    expect(await rows()).toBe(1);
    await page.setViewportSize({ width: 2400, height: 900 });
    await stage.change(page, 'LayoutGrid', language, 'haly', { fixed: true });
    expect(await page.locator('.lz-container').evaluate(one => one.getBoundingClientRect().width)).toBe(1560);
    await page.close();
  });

  test('theme: a part takes a theme, a density and a direction of its own, and the page around it stays', async () => {
    const { page } = await stage.open('ThemeProvider', language);
    const around = () => page.locator('html').evaluate(one => [one.getAttribute('lang'), one.getAttribute('dir'), one.dataset['lzTheme'], getComputedStyle(document.body).backgroundColor]);
    const before = await around();
    const other = language === 'ar' ? 'en' : 'ar';
    await stage.change(page, 'ThemeProvider', language, 'haly', { density: 'touch', language: other });
    const part = await page.locator('.fnd-scope').evaluate(one => { const style = getComputedStyle(one); return [style.direction, style.colorScheme, getComputedStyle(one.querySelector('button')!).height, (Number.parseFloat(style.lineHeight) / Number.parseFloat(style.fontSize)).toFixed(2)]; });
    expect(part).toEqual([other === 'ar' ? 'rtl' : 'ltr', 'dark', '44px', other === 'ar' ? '1.71' : '1.50']);
    expect(await around()).toEqual(before);
    await page.close();
  });

  test('focus: every stop of the Tab key shows the ring in three themes, and a press of the pointer does not', async () => {
    const { page } = await stage.open('FocusRing', language);
    for (const theme of ['haly', 'azure-dark', 'contrast']) {
      await stage.change(page, 'FocusRing', language, theme);
      await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
      const stops = await page.locator('.fnd-rings :is(a, button)').count();
      const rings: string[] = [];
      for (let stop = 0; stop < stops; stop++) {
        await page.locator('.fnd-rings :is(a, button)').nth(stop).focus();
        await page.keyboard.press('Shift');
        rings.push(await page.evaluate(() => { const { outlineStyle, outlineWidth } = getComputedStyle(document.activeElement!); return `${outlineStyle} ${outlineWidth}`; }));
      }
      expect([theme, new Set(rings)]).toEqual([theme, new Set(['solid 2px'])]);
    }
    await page.evaluate(() => (document.activeElement as HTMLElement | null)?.blur());
    await page.locator('.fnd-ring button').first().click();
    expect(await page.locator('.fnd-ring button').first().evaluate(one => getComputedStyle(one).outlineStyle)).toBe('none');
    await page.close();
  });
});

test('an icon has three sizes, and is read out only when it has a label', async () => {
  const { page } = await stage.open('Icon', 'en');
  const three = page.locator('p > .lz-icon');
  expect(await three.evaluateAll(list => list.map(one => [one.getBoundingClientRect().width, one.getAttribute('aria-hidden'), one.getAttribute('aria-label')]))).toEqual([[16, 'true', null], [20, 'true', null], [24, null, 'Paid']]);
  expect(await page.getByRole('img').count()).toBe(1);
  /* Without a size it follows the text, as before. */
  expect(await page.locator('.site-icons .lz-icon').first().evaluate(one => (one.getBoundingClientRect().width / Number.parseFloat(getComputedStyle(one.parentElement!).fontSize)).toFixed(2))).toBe('1.15');
  await page.close();
});
