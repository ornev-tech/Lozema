/* Looks at the running staging server the way a person does: a browser, the password of the server, the sign-in of the application. It only reads.
   STAGING_URL, STAGING_WEB_USER and STAGING_WEB_PASSWORD (the password of the server), STAGING_QUICK_PASSWORD (for the application, the user admin)
   node tests/staging/pages.mjs library|application ar|en
   ready.mjs decides before whether it can run. Started without what it needs it fails, because then nothing was looked at.
   It prints addresses and what is wrong with a page, never a password, a name or a value from a page: everybody can read the log. */
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { APPLICATION, LIBRARY, report } from './report.mjs';

const { STAGING_URL: url = 'https://staging.lozema.com', STAGING_WEB_USER: user = '', STAGING_WEB_PASSWORD: secret = '', STAGING_QUICK_PASSWORD: quick = '' } = process.env;
/* A pasted value easily brings a line break with it. */
const username = user.trim(), password = secret.trim();
const [, , part, lang] = process.argv;
if (!['library', 'application'].includes(part) || !['ar', 'en'].includes(lang)) throw new Error('Use: node tests/staging/pages.mjs library|application ar|en');
const what = `${part === 'library' ? LIBRARY : APPLICATION}, ${lang === 'ar' ? 'Arabic' : 'English'}`;
if ((!password && url.startsWith('https:')) || (part === 'application' && !quick)) {
  report(what, 'NOT VERIFIED', 'the secrets are not set, so nothing was opened. See docs/development/staging.md.');
  process.exit(1);
}

/** How many pages are open at once. The server is small and people use it meanwhile. */
const AT_ONCE = 4;
const browser = await launch();
const context = await browser.newContext({
  baseURL: url, locale: lang, viewport: { width: 1280, height: 800 }, reducedMotion: 'reduce',
  // One answer in this language. The choice of the account stays as it is, see SavedLanguage.cs.
  extraHTTPHeaders: { 'Lozema-Language-Once': lang },
  ...(password && { httpCredentials: { username, password, origin: new URL(url).origin } }),
});
const failed = [], unseen = [];
let passed = 0;
const say = (at, faults) => { if (faults.length) { failed.push(at); console.log(`FAIL ${at}: ${[...new Set(faults)].join('; ')}`); } else passed++; };

/** Opens an address and says what is wrong with it. Words of a page never get into the log, so an error of a script is only counted. */
async function visit(address, look) {
  const page = await context.newPage(), faults = [];
  page.on('pageerror', () => faults.push('an error in a script'));
  page.on('response', response => { if (response.status() >= 400 && response.url().startsWith(url)) faults.push(`${response.status()} for ${new URL(response.url()).pathname}`); });
  try {
    const answer = await page.goto(address, { waitUntil: 'load', timeout: 30_000 });
    // A record that this database does not hold, or a page that the account may not open, was not looked at. That is neither good nor a fault of the page.
    if (answer.status() === 403 || (answer.status() === 404 && /\/\d+(\/|$)/.test(address))) {
      unseen.push(address);
      console.log(`NOT VERIFIED ${address}: ${answer.status() === 403 ? 'the account may not open it' : 'staging does not hold this record'}`);
      return;
    }
    if (answer.status() === 200) {
      await page.waitForLoadState('networkidle', { timeout: 15_000 }).catch(() => {});
      const shown = await page.evaluate(() => ({ lang: document.documentElement.lang, direction: getComputedStyle(document.documentElement).direction, isWide: document.documentElement.scrollWidth > innerWidth }));
      if (shown.lang !== lang) faults.push(`its language is ${shown.lang}`);
      if (shown.direction !== (lang === 'ar' ? 'rtl' : 'ltr')) faults.push(`runs ${shown.direction}`);
      if (shown.isWide) faults.push('wider than the window');
      faults.push(...await look(page));
    }
  } catch (error) {
    faults.push(error.name);
  } finally {
    await page.close();
  }
  say(address, faults);
}

async function visitAll(addresses, look) {
  const left = [...addresses];
  await Promise.all(Array.from({ length: AT_ONCE }, async () => {
    while (left.length) {
      const address = left.shift();
      await visit(address, page => look(page, address));
    }
  }));
}
const isDrawn = async page => (await page.getByRole('main').getByRole('heading', { level: 1 }).count() ? [] : ['no main heading']);
/* In the application, the heading of a page in the menu stands in the bar above it, and the one that the page draws into its content is hidden.
   So two things are asked: the content drew its heading, which a script may do after the page has loaded, and the person sees one. */
const isShown = async page => {
  /* A list of the framework has a title of its own in place of a heading, marked as the same thing, see TextGrid.ts. */
  const drawn = page.locator('main h1, main .lz-in-content');
  await drawn.first().waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {});
  return [...(await drawn.count() ? [] : ['no heading in the content']), ...(await page.getByRole('heading', { level: 1 }).count() ? [] : ['no heading to be seen'])];
};

if (part === 'library') {
  /* Every page that this commit built, so a page that did not reach the server is found too. The page of a component must really draw it. */
  const site = path.join(ROOT, 'docs/library/dist/site');
  const components = new Set(JSON.parse(fs.readFileSync(path.join(site, 'pages.json'), 'utf8')).pages.map(page => `/library/${lang}/${page.name}.html`));
  const built = fs.globSync(`${lang}/**/*.html`, { cwd: site }).map(file => file.split(path.sep).join('/')).filter(file => !file.startsWith(`${lang}/stage/`)).map(file => `/library/${file}`);
  if (!built.length || [...components].some(address => !built.includes(address))) throw new Error('Build the library first: pnpm build --web');
  await visitAll(built.toSorted(), async (page, address) => {
    if (!components.has(address)) return [];
    const drawn = page.locator('.site-live > *, .site-live-frame, .site-stage > *').first();
    await drawn.waitFor({ state: 'attached', timeout: 10_000 }).catch(() => {});
    return [...await isDrawn(page), ...(await drawn.count() ? [] : ['no example'])];
  });
} else {
  /* Every address with a link in the map of staging. */
  const page = await context.newPage();
  await page.goto('/account/sign-in');
  await page.fill('#username', 'admin');
  await page.fill('#password', quick);
  await Promise.all([page.waitForURL(to => !to.pathname.startsWith('/account/sign-in'), { timeout: 20_000 }).catch(() => {}), page.locator('.host-sign button[type=submit]').click()]);
  const isIn = !new URL(page.url()).pathname.startsWith('/account/sign-in');
  await page.close();
  say('signing in as admin', isIn ? [] : ['refused']);
  const map = fs.readFileSync(path.join(ROOT, 'docs/STAGING-MAP.md'), 'utf8');
  const addresses = [...new Set([...map.matchAll(/^\| [^|]+ \| \[(\/[^\]]*)\]\(/gm)].map(([, address]) => address))].filter(address => !address.startsWith('/account/sign'));
  if (isIn) await visitAll(addresses, isShown);
}

await browser.close();
const list = addresses => `${addresses.slice(0, 10).join(', ')}${addresses.length > 10 ? ' and more, see the log' : ''}`;
if (failed.length) report(what, 'FAILED', `${failed.length} of ${failed.length + passed + unseen.length}: ${list(failed)}`);
else report(what, 'VERIFIED', `${passed} checks passed, 0 failed`);
if (unseen.length) report(what, 'NOT VERIFIED', `${unseen.length} pages, because staging does not hold the record or the account may not open it: ${list(unseen)}`);
process.exitCode = failed.length ? 1 : 0;
