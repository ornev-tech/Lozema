/* Opens one example of the component library by itself, as its playground does, and checks what holds for every example. */
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { launch } from './browser.mjs';
import { serve } from './serve.mjs';
import { ROOT } from './source-files.mjs';

export type Language = 'ar' | 'en';
export const languages = ['ar', 'en'] as const;
export const allThemes = ['haly', 'haly-red', 'lozema-white', 'azure-classic', 'azure-accessible', 'azure-dark', 'contrast'] as const;
export type Values = Record<string, string | number | boolean>;

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

export const openStage = async () => {
  const browser: Browser = await launch();
  const server = await serve(path.join(ROOT, 'docs/library/dist/site'));
  const addressOf = (name: string, language: Language, theme: string, values: Values) =>
    `${server.url}/${language}/stage/${name}.html#${new URLSearchParams({ language, theme, ...Object.fromEntries(Object.entries(values).map(([key, value]) => [`p.${key}`, JSON.stringify(value)])) })}`;
  return {
    /** A new page with the example. `faults` collects what the console and the network report. */
    open: async (name: string, language: Language, { theme = 'haly', width = 1300, height = 900, values = {} }: { theme?: string; width?: number; height?: number; values?: Values } = {}) => {
      const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
      const faults: string[] = [];
      page.on('pageerror', error => faults.push(error.message));
      page.on('console', message => { if (message.type() === 'error') faults.push(message.text()); });
      page.on('response', response => { if (response.status() >= 400 && !response.url().endsWith('/favicon.ico')) faults.push(`${response.url()} is missing`); });
      await page.goto(addressOf(name, language, theme, values));
      await page.locator('.site-stage > *').first().waitFor({ state: 'attached' });
      /* The example listens to keys in effects, and these run after its first drawing. A key pressed before that goes nowhere. */
      await page.evaluate(() => new Promise<void>(done => { requestAnimationFrame(() => requestAnimationFrame(() => done())); }));
      return { page, faults };
    },
    /** Another theme, state or language in the same page. */
    change: (page: Page, name: string, language: Language, theme: string, values: Values = {}) => page.evaluate(address => {
      location.hash = new URL(address).hash;
      const drawn = () => new Promise<void>(done => { requestAnimationFrame(() => requestAnimationFrame(() => done())); });
      /* The admin framework fades every element to its new color, for a moment also with reduced motion. When the color of a parent
         has arrived, the fade of what inherits it can start, so this looks again until nothing moves twice in a row. On a slow machine Safari's engine
         begins the second fade a little after the end of the first. */
      const settled = async (still = 0): Promise<void> => {
        await drawn();
        const moving = document.getAnimations().filter(one => one.playState === 'running' && one.effect?.getComputedTiming().endTime !== Infinity);
        if (!moving.length) return still ? undefined : settled(1);
        await Promise.allSettled(moving.map(one => one.finished));
        return settled();
      };
      return settled();
    }, addressOf(name, language, theme, values)),
    close: async () => {
      await browser.close();
      server.close();
    },
  };
};

/** `whole` is false for a single component: only a page needs a main heading. */
export const checkAccess = async (page: Page, whole = true): Promise<string[]> => {
  if (!(await page.evaluate(() => 'axe' in globalThis))) await page.addScriptTag({ content: axe });
  return page.evaluate(async isPage => {
    const { run } = (globalThis as unknown as { axe: { run(where: object, options: object): Promise<{ violations: { id: string; nodes: { target: string[]; any: { data?: { fgColor?: string; bgColor?: string } }[] }[] }[] }> } }).axe;
    /* No rule here reads style sheets. To load them ahead, axe asks for the imports of a sheet beside the page, where they are not. */
    const { violations } = await run(document, { preload: false, runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'], rules: { 'page-has-heading-one': { enabled: isPage } } });
    return violations.map(one => `${one.id}: ${one.nodes.map(({ target, any: [first] }) => `${target.join(' ')}${first?.data?.fgColor ? ` ${first.data.fgColor} on ${first.data.bgColor}` : ''}`).join(', ')}`);
  }, whole);
};

/** What stands outside the page on either side. */
export const isSideways = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
