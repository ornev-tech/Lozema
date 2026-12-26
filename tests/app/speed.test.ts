import fs from 'node:fs';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { isChromium, launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { open, sql } from './app.ts';

/* QA-03.1: the real pages against the limits of study/v1/results/quality-plan.md, on a phone with a usual mobile connection and an empty cache. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

const KB = 1024;
/* From here docs/ACCESSIBILITY-AND-SPEED.md has its numbers. */
const NUMBERS = path.join(ROOT, 'artifacts/speed.jsonl');
fs.rmSync(NUMBERS, { force: true });
const newest = (table: string, id: string) => sql<number>(`select max("${id}") from "${table}"`);

interface Seen { largest: number; moved: number; moves: string[]; slowest: number }

/** Everything that the browser fetched and showed while it opened the page. */
async function visit(address: string, slow?: string): Promise<{ page: Page; seen: Seen; files: { address: string; type: string; encoding: string; bytes: number }[] }> {
  const start = await open(browser, 'app-ar', '/account/profile', { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
  const context = start.context();
  const page = await context.newPage();
  await start.close();
  const devtools = await context.newCDPSession(page);
  await devtools.send('Network.enable');
  /* The visit before has filled it. */
  await devtools.send('Network.clearBrowserCache');
  await devtools.send('Network.emulateNetworkConditions', { offline: false, latency: 40, downloadThroughput: 10e6 / 8, uploadThroughput: 5e6 / 8 });
  const answers = new Map<string, { address: string; type: string; encoding: string; bytes: number }>();
  /* When a page does not come to rest, the error names what it still waited for. */
  const began = performance.now();
  const waiting = new Map<string, string>();
  devtools.on('Network.requestWillBeSent', ({ requestId, request }) => { waiting.set(requestId, `${request.method} ${new URL(request.url).pathname}, asked after ${Math.round(performance.now() - began)} ms`); });
  devtools.on('Network.loadingFailed', ({ requestId }) => { waiting.delete(requestId); });
  devtools.on('Network.responseReceived', ({ requestId, type, response }) => {
    if (waiting.has(requestId)) waiting.set(requestId, `${waiting.get(requestId)}, began to answer after ${Math.round(performance.now() - began)} ms`);
    const header = (wanted: string) => Object.entries(response.headers).find(([name]) => name.toLowerCase() === wanted)?.[1] ?? '';
    answers.set(requestId, { address: new URL(response.url).pathname, type, encoding: header('content-encoding'), bytes: Number(header('content-length')) });
  });
  devtools.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => { waiting.delete(requestId); const answer = answers.get(requestId); if (answer && !answer.bytes) answer.bytes = encodedDataLength; });
  await page.addInitScript(() => {
    const seen: Seen = { largest: 0, moved: 0, moves: [], slowest: 0 };
    (window as unknown as { seen: Seen }).seen = seen;
    new PerformanceObserver(list => { for (const entry of list.getEntries()) seen.largest = entry.startTime; }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver(list => {
      for (const entry of list.getEntries() as (PerformanceEntry & { value: number; hadRecentInput: boolean; sources: { node: Element | null; previousRect: DOMRect; currentRect: DOMRect }[] })[]) {
        if (entry.hadRecentInput) continue;
        seen.moved += entry.value;
        seen.moves.push(`${entry.value.toFixed(3)}: ${entry.sources.map(({ node, previousRect, currentRect }) => `${node?.nodeName}.${node?.className ?? ''} from ${Math.round(previousRect.y)} to ${Math.round(currentRect.y)}`).join(', ')}`);
      }
    }).observe({ type: 'layout-shift', buffered: true });
    new PerformanceObserver(list => { for (const entry of list.getEntries()) seen.slowest = Math.max(seen.slowest, entry.duration); }).observe({ type: 'event', buffered: true, durationThreshold: 16 } as PerformanceObserverInit);
  });
  if (slow) await page.route(slow, async route => { await new Promise(done => { setTimeout(done, 600); }); await route.continue(); });
  try {
    await page.goto(address, { waitUntil: 'networkidle' });
  } catch (error) {
    const queries = sql<unknown>(`select coalesce(json_agg(json_build_object('state', state, 'waits', wait_event, 'since', now() - state_change, 'query', left(query, 200))), '[]') from pg_stat_activity where datname = current_database() and pid <> pg_backend_pid()`);
    const ready = await page.evaluate(() => document.readyState).catch(String);
    throw new Error(`${(error as Error).message}\nDocument: ${ready}\nOpen requests: ${[...waiting.values()].join('; ') || 'none'}\nDatabase: ${JSON.stringify(queries)}`, { cause: error });
  }
  return { page, seen: await page.evaluate(() => (window as unknown as { seen: Seen }).seen), files: [...answers.values()] };
}

/* `react`: the page also has a React part, which may add 100 KB. */
const PAGES = [
  { address: () => '/dashboard', react: true },
  { address: () => '/products', react: true },
  { address: () => `/products/${newest('Products', 'ProductId')}`, react: true },
  { address: () => '/orders', react: true },
  { address: () => `/orders/${newest('Orders', 'OrderId')}`, react: true },
  { address: () => '/people', react: true },
  { address: () => '/roles', react: true },
  { address: () => '/audit', react: true },
  { address: () => '/texts', react: false },
  { address: () => '/settings', react: false },
  { address: () => '/account/sessions', react: false },
  { address: () => '/module-states', react: false },
  { address: () => '/products/new', react: true },
  { address: () => '/orders/new', react: true },
  { address: () => `/orders/${newest('Orders', 'OrderId')}/messages`, react: false },
  { address: () => '/refunds', react: true },
  { address: () => '/settings/customer-notices', react: false },
  { address: () => '/settings/customer-notices/order.confirmed/email', react: false },
  { address: () => '/categories', react: true },
  { address: () => '/stock-movements', react: true },
  { address: () => '/warehouses', react: true },
  { address: () => '/reports', react: true },
  { address: () => '/invitations', react: true },
  { address: () => '/settings/company', react: false },
  { address: () => '/settings/mail', react: false },
  { address: () => '/settings/usage-report', react: false },
  { address: () => '/jobs', react: true },
  { address: () => '/modules', react: true },
  { address: () => '/audit/retention', react: true },
  { address: () => '/account/profile', react: false },
  { address: () => '/account/appearance', react: false },
  { address: () => '/account/notices', react: false },
  { address: () => '/account/notices/choices', react: false },
  { address: () => '/account/second-factor', react: false },
  { address: () => '/account/password', react: false },
  { address: () => `/people/${sql<number>('select min("UserId") from "Users"')}/activity`, react: true },
];

/* Only Chromium can slow its connection and count what it receives and how far things move. */
describe.runIf(isChromium)('a first visit on a phone', () => {
  test.each(PAGES.map(page => [page.address.toString().match(/\/[a-z/-]*/)![0], page] as const))('%s', async (_, { address, react }) => {
    const { page, seen, files } = await visit(address());
    const sum = (wanted: (file: (typeof files)[number]) => boolean) => files.filter(wanted).reduce((all, { bytes }) => all + bytes, 0);
    const own = files.filter(({ type, address: file }) => ['Script', 'Stylesheet'].includes(type) && !file.startsWith('/DynJS.axd/'));
    fs.appendFileSync(NUMBERS, `${JSON.stringify({ address: new URL(page.url()).pathname, largest: Math.round(seen.largest), moved: Number(seen.moved.toFixed(3)), scripts: Math.round(sum(file => file.type === 'Script') / KB), styles: Math.round(sum(file => file.type === 'Stylesheet' && file.address.startsWith('/_content/Lozema')) / KB) })}\n`);
    expect(own.filter(({ encoding }) => encoding !== 'br').map(file => file.address), 'sent without compression').toEqual([]);
    expect(seen.largest, 'largest content, ms').toBeLessThanOrEqual(2500);
    expect(seen.moved, `movement: ${seen.moves.join('; ')}`).toBeLessThanOrEqual(0.1);
    expect(sum(file => file.type === 'Script'), 'scripts, bytes').toBeLessThanOrEqual((react ? 420 : 320) * KB);
    /* Without host.css, which belongs to this application and not to the design system. */
    expect(sum(file => file.type === 'Stylesheet' && file.address.startsWith('/_content/Lozema')), 'styles of Lozema, bytes').toBeLessThanOrEqual(30 * KB);
    await page.context().close();
  });

  test('the second page takes its scripts and styles from the browser', async () => {
    const { page } = await visit('/products');
    const asked: string[] = [];
    const devtools = await page.context().newCDPSession(page);
    await devtools.send('Network.enable');
    devtools.on('Network.loadingFinished', ({ requestId, encodedDataLength }) => { if (encodedDataLength > 2 * KB && kinds.get(requestId)) asked.push(kinds.get(requestId)!); });
    const kinds = new Map<string, string>();
    devtools.on('Network.responseReceived', ({ requestId, type, response }) => {
      if (['Script', 'Stylesheet', 'Font'].includes(type) && !response.fromDiskCache && !response.url.includes('/DynJS.axd/')) kinds.set(requestId, new URL(response.url).pathname);
    });
    await page.goto('/products', { waitUntil: 'networkidle' });
    expect(asked).toEqual([]);
    await page.context().close();
  });

  /* The table once stood there before its first rows, which then pushed the pager away. */
  test('nothing jumps on /texts when the texts arrive late', async () => {
    const { page } = await visit('/texts', '**/Services/Texts/**');
    await page.locator('.slick-row').first().waitFor();
    /* The framework looks at the size of a list every 100 ms. */
    await page.waitForTimeout(400);
    const seen = await page.evaluate(() => (window as unknown as { seen: Seen }).seen);
    expect(seen.moved, `movement: ${seen.moves.join('; ')}`).toBeLessThanOrEqual(0.1);
    await page.context().close();
  });
});

test('a list is sorted within a second, and a press on it is answered at once', async () => {
  const page = await open(browser, 'app-ar', '/orders');
  const rows = page.locator('.slick-row');
  await rows.first().waitFor();
  const first = await rows.first().textContent();
  const total = page.locator('.slick-header-column', { hasText: 'الإجمالي' });
  const start = performance.now();
  await total.click();
  await page.waitForFunction(old => { const row = document.querySelector('.slick-row'); return row && row.textContent !== old; }, first);
  expect(performance.now() - start, 'sorted, ms').toBeLessThanOrEqual(1000);
  await page.context().close();
});

/* The first press sorts one way, the second the other. A list may already stand in one of the two orders, so its rows alone say nothing.
   These two have all their rows in the page and ask nobody, so there the order that the title names has to change. */
const IN_PAGE = ['/categories', '/warehouses'];
test.runIf(isChromium).each(['/products', '/people', '/refunds', '/categories', '/stock-movements', '/warehouses', '/roles', '/invitations', '/texts'])('%s is sorted within a second, and answers a press within 200 ms', async address => {
  const page = await open(browser, 'app-ar', address);
  await page.waitForLoadState('networkidle');
  await page.waitForFunction(() => !document.querySelector('.host-waiting, .host-late'));
  await page.evaluate(() => {
    const seen = { slowest: 0 };
    (window as unknown as { seen: typeof seen }).seen = seen;
    new PerformanceObserver(list => { for (const entry of list.getEntries()) seen.slowest = Math.max(seen.slowest, entry.duration); }).observe({ type: 'event', durationThreshold: 16 } as PerformanceObserverInit);
  });
  let sorted = 0;
  for (const _ of [1, 2]) {
    const title = page.locator('.slick-header-sortable').first();
    const old = await title.getAttribute('aria-sort');
    const start = performance.now();
    const answered = IN_PAGE.includes(address)
      ? page.waitForFunction(before => document.querySelector('.slick-header-sortable')!.getAttribute('aria-sort') !== before, old)
      : page.waitForResponse(answer => answer.url().includes('/Services/') && answer.request().method() === 'POST');
    await Promise.all([answered, title.locator('.slick-column-name').click()]);
    await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
    sorted = Math.max(sorted, performance.now() - start);
  }
  await page.waitForTimeout(100);
  const slowest = await page.evaluate(() => (window as unknown as { seen: { slowest: number } }).seen.slowest);
  fs.appendFileSync(NUMBERS, `${JSON.stringify({ address, sorted: Math.round(sorted), slowest })}\n`);
  expect(sorted, 'sorted, ms').toBeLessThanOrEqual(1000);
  expect(slowest, 'slowest answer to a press, ms').toBeLessThanOrEqual(200);
  await page.context().close();
});
