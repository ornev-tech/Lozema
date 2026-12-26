import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import * as esbuild from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { bridgeFolders } from '../lib/framework.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { scenes } from '../visual/scenes.mjs';

/* The study's tests again (IM-05.4), on the real widgets and in React's strict mode, which starts every component twice:
   a field, a grid, a dialog, and nothing left behind. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
let script: string;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT, await bridgeFolders(ROOT));
  const built = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/Lozema.Bridge/react/test-page.tsx')], bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' } });
  script = built.outputFiles[0]!.text.replaceAll('</script', '<\\/script');
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function open(problems: string[]): Promise<Page> {
  const html = scenes(ROOT).find(s => s.name === 'bridge-fields')!.html('ar').replace('data-part="fields"', 'data-part=""');
  server.pages.set('/react', `<!doctype html><html lang="ar" dir="rtl" data-lz-theme="haly"><style>.x-orders{block-size:16rem}</style>${html}<script>${script}</script></html>`);
  const page = await browser.newPage({ viewport: { width: 1280, height: 1000 } });
  page.on('pageerror', e => problems.push(e.message));
  page.on('console', m => { if (m.type() === 'error' || m.type() === 'warning') problems.push(m.text()); });
  await page.goto(server.url + '/react');
  await page.waitForSelector('.slick-row');
  return page;
}
const state = async (page: Page) => JSON.parse(await page.locator('output').innerText()) as Record<string, unknown>;
const press = (page: Page, name: string) => page.getByRole('button', { name, exact: true }).click();

test.concurrent('a field: the value passes both ways, with the name, hint and error of the React field', async () => {
  const problems: string[] = [];
  const page = await open(problems);
  const price = page.getByRole('textbox', { name: /^Price/ });
  expect(await price.count()).toBe(1);
  expect(await price.inputValue()).toBe('1,250.50');
  await price.fill('7000');
  await price.blur();
  expect((await state(page))['price']).toBe(7000);
  expect(await price.getAttribute('aria-invalid')).toBe('true');
  expect(await price.evaluate(e => e.getAttribute('aria-describedby')!.split(' ').map(id => document.getElementById(id)?.textContent))).toEqual(['Without tax', 'Too high']);
  await press(page, 'set');
  expect(await price.inputValue()).toBe('99.00');
  expect(await price.getAttribute('aria-invalid')).toBeNull();
  expect(await page.locator('.select2-chosen').innerText()).toBe('Shipped');

  await page.locator('.select2-choice').click();
  await page.locator('.select2-result', { hasText: 'New' }).click();
  await page.getByRole('textbox', { name: 'Day' }).fill('24/12/2026');
  await page.getByRole('textbox', { name: 'Day' }).blur();
  expect(await state(page)).toMatchObject({ price: 99, status: '1', day: '2026-12-24' });

  expect(problems).toEqual([]);

  await page.addScriptTag({ content: fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8') });
  const found = await page.evaluate(async () => (await (window as unknown as { axe: any }).axe.run('.lz-field', { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] })).violations.map((v: any) => `${v.id}: ${v.nodes.map((n: any) => n.target.join(' ')).join(', ')}`));
  expect(found).toEqual([]);
  await page.close();
});

test.concurrent('a grid: a click reaches React, new rows reach the grid, and nothing is left when it goes', async () => {
  const problems: string[] = [];
  const page = await open(problems);
  const alive = () => page.evaluate(() => (window as unknown as { alive: () => number }).alive());
  expect(await page.locator('.slick-container').count()).toBe(1);
  expect(await page.locator('.slick-container').getAttribute('role')).toBe('table');
  expect(await alive()).toBe(1);
  await page.locator('.slick-cell', { hasText: 'LZ-2' }).click();
  expect((await state(page))['chosen']).toBe('LZ-2');
  await press(page, 'rows');
  await page.locator('.slick-cell', { hasText: 'LZ-8' }).waitFor();
  expect(await page.locator('.slick-row').count()).toBe(2);
  const before = await page.locator('body > *').count();
  await press(page, 'toggle');
  expect(await alive()).toBe(0);
  expect(await page.locator('.slick-container, .select2-container, .flatpickr-calendar').count()).toBe(0);
  await press(page, 'toggle');
  await page.waitForSelector('.slick-row');
  expect(await alive()).toBe(1);
  expect(await page.locator('body > *').count()).toBeLessThanOrEqual(before);
  expect(problems).toEqual([]);
  await page.close();
});

test.concurrent('a dialog: React inside takes Arabic text and goes with the dialog', async () => {
  const problems: string[] = [];
  const page = await open(problems);
  await press(page, 'dialog');
  const note = page.getByRole('dialog').getByRole('textbox', { name: 'Note' });
  await note.pressSequentially('يسلم بعد الظهر');
  expect(await note.inputValue()).toBe('يسلم بعد الظهر');
  expect(await page.evaluate(() => document.body.dataset['note'])).toBe('here');
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.body.dataset['note'] === 'gone');
  expect(await page.getByRole('dialog').count()).toBe(0);
  expect(problems).toEqual([]);
  await page.close();
});
