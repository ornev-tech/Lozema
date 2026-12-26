/* DS-31, run as tests/browser/consistency.test.ts. Every component of the library as a browser computes it, in two ways.
   1. All shared tokens are changed at once. What keeps its value stands on no token: a color, size, weight, line height, corner, shadow or time that somebody wrote by hand.
   2. The values that are left are counted, so that a height or a letter size which only one component has can be seen.
   node tests/design/consistency.mjs [names]   needs: pnpm build --web. The result goes to artifacts/consistency.json. */
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

const SITE = process.env.SITE ?? path.join(ROOT, 'docs/library/dist/site');
export const pages = JSON.parse(fs.readFileSync(path.join(SITE, 'pages.json'), 'utf8')).pages;
const css = fs.readdirSync(path.join(ROOT, 'src/Lozema.Core/dist')).filter(name => name.endsWith('.css')).map(name => fs.readFileSync(path.join(ROOT, 'src/Lozema.Core/dist', name), 'utf8')).join('\n');
export const tokens = [...new Set(css.match(/--lozema-[\w-]+(?=\s*:)/g))];

/** Runs in the page: what each element inside the example looks like. */
function look() {
  const NAMES = ['color', 'backgroundColor', 'borderTopColor', 'borderInlineStartColor', 'fill', 'stroke', 'boxShadow', 'fontFamily', 'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'borderTopWidth', 'borderInlineStartWidth', 'borderStartStartRadius', 'paddingBlockStart', 'paddingInlineStart', 'rowGap', 'columnGap', 'marginBlockStart', 'marginInlineStart', 'minHeight', 'transitionDuration', 'animationDuration'];
  const roots = [document.querySelector('.site-stage'), ...document.querySelectorAll('dialog[open], [popover]:popover-open')].filter(Boolean);
  const all = new Set(roots.flatMap(root => [...root.querySelectorAll('*')]));
  return [...all].map(element => {
    const style = getComputedStyle(element), box = element.getBoundingClientRect(), given = {};
    for (const name of NAMES) given[name] = style[name];
    const owner = element.closest('[class*="lz-"]');
    const own = [...element.classList].filter(name => name.startsWith('lz-'));
    /* What is cut to nothing or fully clear, such as words for screen readers and the native field below a drawn one, has no look. */
    return { tag: element.localName, name: own.length ? own.join('.') : `${owner ? [...owner.classList].filter(name => name.startsWith('lz-')).join('.') : ''} ${element.localName}`.trim(), seen: box.width > 0 && box.height > 0 && style.opacity !== '0' && style.clipPath !== 'inset(50%)' && element.checkVisibility({ contentVisibilityAuto: true }), inSvg: Boolean(element.closest('svg')), hasText: [...element.childNodes].some(node => node.nodeType === 3 && node.data.trim()), hasBorder: style.borderTopStyle !== 'none', height: Math.round(box.height * 10) / 10, inline: element.getAttribute('style') ?? '', given };
  });
}

/** Runs in the page: every token gets another value of its own kind. Tokens that point to others follow by themselves. */
function shift(names) {
  const probe = document.createElement('i');
  document.body.append(probe);
  const root = getComputedStyle(document.documentElement), rules = [];
  const color = value => { probe.style.color = ''; probe.style.color = value; if (!probe.style.color) return null; return getComputedStyle(probe).color; };
  names.forEach((name, at) => {
    const value = root.getPropertyValue(name).trim();
    if (!value) return;
    let next = null;
    if (/^-?[\d.]+(px|rem|em)$/.test(value)) next = value.replace(/[\d.]+/, number => String(Number(number) * 1.5 + (value.endsWith('px') && Number(number) < 4 ? 2 : Number(number) ? 0 : 0.3)));
    else if (/^[\d.]+m?s$/.test(value)) next = '7ms';
    else if (/weight/.test(name)) next = String(Number(value) >= 600 ? Number(value) - 90 : Number(value) + 90);
    else if (/^\d\.\d+$/.test(value) && /line/.test(name)) next = String(Number(value) + 0.4);
    else if (/font(-number|-code)?$/.test(name)) next = 'serif';
    else if (color(value)) next = `rgb(${90 + (at * 7) % 80} ${20 + (at * 13) % 90} ${130 + (at * 11) % 100})`;
    else if (/shadow|ring/.test(name) && value !== 'none') next = '0 0 7px 3px rgb(1 2 3)';
    if (next) rules.push(`${name}: ${next} !important`);
  });
  probe.remove();
  const sheet = document.createElement('style');
  sheet.textContent = `:root, [data-lz-theme], [data-density], [lang], .lz-app { ${rules.join('; ')} }`;
  document.head.append(sheet);
  return rules.length;
}

/** Why a value may keep standing by itself. The first that fits counts; what fits none is a fault. */
export const REASONS = [
  ['The logo is the same in every theme', what => what.startsWith('lz-logo')],
  ['Data, not design: the color that a person chose', what => what.startsWith('lz-swatch |')],
  ['A picture without a color of its own: its parts have theirs, or it is filled with a pattern', what => /\| (fill|stroke) \| (rgb\(0, 0, 0\)|url)/.test(what)],
  ['Drawn by the browser and not seen', what => /^lz-chart-(plot input|time hr) \|/.test(what)],
  ['One to three pixels between or around small parts, or a line that means something', what => /\| -?[0-3](\.\d+)?px$/.test(what)],
  ['Half of what a line of text leaves over', what => /^lz-input\S* \| padding\w+ \| (3\.2|6\.4)px$/.test(what)],
  ['Round by its nature', what => what.endsWith('| 50%')],
  ['Room for content, and the smallest area to press', what => /\| minHeight \|/.test(what)],
  ['Told to wait by its property', what => what.startsWith('lz-wait | animationDuration')],
  ['The free grid of the framework measures its rows itself', what => /^(bdi|div|span|input|lz-num|lz-sr|lz-group-total) \| (lineHeight|padding\w+|margin\w+|columnGap|rowGap) \| [\d.]+px$/.test(what)],
  ['Tabs of a form that the framework draws', what => /^(a|div|ul) \| /.test(what)],
];
export const faultsOf = kept => kept.filter(one => !REASONS.some(([, fits]) => fits(one.what)));

const isNothing = (name, value) => /^(0px|0s|normal|none|auto|rgba\(0, 0, 0, 0\)|0px 0px)$/.test(value) || (name === 'fontWeight' && value === '');

const numbered = list => {
  const met = {};
  return new Map(list.map(one => [`${one.name} ${met[one.name] = (met[one.name] ?? 0) + 1}`, one]));
};

export async function audit(browser, url, { names = pages.map(page => page.name), language = 'ar', withStates = true } = {}) {
  const page = await (await browser.newContext({ viewport: { width: 1300, height: 900 }, reducedMotion: 'no-preference' })).newPage();
  const kept = new Map(), counted = {};
  for (const name of names) {
    const { states } = pages.find(one => one.name === name);
    for (const scene of withStates ? ['', ...states.map(one => one.id ?? one)] : ['']) {
      await page.goto('about:blank');
      await page.goto(`${url}/${language}/stage/${name}.html#language=${language}${scene && `&scene=${scene}`}`);
      await page.locator('.site-stage > *').first().waitFor({ state: 'attached' });
      await page.waitForTimeout(250);
      const before = await page.evaluate(look);
      await page.evaluate(shift, tokens);
      await page.waitForTimeout(400);
      /* A slow machine may still be on the way to the new color. */
      await page.evaluate(() => { for (const one of document.getAnimations()) if (one instanceof CSSTransition) one.finish(); });
      const after = await page.evaluate(look);
      /* Higher rows make a grid draw fewer of them, so elements are paired by their name and their place among those of that name. */
      const paired = numbered(after);
      for (const [key, one] of numbered(before)) {
        if (!one.seen || (one.inSvg && one.tag !== 'svg' && one.tag !== 'text' && one.tag !== 'path')) continue;
        const next = paired.get(key);
        /* What the longer text pushed out of sight takes the new values only when it comes back into sight (content-visibility). */
        if (!next?.seen) continue;
        for (const [property, value] of Object.entries(one.given)) {
          if (isNothing(property, value)) continue;
          if (/^border.*(Color|Width)$/.test(property) && !one.hasBorder) continue;
          if (/^(color|font|line|letter)/.test(property) && !one.hasText) continue;
          if (/^(fill|stroke)$/.test(property) && !one.inSvg) continue;
          if (one.hasText || !/^(color|font|line)/.test(property)) { (counted[property] ??= {})[value] ??= {}; counted[property][value][name] = (counted[property][value][name] ?? 0) + 1; }
          if (next.given[property] !== value) continue;
          const what = `${one.name} | ${property} | ${value}`;
          if (!kept.has(what)) kept.set(what, new Set());
          kept.get(what).add(`${name}${scene && `#${scene}`}`);
        }
      }
    }
  }
  await page.context().close();
  return { kept: [...kept].map(([what, where]) => ({ what, where: [...where] })), counted };
}

if (process.argv[1] === import.meta.filename) {
  const browser = await launch(), server = await serve(SITE);
  const result = await audit(browser, server.url, { ...(process.argv.length > 2 && { names: process.argv.slice(2) }), withStates: !process.env.QUICK });
  await browser.close();
  server.close();
  fs.mkdirSync(path.join(ROOT, 'artifacts'), { recursive: true });
  fs.writeFileSync(path.join(ROOT, `artifacts/${process.env.OUT ?? 'consistency'}.json`), JSON.stringify(result, null, 1));
  const faults = new Set(faultsOf(result.kept));
  for (const one of result.kept.toSorted((a, b) => a.what.localeCompare(b.what))) console.log(`${faults.has(one) ? 'FAIL ' : '     '}${one.what}   [${one.where.slice(0, 3).join(', ')}${one.where.length > 3 ? ` and ${one.where.length - 3}` : ''}]`);
  console.log(`${result.kept.length} values without a token, ${faults.size} without a reason`);
}
