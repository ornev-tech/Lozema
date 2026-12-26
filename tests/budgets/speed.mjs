/* Limits for how fast the components react. node tests/budgets/speed.mjs [--self-test]   Build first.
   The time runs from the press of a person to the first picture that shows the answer. Limits: study/v1/results/quality-plan.md.

   A busy or slow machine must not fail by chance, so
   - a fixed piece of work is timed first, and the browser is slowed until that work takes as long as on a weak phone,
   - each time is the middle one of seven,
   - what is over its limit is measured again, twice at most. Slow code is slow each time. */
import path from 'node:path';
import * as esbuild from 'esbuild';
import { chromium } from 'playwright';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* What the fixed work takes on the slowed browser: four times what it takes on the machine of the study, as in its own measures. */
const WEAK_PHONE_MS = 64;
const RUNS = 7;
const REACTION = 200;
const SORT = 1000;
const isSelfTest = process.argv.includes('--self-test');

const middle = numbers => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)];

/* Runs in the page. Script, styles and layout, in about the same shares as opening a list. */
function fixedWork() {
  const times = [];
  for (let run = 0; run < 9; run++) {
    const start = performance.now();
    const words = Array.from({ length: 4000 }, (_, at) => `${(at * 7919) % 4001} word`).toSorted((a, b) => a.localeCompare(b, 'ar'));
    const box = document.createElement('div');
    box.append(...words.slice(0, 600).map(word => Object.assign(document.createElement('button'), { textContent: word, className: 'lz-btn' })));
    document.body.append(box);
    box.getBoundingClientRect();
    box.remove();
    times.push(performance.now() - start);
  }
  return times.toSorted((a, b) => a - b)[4];
}

/* Runs in the page. Notes when a press began, and answers when a picture with the result has been drawn. */
function watch() {
  let start = 0;
  for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, event => { start ||= event.timeStamp; }, true);
  globalThis.expectReaction = isDone => {
    start = 0;
    const done = new Function(`return ${isDone}`);
    globalThis.reaction = new Promise((resolve, reject) => {
      const began = performance.now();
      const look = () => {
        if (performance.now() - began > 15_000) return reject(new Error(`Not seen in 15 seconds: ${isDone}`));
        requestAnimationFrame(() => {
          if (!start || !done()) return look();
          /* After this frame is drawn. */
          const { port1, port2 } = new MessageChannel();
          port1.addEventListener('message', () => resolve(performance.now() - start));
          port1.start();
          port2.postMessage(0);
        });
      };
      look();
    });
  };
}

const page = (server, lang, name, body) => {
  server.pages.set(`/speed-${name}-${lang}`, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="haly"><title>${name}</title>${body}</html>`);
  return `${server.url}/speed-${name}-${lang}`;
};

/* What is pressed, what shows that it is done, and how the page goes back for the next time. */
const list = 'document.querySelector("[role=listbox] [role=option]")';
const noList = `!${list}`;
const labelled = label => `label:text-is("${label}")`;
const COMPONENTS = [
  { name: 'open a list of 2,000 names', act: p => p.getByRole('combobox', { name: 'one' }).click(), done: list, back: p => p.keyboard.press('Escape'), gone: noList },
  { name: 'type in a list of 2,000 names', ready: p => p.getByRole('combobox', { name: 'one' }).click(), act: p => p.keyboard.press('7'), done: `${list}?.textContent.includes("7")`, back: async p => { await p.keyboard.press('Backspace'); await p.keyboard.press('Escape'); }, gone: noList },
  { name: 'open a list with several choices', act: p => p.getByRole('combobox', { name: 'many' }).click(), done: list, back: p => p.keyboard.press('Escape'), gone: noList },
  { name: 'open the calendar', act: p => p.locator('.lz-field', { has: p.locator(labelled('day')) }).getByRole('button').click(), done: 'document.querySelector("[role=grid]")', back: p => p.keyboard.press('Escape'), gone: '!document.querySelector("[role=grid]")' },
  { name: 'open a menu', act: p => p.getByRole('button', { name: 'menu' }).click(), done: 'document.querySelector("[role=menuitem]")', back: p => p.keyboard.press('Escape'), gone: '!document.querySelector("[role=menuitem]")' },
  { name: 'open a dialog', act: p => p.locator('[data-at=dialog]').click(), done: 'document.querySelector("dialog[open]")', back: p => p.keyboard.press('Escape'), gone: '!document.querySelector("dialog[open]")' },
  { name: 'open a tab', act: p => p.getByRole('tab').nth(2).click(), done: 'document.querySelector("[data-at=tab2]")', back: p => p.getByRole('tab').first().click(), gone: 'document.querySelector("[data-at=tab0]")' },
  { name: 'type in a field', ready: p => p.getByRole('textbox', { name: 'name' }).focus(), act: p => p.keyboard.press('a'), done: 'document.activeElement.value === "a"', back: p => p.keyboard.press('Backspace'), gone: 'document.activeElement.value === ""' },
];
const first = 'document.querySelector(".slick-row[data-row=\\"0\\"] .slick-cell.l0")?.textContent';
/* Rows stand in the middle of the list, not empty space. */
const filled = '(box => document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".slick-row"))(document.querySelector(".slick-viewport.sg-main.sg-body").getBoundingClientRect())';
const GRID = [
  { name: 'sort 10,000 rows', limit: SORT, act: p => p.locator('.slick-column-name').first().click(), done: `${first} !== globalThis.before`, back: () => {}, gone: 'true', before: `globalThis.before = ${first}` },
  { name: 'scroll 10,000 rows far down', act: async p => { await p.locator('.slick-viewport.sg-main.sg-body').hover(); await p.mouse.wheel(0, 90_000); }, done: `document.querySelector(".slick-viewport.sg-main.sg-body").scrollTop > 80000 && ${filled}`, back: p => p.evaluate(() => { document.querySelector('.slick-viewport.sg-main.sg-body').scrollTop = 0; }), gone: first },
];

/* The library itself, as somebody uses it who looks for a component. The frame of the playground belongs to the same site, so its page can be asked. */
const stage = 'document.querySelector("iframe").contentDocument.querySelector(".site-stage button")';
const results = '[...document.querySelectorAll("dialog[open] [role=option]")].map(one => one.textContent).join()';
const LIBRARY = [
  { name: 'open the search of the library', act: p => p.locator('[data-lz-search]').click(), done: 'document.querySelector("dialog[open] [role=combobox]")', back: p => p.keyboard.press('Escape'), gone: '!document.querySelector("dialog[open]")' },
  { name: 'search in the library', ready: async p => { await p.locator('[data-lz-search]').click(); await p.locator('dialog[open] [role=combobox]').focus(); }, act: p => p.keyboard.press('x'), before: `globalThis.before = ${results}`, done: `document.querySelector("dialog[open] [role=combobox]").value === "x" && ${results} !== globalThis.before`, back: async p => { await p.keyboard.press('Backspace'); await p.keyboard.press('Escape'); }, gone: '!document.querySelector("dialog[open]")' },
  { name: 'change a property in the playground', ready: p => p.locator('[aria-labelledby=try]').getByLabel('children', { exact: true }).focus(), act: p => p.keyboard.press('x'), done: `${stage}?.textContent.includes("x")`, back: p => p.keyboard.press('Backspace'), gone: `!${stage}.textContent.includes("x")` },
];

/* Runs in the page: a list of the framework with 10,000 rows, sorted on the page itself. */
function buildGrid() {
  const { Serenity: S } = window;
  const items = Array.from({ length: 10_000 }, (_, i) => ({ id: i + 1, code: `LZ-${10_000 + ((i * 7919 + 5000) % 10_000)}`, customer: `Customer ${(i * 7919) % 997}`, date: '22/12/2026', status: 'New', count: i % 9, total: (i * 137.5) % 9999 }));
  class List extends S.EntityGrid {
    getIdProperty() { return 'id'; }
    getService() { return 'Demo/Order'; }
    getInitialTitle() { return 'Orders'; }
    createColumns() { return ['code', 'customer', 'date', 'status', 'count', 'total'].map(name => ({ field: name, name, width: 160, sortable: true })); }
    populateWhenVisible() { return false; }
    /* The server sorts in the application. Here the rows are sorted on the page, which is more work for the browser. */
    handleGridSort({ args }) {
      /* The third press takes the order away. */
      const { sortCol, sortAsc } = args.sortCols?.[0] ?? args;
      const field = sortCol?.field ?? 'id';
      this.view.sort((a, b) => (a[field] < b[field] ? -1 : 1), sortAsc ?? true);
    }
    initialPopulate() {}
  }
  const box = document.querySelector('[data-at="grid"]');
  box.style.blockSize = '640px';
  const grid = new List({ element: box });
  grid.view.addData({ Entities: items, TotalCount: items.length, Skip: 0, Take: 0 });
  grid.slickGrid.resizeCanvas();
}

/* Runs in the page: what a careless change would add to every press. */
function slowDown() {
  addEventListener('click', () => { const end = performance.now() + 1200; while (performance.now() < end); }, true);
}

/** Slows the browser until the fixed work takes as long as on a weak phone. A machine that is slower than that stays as it is. */
async function slowTo(tab, slower) {
  await slower.send('Emulation.setCPUThrottlingRate', { rate: 1 });
  const alone = await tab.evaluate(fixedWork);
  await slower.send('Emulation.setCPUThrottlingRate', { rate: Math.max(1, WEAK_PHONE_MS / alone) });
  /* How much slower than the weak phone the machine is even so. */
  return Math.max(1, alone / WEAK_PHONE_MS);
}

async function measure(tab, slower, part) {
  const lag = await slowTo(tab, slower);
  const times = [];
  for (let run = 0; run <= RUNS; run++) {
    await part.ready?.(tab);
    if (part.before) await tab.evaluate(part.before);
    await tab.evaluate(done => { globalThis.expectReaction(done); }, part.done);
    await part.act(tab);
    const time = await tab.evaluate(() => globalThis.reaction);
    /* The first time also fetches fonts and compiles; it counts as loading. */
    if (run) times.push(time / lag);
    await part.back(tab);
    await tab.waitForFunction(part.gone);
  }
  return middle(times);
}

const server = await serve(ROOT, await bridgeFolders(ROOT));
const { outputFiles } = await esbuild.build({ entryPoints: [path.join(ROOT, 'tests/budgets/speed-page.tsx')], bundle: true, write: false, format: 'esm', minify: true, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } });
const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });
const slow = [];
const tries = isSelfTest ? 0 : 2;
for (const lang of ['ar', 'en']) {
  const components = page(server, lang, 'components', `<link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css"><main class="lib-page"></main>`);
  const grid = page(server, lang, 'grid', scenes(ROOT).find(s => s.name === 'bridge-fields').html(lang).replace('data-part="fields"', 'data-part=""'));
  const library = `${server.url}/docs/library/dist/site/${lang}/Button.html`;
  for (const [url, parts, start] of [[components, COMPONENTS, tab => tab.addScriptTag({ type: 'module', content: outputFiles[0].text })], [grid, GRID, tab => tab.evaluate(buildGrid)], [library, LIBRARY, tab => tab.frameLocator('iframe').locator('.site-stage button').waitFor()]]) {
    const tab = await browser.newPage({ viewport: { width: 1280, height: 900 } });
    const slower = await tab.context().newCDPSession(tab);
    await tab.goto(url);
    await start(tab);
    await tab.evaluate(() => document.fonts.ready);
    await tab.evaluate(watch);
    if (isSelfTest) await tab.evaluate(slowDown);
    for (const part of parts) {
      const limit = part.limit ?? REACTION;
      let time = await measure(tab, slower, part);
      for (let again = 0; again < tries && time > limit; again++) time = Math.min(time, await measure(tab, slower, part));
      if (time > limit) slow.push(part.name);
      if (!isSelfTest) console.log(`${time > limit ? 'FAIL' : 'ok  '} ${lang}: ${part.name}: ${Math.round(time)} ms, limit ${limit}`);
      if (isSelfTest && slow.length) break;
    }
    await tab.close();
    if (isSelfTest) break;
  }
  if (isSelfTest) break;
}
await browser.close();
server.close();
if (isSelfTest) {
  console.log(slow.length ? 'speed, self-test: a planted slow press was found' : 'FAIL speed self-test');
  process.exit(slow.length ? 0 : 1);
}
process.exit(slow.length ? 1 : 0);
