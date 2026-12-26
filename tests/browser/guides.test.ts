import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { readGuides } from '../../docs/library/site/guides/guides.mjs';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { underlines } from '../lib/underlines.mjs';

/* DS-19.2. The guides of docs/guides as pages of the library site. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const guides = readGuides();
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

describe.each(['ar', 'en'] as const)('guides in %s', language => {
  test.each([['a desktop', 1280, 900], ['a phone', 320, 720]] as const)('can be read on %s', async (_, width, height) => {
    const page = await browser.newPage({ viewport: { width, height }, reducedMotion: 'reduce' });
    const wrong: string[] = [];
    for (const { name, title, headings } of guides) {
      await page.goto(`${server.url}/${language}/guides/${name}.html`);
      expect(await page.locator('h1').innerText()).toBe(title[language]);
      expect(await page.locator('article :is(h2, h3)').evaluateAll(all => all.map(one => one.id))).toEqual(headings[language].map(one => one.id));
      await page.addScriptTag({ content: axe });
      const found = await page.evaluate(async () => {
        const { violations } = await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run();
        return { faults: violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 200)}`), sideways: document.documentElement.scrollWidth - innerWidth };
      });
      wrong.push(...found.faults.map(fault => `${name}: ${fault}`), ...(found.sideways > 0 ? [`${name}: scrolls ${found.sideways} pixels sideways`] : []));
      wrong.push(...(await underlines(page)).map(text => `${name}: ${text} is underlined`));
      const targets = await page.locator('article a').evaluateAll(all => all.map(one => (one as HTMLAnchorElement).href).filter(href => href.startsWith(location.origin)));
      for (const target of new Set(targets)) if (!(await page.request.get(target)).ok()) wrong.push(`${name}: ${target} does not exist`);
    }
    await page.close();
    expect(wrong).toEqual([]);
  });
});
