import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { areaFile, areas } from '../../docs/library/site/areas.mjs';
import { groups } from '../../docs/library/site/catalog.mjs';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* DS-04.3. The pages beside the components: the start, the areas, the playground, the state of the components and the changes. */
const SITE = path.join(ROOT, 'docs/library/dist/site');
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
/** Every part of the site that the order of 2026-12-24 names, and where it is. */
const ordered = {
  'Introduction': 'index', 'Getting started': 'guides/getting-started', 'Installation': 'guides/getting-started', 'Architecture': 'guides/architecture', 'Foundations': 'area-foundations', 'Design tokens': 'guides/design-system',
  'Colors': 'Colors', 'Typography': 'Typography', 'Spacing': 'Spacing', 'Borders, elevation and shadows': 'Elevation', 'Motion': 'Motion', 'Icons': 'Icon', 'Layout grid': 'LayoutGrid', 'Themes': 'guides/themes', 'Components': 'index',
  'Data grid': 'area-grid', 'Forms': 'area-forms', 'Charts': 'area-charts', 'Navigation': 'area-navigation', 'Feedback': 'area-messages', 'Overlays': 'area-dialogs', 'Enterprise patterns and page templates': 'area-patterns',
  'Playground': 'playground', 'Theme editor': 'theme-editor', 'Accessibility': 'guides/accessibility', 'Arabic and RTL': 'guides/arabic-rtl', 'Admin framework': 'guides/serenity', 'React': 'guides/react', 'C#': 'guides/csharp',
  'Developer guides': 'guides/developer', 'Migration guides': 'guides/versioning-migration', 'Releases and changelog': 'changelog', 'Contribution': 'guides/contributing-components', 'Component status': 'status', 'Tests and coverage': 'coverage',
};
const own = ['index', ...areas.map(({ id }) => areaFile(id)), 'playground', 'status', 'changelog'];
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(SITE);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

describe.each(['ar', 'en'] as const)('sections in %s', language => {
  test('every ordered part has a page, and each page is reached from the start', () => {
    expect(Object.entries(ordered).filter(([, file]) => !fs.existsSync(path.join(SITE, language, `${file}.html`))).map(([name]) => name)).toEqual([]);
    const linked = new Set(own.flatMap(file => [...fs.readFileSync(path.join(SITE, language, `${file}.html`), 'utf8').split('<main')[1]!.matchAll(/href="([^"#]+)\.html/g)].map(([, to]) => to!)));
    expect(Object.values(ordered).filter(file => file !== 'index' && !linked.has(file))).toEqual([]);
    expect(groups.flatMap(({ parts }) => parts).filter(({ name }) => !linked.has(name))).toEqual([]);
  });

  test.each([['a desktop', 1280], ['a phone', 320]] as const)('can be read and used on %s', async (_, width) => {
    const page = await browser.newPage({ viewport: { width, height: 800 }, reducedMotion: 'reduce' });
    const wrong: string[] = [];
    page.on('pageerror', error => wrong.push(error.message));
    for (const file of own) {
      await page.goto(`${server.url}/${language}/${file}.html`);
      await page.addScriptTag({ content: axe });
      const { faults, sideways, links } = await page.evaluate(async () => {
        const { violations } = await (window as unknown as { axe: { run(): Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run();
        return { faults: violations.map(({ id, nodes }) => `${id}: ${nodes[0]!.html.slice(0, 200)}`), sideways: document.documentElement.scrollWidth - innerWidth, links: [...document.querySelectorAll<HTMLAnchorElement>('main a')].map(one => one.href).filter(href => href.startsWith(location.origin)) };
      });
      wrong.push(...faults.map(fault => `${file}: ${fault}`), ...(sideways > 0 ? [`${file}: scrolls ${sideways} pixels sideways`] : []));
      wrong.push(...links.filter(href => !fs.existsSync(path.join(SITE, new URL(href).pathname))).map(href => `${file}: ${href} does not exist`));
      if (file !== 'index' && (await page.locator('main .lz-crumbs a').count()) < 1) wrong.push(`${file}: does not say where it stands`);
    }
    await page.close();
    expect(wrong).toEqual([]);
  });

  test('a component leads back to its area, and the playground opens at the right place', async () => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${language}/Button.html`);
    await page.locator('main .lz-crumbs a').last().click();
    await page.waitForURL('**/area-actions.html');
    await page.goto(`${server.url}/${language}/playground.html`);
    await page.locator('main a[href="Button.html#try"]').click();
    await page.locator('#try').waitFor();
    await page.waitForFunction(() => { const { top } = document.querySelector('#try')!.getBoundingClientRect(); return top >= 0 && top < innerHeight; });
    await page.close();
  });
});
