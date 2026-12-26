import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { chromium, type Browser, type Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, inject, test } from 'vitest';
import { LANGUAGES, open, sql } from '../app/app.ts';
import { ROOT } from '../lib/source-files.mjs';
import { SIZES, THEMES } from '../visual/scenes.mjs';
import { SCENES, type Scene } from './pages.ts';

/* QA-02.2. The real pages with invented data, in both languages, on three sizes, in every theme. Each picture goes to
   artifacts/pages/<LOZEMA_PICTURES or now>/, where compare.mjs finds those of two versions. On the way every page is measured:
   no axe finding in any theme, and no sideways scroll. */
const OUT = path.join(ROOT, 'artifacts/pages', process.env['LOZEMA_PICTURES'] ?? 'now');
/* The version that a change is compared with only gives its pictures. Its faults are known or already repaired. */
const MEASURE = process.env['LOZEMA_PICTURES'] !== 'before';
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');

let browser: Browser;
let records: { product: number; order: number; person: number };
beforeAll(async () => {
  /* After a change of theme Chromium may draw only a part of a surface anew, and the edges of the logo then came out in one of two ways: about 20 of
     1,785 pictures differed between two runs of one version. Drawn whole, all were the same. */
  browser = await chromium.launch({ args: ['--font-render-hinting=none', '--disable-partial-raster'] });
  /* The page of people shows who has signed in, so everyone does before the first picture. */
  for (const person of ['app-ar', 'app-en', 'demo-viewer'] as const) await (await open(browser, person, '/health/live')).context().close();
  /* The invented orders lie a number of minutes before the moment that filled the database, and the other version is filled some minutes later. Just after
     midnight an order would stand on another day there. So all are moved, as if both databases had been filled when the day began. */
  sql(`WITH moved AS (UPDATE "Orders" SET "OrderDate" = "OrderDate" - ("InsertDate" - date_trunc('day', "InsertDate", 'Asia/Riyadh')) RETURNING 1) SELECT count(*) FROM moved`);
  records = sql(`SELECT json_build_object('product', (SELECT min("ProductId") FROM "Products"), 'order', (SELECT min("OrderId") FROM "Orders"), 'person', (SELECT "UserId" FROM "Users" WHERE "Username" = 'demo-editor'))`);
});
afterAll(async () => { await browser?.close(); });

async function visit(scene: Scene, lang: 'ar' | 'en', size: (typeof SIZES)[number]): Promise<Page> {
  const view = { viewport: { width: size.width, height: size.height } };
  const address = scene.address.replace('{product}', String(records.product)).replace('{order}', String(records.order)).replace('{person}', String(records.person));
  const nobody = scene.person === 'nobody';
  const person = scene.person === undefined || scene.person === 'nobody' ? `app-${lang}` as const : scene.person;
  const page = nobody
    ? await (await browser.newContext({ ...view, baseURL: inject('app').url, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, reducedMotion: 'reduce', timezoneId: 'Asia/Riyadh' })).newPage()
    : await open(browser, person, '/health/live', view);
  if (scene.look) await page.route(url => url.pathname === address, async route => {
    const answer = await route.fetch();
    let html = await answer.text();
    if (scene.look?.density) html = html.replace('data-grid-density="compact"', `data-grid-density="${scene.look.density}"`);
    if (scene.look?.layout) html = html.replace('data-record-layout="tabbed"', `data-record-layout="${scene.look.layout}"`);
    await route.fulfill({ response: answer, body: html });
  });
  await scene.before?.(page);
  await page.goto(address);
  if (await page.evaluate(() => document.documentElement.lang) !== lang) {
    if (!nobody) throw new Error(`${scene.name} is not in the language ${lang}`);
    await Promise.all([page.waitForEvent('load'), page.click(`button[name=language][value=${lang}]`)]);
  }
  await page.waitForLoadState('networkidle');
  await scene.act?.(page);
  await page.evaluate(async () => {
    await document.fonts.ready;
    /* Grids measure themselves once more after they were made. */
    await new Promise<void>(done => {
      let timer = setTimeout(done, 500);
      new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 500); }).observe(document.body, { childList: true, subtree: true });
    });
  });
  return page;
}

const show = (page: Page, theme: string) => page.evaluate(async t => {
  /* Moments, versions and counts of visitors differ in each run. The page renews its times, so they are replaced before each picture. */
  for (const ago of document.querySelectorAll('time[tabindex]')) ago.textContent = document.documentElement.lang === 'ar' ? 'منذ قليل' : 'a moment ago';
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  while (walker.nextNode()) {
    const node = walker.currentNode as Text;
    const text = node.data.replace(/\b\d\d:\d\d\b/g, '00:00')
      .replace(/^Lozema \d.*$/, 'Lozema 0.0.0')
      /* The footer names the version and the commit, and two versions never have the same commit. */
      .replace(/^\d+\.\d+\.\S+ \([0-9a-f]{12}\)$/, '0.0.0')
      /* The usage report names the version, and counts the people that other pictures signed in. Its receiver has another port in each run. */
      .replace(/"(installation|version|day|month)": (?:"[^"]*"|\d+)/g, '"$1": 0')
      .replace(/127\.0\.0\.1:\d+/g, '127.0.0.1:0')
      /* The page of the texts says how many the application has, which every new feature changes. A language that lacks some still shows. */
      .replace(/\b(\d{4,}) (of|من) \1\b/g, '1000 $2 1000')
      .replace(/^(.*\b200 (?:of|من) )\d,\d{3}\b/, '$11,000');
    if (text !== node.data) node.data = text;
  }
  document.documentElement.dataset['lzTheme'] = t;
  await document.fonts.ready;
  const frame = () => new Promise(requestAnimationFrame);
  for (let still = 0, frames = 0; still < 2; frames++) {
    if (frames > 300) throw new Error('The page does not come to rest after a change of theme.');
    await frame();
    /* The browser can go on listing a transition that has ended. */
    still = document.getAnimations().some(a => a instanceof CSSTransition && a.playState !== 'finished') ? 0 : still + 1;
  }
  /* The head of a grid has another height in some themes, and the framework gives the rows the rest about 200 ms later. A picture before that and one after it
     differ in the line below the last row. */
  const heights = () => [...document.querySelectorAll('.slick-viewport')].map(part => part.getBoundingClientRect().height).join();
  if (document.querySelector('.slick-viewport')) for (let last = heights(), since = performance.now(), start = since; performance.now() - since < 300;) {
    if (performance.now() - start > 5000) throw new Error('The grid does not come to rest after a change of theme.');
    await frame();
    const now = heights();
    if (now !== last) [last, since] = [now, performance.now()];
  }
}, theme);

/** The whole page is checked in the first theme. The others change only colors. */
const faults = (page: Page, whole: boolean) => page.evaluate(async all => {
  const { run } = (globalThis as unknown as { axe: { run(c: object, o: object): Promise<{ violations: { id: string; nodes: { target: string[]; any: { message: string }[] }[] }[] }> } }).axe;
  const { violations } = await run(document, { runOnly: all ? ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] : { type: 'rule', values: ['color-contrast'] } });
  const wide = document.documentElement.scrollWidth - document.documentElement.clientWidth;
  return [
    ...violations.flatMap(v => v.nodes.slice(0, 3).map(n => `${v.id}: ${n.target.join(' ')} ${v.id === 'color-contrast' ? n.any[0]?.message ?? '' : ''}`)),
    ...(all && wide > 0 ? [`sideways scroll of ${wide}px`] : []),
  ];
}, whole);

/* The library beside the application has pictures of its own, see tests/visual/. */
test.runIf(MEASURE)('every page of the menu has its pictures', async () => {
  const page = await open(browser, 'app-en', '/');
  const menu = await page.$$eval('.lz-side nav a[href]:not([href^="/library/"])', links => links.map(link => new URL((link as HTMLAnchorElement).href).pathname));
  await page.context().close();
  expect(menu.length).toBeGreaterThan(10);
  expect(menu.filter(address => !SCENES.some(scene => scene.address === address))).toEqual([]);
});

test.runIf(MEASURE)('a planted fault is found in every theme', async () => {
  const page = await visit({ name: 'planted', address: '/account/profile' }, 'en', SIZES[2]!);
  await page.evaluate(axe);
  for (const theme of THEMES) {
    await page.evaluate(color => {
      /* The name of the page stands in the header for wide windows and in the page for narrow ones. */
      const title = [...document.querySelectorAll('h1')].find(one => one.checkVisibility())!;
      title.id = 'planted';
      title.style.color = color;
    }, theme === 'azure-dark' ? '#444' : '#ccc');
    await show(page, theme);
    const found = await faults(page, theme === THEMES[0]);
    expect(found.some(f => f.startsWith('color-contrast: #planted')), theme).toBe(true);
  }
  await page.evaluate(() => { document.querySelector<HTMLElement>('main form')!.style.width = '900px'; });
  expect((await faults(page, true)).some(f => f.startsWith('sideways scroll'))).toBe(true);
  await page.context().close();
});

describe.each(LANGUAGES)('%s', lang => {
  /* The invented people read Arabic. */
  for (const scene of SCENES.filter(s => !s.person?.startsWith('demo-') || lang === 'ar')) test.concurrent(scene.name, async () => {
    const problems: string[] = [];
    for (const size of SIZES) {
      if (scene.sizes && !scene.sizes.includes(size.name)) continue;
      const page = await visit(scene, lang, size);
      if (MEASURE) await page.evaluate(axe);
      for (const theme of THEMES) {
        await show(page, theme);
        const file = path.join(OUT, scene.name, `${theme}-${lang}-${size.name}.png`);
        fs.mkdirSync(path.dirname(file), { recursive: true });
        await page.screenshot({ path: file, fullPage: true, animations: 'disabled' });
        if (MEASURE) problems.push(...(await faults(page, theme === THEMES[0])).map(f => `${size.name} ${theme}: ${f}`));
      }
      await page.context().close();
    }
    expect(problems).toEqual([]);
  });
});
