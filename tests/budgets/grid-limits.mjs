/* Measures how many rows the lists of the component library carry, and prints the table of docs/design-system/grid-limits.md. No check: run it by hand after a change to the lists.
   Run: node build/build.mjs && node tests/budgets/grid-limits.mjs */
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

const TIMES = Number(process.env.TIMES ?? 3);
/* A phone is played: its width and touch, and a processor four times slower. A real phone was not measured. */
const SCREENS = { desktop: { viewport: { width: 1280, height: 900 }, slower: 1 }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, slower: 4 } };
const COUNTS = [200, 10_000, 100_000, 500_000, 1_000_000];
const only = process.env.ONLY?.split(',');
const CASES = [
  ...COUNTS.map(rows => ['desktop', 'local', 'DataGrid', { rows: String(rows), data: 'local' }]),
  ...COUNTS.map(rows => ['desktop', 'server', 'DataGrid', { rows: String(rows) }]),
  ...COUNTS.map(rows => ['phone', 'local', 'DataGrid', { rows: String(rows), data: 'local' }]),
  ...COUNTS.map(rows => ['phone', 'server', 'DataGrid', { rows: String(rows) }]),
  ['desktop', 'cards', 'GridCards', { rows: '200' }],
  ['desktop', 'endless', 'LongGrid', {}],
  ['phone', 'endless', 'LongGrid', {}],
].filter(([screen, kind]) => !only || only.includes(`${screen}-${kind}`));
const MOST = 60_000;
const middle = all => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)];
const [browser, server] = await Promise.all([launch(), serve(path.join(ROOT, 'docs/library/dist/site'))]);

/** From the last letter until other rows stand there. */
async function searched(page, words) {
  await page.evaluate(() => {
    window.took = 0;
    const shown = () => document.querySelector('.slick-row[role]')?.textContent;
    document.querySelector('input[type="search"]').addEventListener('input', () => {
      const [start, before] = [performance.now(), shown()];
      const look = () => { if (shown() === before) setTimeout(look); else requestAnimationFrame(() => { window.took = performance.now() - start; }); };
      look();
    }, { once: true });
  });
  await page.getByRole('searchbox').fill(words);
  await page.waitForFunction(() => window.took, null, { timeout: MOST });
  return page.evaluate(() => window.took);
}

const measure = async (screen, kind, name, values) => {
  const { slower, ...look } = SCREENS[screen];
  const page = await browser.newPage({ ...look, reducedMotion: 'reduce' });
  page.setDefaultTimeout(MOST);
  const session = await page.context().newCDPSession(page);
  await session.send('Emulation.setCPUThrottlingRate', { rate: slower });
  const controls = Object.entries(values).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
  await page.goto(`${server.url}/en/stage/${name}.html#language=en${controls}`);
  await page.locator('.slick-row[role] .slick-cell').first().waitFor({ state: 'attached' });
  if (kind === 'cards') await page.locator('.lz-row-cards li').first().waitFor();
  await page.waitForTimeout(400);
  const result = await page.evaluate(async ([isTable, most]) => {
    const frame = () => new Promise(done => { requestAnimationFrame(done); });
    const changed = async act => {
      const shown = () => document.querySelector('.slick-row[role]')?.textContent;
      const before = shown();
      const start = performance.now();
      act();
      while (shown() === before && performance.now() - start < most) await new Promise(done => { setTimeout(done); });
      await frame();
      return performance.now() - start;
    };
    const table = document.querySelector('.slick-viewport.sg-main.sg-body') ?? document.querySelector('.slick-viewport');
    const box = isTable ? table : [...document.querySelectorAll('.lz-row-cards, .lz-row-cards *')].find(one => one.scrollHeight > one.clientHeight + 50 && /auto|scroll/.test(getComputedStyle(one).overflowY)) ?? table;
    const frames = [];
    await frame();
    let last = performance.now();
    for (let step = 0; step < 90; step += 1) {
      box.scrollTop += 240;
      await frame();
      const now = performance.now();
      frames.push(now - last);
      last = now;
    }
    const elements = document.querySelectorAll('.s-DataGrid *').length;
    /* The last row can be reached, whatever height a browser allows. */
    let end = null;
    if (isTable) {
      box.scrollTop = box.scrollHeight;
      await new Promise(done => { setTimeout(done, 400); });
      end = [...document.querySelectorAll('.slick-row[role]')].map(row => Number(row.getAttribute('aria-rowindex'))).reduce((far, at) => Math.max(far, at), 0) - 1;
    }
    box.scrollTop = 0;
    await new Promise(done => { setTimeout(done, 300); });
    const sort = isTable ? await changed(() => document.querySelector('.slick-header-column[data-id="customer"], .slick-header-column[data-id="code"]').click()) : null;
    return { end, frame: frames.toSorted((a, b) => a - b)[Math.floor(frames.length * 0.95)], longest: Math.max(...frames), sort, elements, canvas: Math.max(...[...document.querySelectorAll('.grid-canvas')].map(one => one.offsetHeight)) };
  }, [kind !== 'cards', MOST]);
  let [search, again] = [null, null];
  if (kind !== 'cards') {
    await page.waitForTimeout(300);
    /* The first search reads every row once. The next one does not. */
    search = await searched(page, 'LZ-10150');
    again = await searched(page, 'LZ-10160');
  }
  await session.send('HeapProfiler.enable');
  await session.send('HeapProfiler.collectGarbage');
  const { usedSize } = await session.send('Runtime.getHeapUsage');
  await page.close();
  return { ...result, search, again, memory: usedSize / 1_048_576 };
};

console.log('| Screen | Data | Rows | Sort, ms | First search, ms | Next search, ms | Scroll, ms per frame | Longest frame, ms | Last row reached | Elements | Memory, MB |\n| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |');
for (const [screen, kind, name, values] of CASES) {
  const runs = [];
  for (let time = 0; time < TIMES; time += 1) runs.push(await measure(screen, kind, name, values));
  const of = field => (runs[0][field] === null ? '-' : Math.round(middle(runs.map(run => run[field])) * 10) / 10);
  const rows = Number(values.rows ?? 100_000);
  /* A page of the server has 100 rows, and an endless list loads them on the way. */
  const isEnd = kind === 'local' ? (runs.every(run => run.end === rows) ? 'yes' : `no, ${runs[0].end}`) : '-';
  console.log(`| ${[screen, kind, rows.toLocaleString('en'), of('sort'), of('search'), of('again'), of('frame'), of('longest'), isEnd, of('elements'), of('memory')].join(' | ')} |`);
}
await browser.close();
server.close();
