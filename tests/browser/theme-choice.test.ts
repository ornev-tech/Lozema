import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* QA-06.2. What the scripts of the application send when a person chooses. Only a theme that the person picked may be stored:
   whoever only turns on high contrast has not chosen the default theme, and must see a new default later. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
const radio = (id: string, on: boolean) => `<input type="radio" name="Theme" value="${id}" ${on ? 'checked' : ''}>`;
const form = (name: string, inputs: string) => `<form data-choice="${name}">${inputs}<button type="submit"></button><span role="status"></span></form>`;
const PAGE = `<!doctype html><html lang="en" dir="ltr" data-lz-theme="haly"><title>Choices</title>
<body data-theme-choice="haly">
${['haly', 'haly-red', 'device', 'contrast'].map(id => `<button type="button" data-lz-choose-theme="${id}">${id}</button>`).join('')}
<div data-saved="Saved" data-not-saved="Not saved">
${form('Theme', radio('haly', true) + radio('haly-red', false))}
${['DarkWithDevice', 'HighContrast'].map(name => form(name, `<input type="checkbox" name="${name}" value="true"><input type="hidden" name="${name}" value="false">`)).join('')}
</div>
<script type="module" src="/app/host/appearance.js"></script><script type="module" src="/app/host/shell.js"></script></body></html>`;

beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, { '/app/host/': `${ROOT}/examples/Lozema.Admin/wwwroot/host`, '/app/_content/Lozema/': `${ROOT}/src/Lozema.Core/dist` });
  server.pages.set('/choices', PAGE);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const sent = async (act: (page: Page) => Promise<unknown>) => {
  const page = await browser.newPage();
  const requests: unknown[] = [];
  await page.route('**/Services/Settings/Preference/Update', async route => {
    requests.push(route.request().postDataJSON().Choices);
    await route.fulfill({ json: {} });
  });
  await page.goto(`${server.url}/choices`, { waitUntil: 'networkidle' });
  await act(page);
  await expect.poll(() => requests.length).toBe(1);
  await page.close();
  return requests[0];
};
const pick = (id: string) => (page: Page) => page.click(`[data-lz-choose-theme="${id}"]`);

test('the header stores a theme only when the person picked one', async () => {
  expect(await sent(pick('haly-red'))).toEqual({ Theme: 'haly-red', DarkWithDevice: false, HighContrast: false });
  expect(await sent(pick('haly'))).toEqual({ Theme: 'haly', DarkWithDevice: false, HighContrast: false });
  expect(await sent(pick('contrast'))).toEqual({ DarkWithDevice: false, HighContrast: true });
  expect(await sent(pick('device'))).toEqual({ DarkWithDevice: true, HighContrast: false });
});

test('the page "Appearance" saves each choice alone', async () => {
  expect(await sent(page => page.check('input[value="haly-red"]'))).toEqual({ Theme: 'haly-red' });
  expect(await sent(page => page.check('input[name="HighContrast"][type="checkbox"]'))).toEqual({ HighContrast: true });
  expect(await sent(page => page.check('input[name="DarkWithDevice"][type="checkbox"]'))).toEqual({ DarkWithDevice: true });
});
