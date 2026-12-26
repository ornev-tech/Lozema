import fs from 'node:fs';
import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { LANGUAGES, open } from './app.ts';

/* The component library and the theme editor as the staging server delivers them: under /library, with the security headers of the application. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

test.each(LANGUAGES)('%s: every page of the library works under the rules of the application', async lang => {
  const names = fs.readdirSync(path.join(ROOT, 'docs/library/dist/site', lang)).filter(file => file.endsWith('.html'));
  expect(names).toContain('theme-editor.html');
  const context = await browser.newContext({ baseURL: inject('app').url, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const problems: string[] = [];
  let now = '';
  page.on('console', message => { if (message.type() === 'error') problems.push(`${now}: ${message.text()}`); });
  page.on('pageerror', error => problems.push(`${now}: ${error.message}`));
  page.on('response', answer => { if (answer.status() >= 400) problems.push(`${now}: ${answer.status()} ${answer.url()}`); });
  for (now of names) {
    const answer = await page.goto(`/library/${lang}/${now}`);
    expect(answer!.headers()['content-security-policy']).toContain("default-src 'self'");
    // The title appears once the scripts of the page have run.
    await page.locator('#main h1').first().waitFor();
    /* The examples stand in frames that load their own files, and the theme editor shows a page with all components in one. Leaving earlier would stop them, and a file that fails late would not be seen. */
    for (const frame of await page.locator('iframe').all()) {
      await frame.contentFrame().locator('[data-stage] > *, [data-everything] [data-sample]').first().waitFor({ state: 'attached' });
      await frame.evaluate(async one => { await (one as HTMLIFrameElement).contentDocument!.fonts.ready; });
    }
  }
  expect(problems).toEqual([]);
  await context.close();
}, 180_000);

test.each(LANGUAGES)('%s: after signing in the menu leads to the library and the theme editor', async lang => {
  const page = await open(browser, `app-${lang}`, '/');
  expect(new URL(page.url()).pathname).toBe('/dashboard');
  const names = lang === 'ar' ? { 'مكتبة المكونات': 'index.html', 'محرر المظهر': 'theme-editor.html' } : { 'Component library': 'index.html', 'Theme editor': 'theme-editor.html' };
  for (const [name, file] of Object.entries(names)) {
    await page.goto('/orders');
    await page.getByRole('button', { name: lang === 'ar' ? 'نظام التصميم' : 'Design system', exact: true }).click();
    await page.locator('nav.lz-nav').getByRole('link', { name, exact: true }).click();
    await page.waitForURL(`**/library/${lang}/${file}`);
    await page.locator('#main h1').first().waitFor();
  }
  await page.context().close();
});

test('the short address leads to the library, and nothing outside its folder is delivered', async () => {
  const context = await browser.newContext({ baseURL: inject('app').url, extraHTTPHeaders: { 'x-forwarded-proto': 'https' }, ignoreHTTPSErrors: true });
  const page = await context.newPage();
  const short = await context.request.get('/library', { maxRedirects: 0 });
  expect([short.status(), new URL(short.headers()['location']!).pathname]).toEqual([301, '/library/']);
  await page.goto('/library/');
  await page.waitForURL('**/library/ar/index.html');
  for (const address of ['/library/../appsettings.json', '/library/%2e%2e/appsettings.json', '/library/..%2fappsettings.json', '/library/none.html'])
    expect((await context.request.get(address)).status(), address).toBe(404);
  await context.close();
});
