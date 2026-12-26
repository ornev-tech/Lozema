/* Measures the list of products of the admin application on a real server and PostgreSQL, and prints the second table of docs/design-system/grid-limits.md. No check: run it by hand.
   It fills the database with up to a million invented products, so it takes only a server of this machine and a database whose name starts with `lozema_limits`:
   LOZEMA_URL=http://127.0.0.1:5598 LOZEMA_USER=… LOZEMA_PASSWORD=… PGHOST=127.0.0.1 PGUSER=… PGPASSWORD=… PGDATABASE=lozema_limits node tests/budgets/grid-server-limits.mjs */
import { spawnSync } from 'node:child_process';
import { launch } from '../lib/browser.mjs';

const { LOZEMA_URL: url = '', LOZEMA_USER: user, LOZEMA_PASSWORD: password, PGDATABASE: database = '' } = process.env;
if (!['127.0.0.1', 'localhost'].includes(new URL(url).hostname) || !database.startsWith('lozema_limits')) throw new Error('Only a server of this machine and a database whose name starts with lozema_limits.');
const COUNTS = (process.env.COUNTS ?? '10000,100000,500000,1000000').split(',').map(Number);
const TIMES = Number(process.env.TIMES ?? 3);
/* As in grid-limits.mjs: a phone is played, with a processor four times slower. */
const SCREENS = { desktop: { viewport: { width: 1280, height: 900 }, slower: 1 }, phone: { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 3, slower: 4 } };
const middle = all => all.toSorted((a, b) => a - b)[Math.floor(all.length / 2)];
const sql = text => {
  const r = spawnSync('psql', ['-XAtq', '-v', 'ON_ERROR_STOP=1', '-c', text], { encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`psql: ${r.stderr}`);
  return r.stdout.trim();
};
const fill = count => {
  sql(`INSERT INTO "Products" ("Code", "ArabicName", "EnglishName", "CategoryId", "Status", "Price", "Cost", "LowStockLimit", "InsertDate", "InsertUserId")
    SELECT 'Z' || chr((65 + n / 500000)::int) || '-' || lpad((n % 500000)::text, 6, '0'), (ARRAY['قميص', 'حذاء', 'ساعة', 'حقيبة', 'كرسي', 'مصباح', 'هاتف', 'سماعة'])[1 + n % 8] || ' ' || (ARRAY['أحمر', 'أزرق', 'كبير', 'صغير', 'قطني'])[1 + n % 5] || ' ' || n, 'Item ' || n,
      (SELECT min("CategoryId") FROM "Categories") + n % 8, (ARRAY['active', 'active', 'active', 'draft', 'stopped'])[1 + n % 5], 10 + n % 900, 5, 20, now() - n * interval '1 minute', 0
    FROM generate_series((SELECT count(*) FROM "Products" WHERE "Code" LIKE 'Z_-%') + 1, ${count}) n`);
  sql(`INSERT INTO "WarehouseStock" ("ProductId", "WarehouseId", "OnHand", "Reserved") SELECT "ProductId", (SELECT min("WarehouseId") FROM "Warehouses"), "ProductId" % 300, 0 FROM "Products" WHERE "Code" LIKE 'Z_-%' ON CONFLICT DO NOTHING`);
  sql('VACUUM ANALYZE');
};
const browser = await launch();
const signIn = async screen => {
  const { slower, ...look } = SCREENS[screen];
  const context = await browser.newContext({ ...look, baseURL: url, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, ignoreHTTPSErrors: true, reducedMotion: 'reduce' });
  const page = await context.newPage();
  await page.goto('/account/sign-in');
  await page.fill('#username', user);
  await page.fill('#password', password);
  await Promise.all([page.waitForURL(to => !to.pathname.startsWith('/account/sign-in')), page.locator('.host-sign button[type=submit]').click()]);
  await (await context.newCDPSession(page)).send('Emulation.setCPUThrottlingRate', { rate: slower });
  return page;
};

/** From the change to the new rows on the screen, and how long the answer of the server took of that. */
const timed = async (page, act) => {
  const answer = page.waitForResponse(response => response.url().endsWith('/Sales/Product/List') && response.request().method() === 'POST', { timeout: 60_000 });
  const start = performance.now();
  await act();
  const response = await answer;
  await response.finished();
  await page.evaluate(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(done)); }));
  const { requestStart, responseEnd } = response.request().timing();
  return { all: performance.now() - start, server: responseEnd - requestStart };
};
/* What happens on the page that is open already, or where to go. A phone shows no headers, so its order comes from a saved view. */
const to = address => ({ act: page => page.goto(address) });
const press = (selector, screens) => ({ screens, isOpen: true, act: page => page.locator(selector).first().click() });
const ACTIONS = {
  'Opening the page': to('/products'),
  'By price': press('.slick-header-column[data-id="Price"]', ['desktop']),
  'By name': press('.slick-header-column[data-id="ArabicName"]', ['desktop']),
  'By stock': press('.slick-header-column[data-id="Available"]', ['desktop']),
  'Searching a word that one of eight has': to(`/products?q=${encodeURIComponent('قميص')}`),
  'Searching one code': to('/products?q=ZA-004321'),
  'A filter that one of five fits': to('/products?status=draft'),
  'The last page': { isOpen: true, act: async page => {
    const pages = Math.ceil(Number(sql('SELECT count(*) FROM "Products"')) / 100);
    await page.locator('.slick-pg-current').fill(String(pages));
    await page.locator('.slick-pg-current').press('Enter');
  } },
};
console.log('| Screen | Products | Action | Answer of the server, ms | Until the rows stand there, ms |\n| --- | --- | --- | --- | --- |');
for (const count of COUNTS) {
  fill(count);
  for (const screen of Object.keys(SCREENS)) {
    const page = await signIn(screen);
    for (const [name, { act, isOpen, screens }] of Object.entries(ACTIONS)) {
      if (screens && !screens.includes(screen)) continue;
      const runs = [];
      /* The first one fills the caches. */
      for (let time = 0; time <= TIMES; time += 1) {
        if (isOpen) {
          await page.goto('/products');
          await page.locator('.slick-row').first().waitFor();
          await page.waitForTimeout(500);
        }
        const run = await timed(page, () => act(page));
        await page.locator('.slick-row').first().waitFor();
        if (time) runs.push(run);
      }
      console.log(`| ${[screen, count.toLocaleString('en'), name, Math.round(middle(runs.map(run => run.server))), Math.round(middle(runs.map(run => run.all)))].join(' | ')} |`);
    }
    await page.context().close();
  }
}
await browser.close();
