import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { LANGUAGES, scenes, SIZES, THEMES } from '../visual/scenes.mjs';

/* Every scene of the visual check, in both directions, on three sizes, in every theme: no axe finding, no sideways scroll, mirrored layout. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/* Faults in the markup of the framework, that the adapters of Lozema.Bridge do not repair yet.
   The test also fails when one of these is gone, so that the list stays true. */
const KNOWN: Record<string, string[]> = {};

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

test('the build is there', () => expect(scenes(ROOT).length).toBeGreaterThan(0));

for (const scene of scenes(ROOT))
  for (const { lang, dir } of LANGUAGES)
    test.concurrent(`${scene.name}, ${lang}`, async () => {
      const url = `/a11y-${scene.name}-${lang}`;
      server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${dir}"><meta name="viewport" content="width=device-width">${scene.html(lang)}</html>`);
      const problems: string[] = [];
      const known = KNOWN[scene.name] ?? [];
      const seen = new Set<string>();
      for (const size of SIZES) {
        const page = await browser.newPage({ viewport: { width: size.width, height: size.height } });
        await page.goto(server.url + url);
        await page.addScriptTag({ content: axe });
        for (const theme of scene.themes ?? THEMES) {
          const found = await page.evaluate(
            async mode => {
              document.documentElement.dataset['lzTheme'] = mode;
              /* A color that fades to its new value is measured at its end. */
              for (let i = 0; i < 20; i++) {
                const fades = document.getAnimations().filter(a => a instanceof CSSTransition);
                if (!fades.length) break;
                for (const fade of fades) fade.finish();
              }
              const run = (globalThis as unknown as { axe: { run(c: object, o: object): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe.run;
              const { violations } = await run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
              const wide = document.documentElement.scrollWidth > innerWidth;
              const title = document.querySelector('h1')!.getBoundingClientRect();
              const text = document.createRange();
              text.selectNodeContents(document.querySelector('h1')!);
              const words = text.getBoundingClientRect();
              const atStart = document.dir === 'rtl' ? Math.abs(words.right - title.right) < 2 : Math.abs(words.left - title.left) < 2;
              return [...violations.map(v => `${v.id}: ${v.nodes.map(n => n.target.join(' ')).join(', ')}`), ...(wide ? ['sideways scroll'] : []), ...(atStart ? [] : ['the title does not start at the reading side'])];
            },
            theme,
          );
          for (const id of known) if (found.some(f => f.startsWith(`${id}:`))) seen.add(id);
          problems.push(...found.filter(f => !known.some(id => f.startsWith(`${id}:`))).map(f => `${theme} ${size.name}: ${f}`));
        }
        await page.close();
      }
      expect(problems).toEqual([]);
      expect([...seen].toSorted()).toEqual([...known].toSorted());
    });
