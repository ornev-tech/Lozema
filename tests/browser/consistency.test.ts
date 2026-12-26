/* DS-31.3. All shared tokens change at once, and every component has to follow with its colors, letters, lines, corners, shadows and times.
   Nobody has to name the components: a new page of the library is looked at by itself. What stays has a reason in tests/design/consistency.mjs. */
import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { audit, faultsOf, pages, tokens } from '../design/consistency.mjs';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

const SHARES = 4;
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser.close();
  server.close();
});

test('there are tokens and pages to look at', () => {
  expect(tokens.length).toBeGreaterThan(150);
  expect(pages.length).toBeGreaterThan(150);
});

describe.concurrent.each(Array.from({ length: SHARES }, (_, share) => share))('components %i', share => {
  test('follow the tokens', async context => {
    const names = pages.map(page => page.name).filter((_, at) => at % SHARES === share);
    const { kept } = await audit(browser, server.url, { names, withStates: false });
    context.expect(faultsOf(kept).map(one => `${one.what} in ${one.where.join(', ')}`)).toEqual([]);
  }, 300_000);
});
