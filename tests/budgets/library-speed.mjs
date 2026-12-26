/* How fast the website of the component library opens, measured in Chromium. Build first.
   node tests/budgets/library-speed.mjs [--site <folder>] [--out <file>] [--runs 3] [--page Button]
   It measures and does not judge: times differ between machines. What must hold on every machine is in library.mjs.

   Each page is opened as on a large screen without any limit, and as on a phone with a processor four times slower and a slow
   connection (1.6 Mbit/s, 150 ms). First with an empty cache, then once more. Files are sent compressed and with the times to keep them that the staging
   server uses. What a frame inside of the page loads counts for the page. Each number is the middle one of the runs. */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

const option = (name, otherwise) => (process.argv.includes(name) ? process.argv[process.argv.indexOf(name) + 1] : otherwise);
const site = path.resolve(option('--site', path.join(ROOT, 'docs/library/dist/site')));
const out = path.resolve(option('--out', path.join(ROOT, 'artifacts/library-speed.json')));
const RUNS = Number(option('--runs', 3));
const PAGES = option('--page') ? [option('--page')] : ['index', 'guides/react', 'Button', 'TextInput', 'Dialog', 'LineChart', 'RichTextEditor', 'Kanban', 'DataGrid', 'theme-editor', 'coverage'];
const PHONE = { offline: false, latency: 150, downloadThroughput: 1_600_000 / 8, uploadThroughput: 750_000 / 8 };
const QUIET_MS = 1000;
const middle = numbers => numbers.toSorted((a, b) => a - b)[Math.floor(numbers.length / 2)];

/* Runs in the page before anything else. */
function note() {
  globalThis.seen = { shift: 0, tasks: [], paint: 0, largest: 0 };
  new PerformanceObserver(list => { for (const one of list.getEntries()) if (!one.hadRecentInput) globalThis.seen.shift += one.value; }).observe({ type: 'layout-shift', buffered: true });
  new PerformanceObserver(list => { for (const one of list.getEntries()) globalThis.seen.tasks.push([one.startTime, one.duration]); }).observe({ type: 'longtask', buffered: true });
  new PerformanceObserver(list => { globalThis.seen.largest = list.getEntries().at(-1).startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
  new PerformanceObserver(list => { for (const one of list.getEntries()) if (one.name === 'first-contentful-paint') globalThis.seen.paint = one.startTime; }).observe({ type: 'paint', buffered: true });
}

async function visit(context, url, isPhone) {
  const page = await context.newPage();
  const tools = await context.newCDPSession(page);
  await tools.send('Network.enable');
  await tools.send('Performance.enable');
  if (isPhone) {
    await tools.send('Network.emulateNetworkConditions', PHONE);
    await tools.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  }
  const bytes = { script: 0, style: 0, font: 0, document: 0, other: 0 };
  let requests = 0;
  const kinds = new Map();
  let last = Date.now();
  let open = 0;
  tools.on('Network.requestWillBeSent', () => { open++; last = Date.now(); });
  tools.on('Network.responseReceived', ({ requestId, type, response }) => kinds.set(requestId, { type, isKept: response.fromDiskCache || response.fromPrefetchCache }));
  const end = event => {
    open--;
    last = Date.now();
    const { type, isKept } = kinds.get(event.requestId) ?? {};
    if (isKept || !event.encodedDataLength) return;
    requests++;
    bytes[{ Script: 'script', Stylesheet: 'style', Font: 'font', Document: 'document' }[type] ?? 'other'] += event.encodedDataLength;
  };
  tools.on('Network.loadingFinished', end);
  tools.on('Network.loadingFailed', end);
  await page.addInitScript(note);
  await page.goto(url, { waitUntil: 'load' });
  await page.waitForSelector('main h1');
  /* Quiet: nothing is loading and no long task ran for a second. */
  for (;;) {
    const [now, busy] = await page.evaluate(() => [performance.now(), Math.max(0, ...globalThis.seen.tasks.map(([start, took]) => start + took))]);
    if (open <= 0 && Date.now() - last > QUIET_MS && now - busy > QUIET_MS) break;
    await page.waitForTimeout(100);
  }
  const seen = await page.evaluate(() => ({ ...globalThis.seen, elements: document.querySelectorAll('*').length }));
  const { metrics } = await tools.send('Performance.getMetrics');
  const metric = name => metrics.find(one => one.name === name).value;
  await tools.send('HeapProfiler.collectGarbage');
  const { usedSize } = await tools.send('Runtime.getHeapUsage');
  await page.close();
  const kb = Object.fromEntries(Object.entries(bytes).map(([kind, size]) => [kind, size / 1024]));
  const late = seen.tasks.filter(([start]) => start >= seen.paint);
  return {
    ...kb, total: Object.values(kb).reduce((sum, one) => sum + one, 0), requests,
    firstPaint: seen.paint, largestPaint: seen.largest,
    /* After it, no task longer than 50 ms holds up a press. */
    interactive: Math.max(seen.paint, ...seen.tasks.map(([start, took]) => start + took)),
    blocked: late.reduce((sum, [, took]) => sum + took - 50, 0),
    scriptMs: metric('ScriptDuration') * 1000, renderMs: (metric('LayoutDuration') + metric('RecalcStyleDuration')) * 1000,
    shift: seen.shift, memory: usedSize / 1024 / 1024, elements: seen.elements,
  };
}

const server = await serve(site, {}, { likeStaging: true });
const browser = await chromium.launch();
const results = {};
for (const name of PAGES) {
  for (const isPhone of [false, true]) {
    const runs = { cold: [], warm: [] };
    for (let run = 0; run < RUNS; run++) {
      const context = await browser.newContext(isPhone ? { viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true } : { viewport: { width: 1280, height: 900 } });
      for (const kind of ['cold', 'warm']) runs[kind].push(await visit(context, `${server.url}/ar/${name}.html`, isPhone));
      await context.close();
    }
    for (const [kind, all] of Object.entries(runs)) {
      const one = Object.fromEntries(Object.keys(all[0]).map(key => [key, Math.round(middle(all.map(run => run[key])) * 1000) / 1000]));
      ((results[name] ??= {})[isPhone ? 'phone' : 'desktop'] ??= {})[kind] = one;
      console.log(`${name} ${isPhone ? 'phone' : 'desktop'} ${kind}: scripts ${one.script.toFixed(0)} KB, styles ${one.style.toFixed(0)}, fonts ${one.font.toFixed(0)}, page ${one.document.toFixed(0)}, all ${one.total.toFixed(0)} in ${one.requests} | painted ${one.firstPaint.toFixed(0)} ms, largest ${one.largestPaint.toFixed(0)}, ready ${one.interactive.toFixed(0)}, blocked ${one.blocked.toFixed(0)}, scripts ran ${one.scriptMs.toFixed(0)}, layout ${one.renderMs.toFixed(0)} | moved ${one.shift.toFixed(3)} | ${one.memory.toFixed(1)} MB, ${one.elements} elements`);
    }
  }
}
await browser.close();
server.close();
fs.mkdirSync(path.dirname(out), { recursive: true });
fs.writeFileSync(out, `${JSON.stringify(results, null, 1)}\n`);
