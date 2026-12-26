import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { build } from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* RecordGrid of the bridge: what a page or a module gets that shows records in the data grid from React. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const APP = `
import { RecordGrid } from './record-grid';
import { LozemaProvider } from '@lozema/react';
import { useState } from 'react';
import { createRoot } from 'react-dom/client';
const all = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, name: i === 0 ? '<b>one</b>' : 'Name ' + String(i + 1).padStart(2, '0'), total: (i * 7) % 12 }));
const names = { ar: ['الطلبات', 'الاسم', 'المجموع'], en: ['Orders', 'Name', 'Total'] };
function App() {
  const [set, change] = useState({ rows: all, language: document.documentElement.lang });
  const [sort, setSort] = useState(null);
  const { language, columns, ...rest } = set;
  window.change = next => change(now => ({ ...now, ...next }));
  window.asked ??= [];
  const words = names[language];
  return <LozemaProvider language={language}>
    <RecordGrid label={words[0]} sort={sort} onSort={next => { window.asked.push(next); setSort(next); }} onOpen={row => window.asked.push(row.id)} onRetry={() => window.asked.push('again')}
      columns={[{ id: 'name', title: words[1], cell: row => row.name, sortable: true, width: 300 }, { id: 'total', title: words[2], cell: row => String(row.total), number: true, sortable: true }]} {...rest} />
  </LozemaProvider>;
}
createRoot(document.getElementById('app')).render(<App />);`;

let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
let script: string;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
  const built = await build({ stdin: { contents: APP, loader: 'jsx', resolveDir: path.join(ROOT, 'src/Lozema.Bridge') }, bundle: true, write: false, format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' } });
  script = built.outputFiles[0]!.text;
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

async function open(lang: 'ar' | 'en', width = 900): Promise<Page> {
  const url = `/record-grid-${lang}`;
  server.pages.set(url, `<!doctype html><html lang="${lang}" dir="${lang === 'ar' ? 'rtl' : 'ltr'}" data-lz-theme="azure-accessible"><head><title>Records</title>
    <link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css"><link rel="stylesheet" href="/src/Lozema.Bridge/dist/lozema-grid.css"></head><body><main id="app"></main></body></html>`);
  const page = await browser.newPage({ viewport: { width, height: 700 } });
  await page.goto(server.url + url);
  await page.addScriptTag({ content: script });
  await page.locator('.slick-row').nth(11).waitFor();
  return page;
}
const asked = (page: Page) => page.evaluate(() => (window as unknown as { asked: unknown[] }).asked);
const change = (page: Page, next: object) => page.evaluate(value => (window as unknown as { change: (next: object) => void }).change(value), next);

test.each(['ar', 'en'] as const)('records stand in columns that sort by mouse and keyboard, and the first one opens the record, in %s', async lang => {
  const page = await open(lang);
  const words = lang === 'ar' ? ['الطلبات', 'الاسم'] : ['Orders', 'Name'];
  const grid = page.getByRole('table', { name: words[0]! });
  expect(await grid.getByRole('row').count()).toBe(13);
  /* A text is a text, whatever stands in it. */
  expect(await grid.getByRole('button', { name: '<b>one</b>' }).count()).toBe(1);
  /* As high as its rows, and as wide as its place. */
  const sizes = await page.evaluate(() => { const box = document.querySelector('.lz-record-grid')!; const view = [...box.querySelectorAll<HTMLElement>('.slick-viewport')].find(one => one.offsetHeight > 0)!; return { inner: view.scrollHeight - view.clientHeight, side: view.scrollWidth - view.clientWidth, page: document.documentElement.scrollWidth - innerWidth }; });
  expect(sizes).toEqual({ inner: 0, side: 0, page: 0 });

  const name = grid.getByRole('columnheader', { name: words[1]! });
  await name.click();
  expect(await asked(page)).toEqual([{ column: 'name', isDown: false }]);
  await expect.poll(() => name.getAttribute('aria-sort')).toBe('ascending');
  await name.locator('[tabindex="0"]').focus();
  await page.keyboard.press('Enter');
  await expect.poll(async () => (await asked(page)).at(-1)).toEqual({ column: 'name', isDown: true });
  await expect.poll(() => name.getAttribute('aria-sort')).toBe('descending');
  await grid.getByRole('button', { name: 'Name 03' }).focus();
  await page.keyboard.press('Enter');
  expect((await asked(page)).at(-1)).toBe(3);

  await page.evaluate(axe);
  const found = await page.evaluate(async () => (await (window as unknown as { axe: { run: () => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run()).violations.map(one => `${one.id}: ${one.nodes[0]!.html}`));
  expect(found.filter(one => !one.startsWith('page-has-heading-one'))).toEqual([]);
  await page.close();
});

test('waiting, an error and an empty list each say so, and rows that are there stay in sight', async () => {
  const page = await open('en');
  await change(page, { busy: true });
  await expect.poll(() => page.getByRole('table', { name: 'Orders' }).getAttribute('aria-busy')).toBe('true');
  await change(page, { rows: [] });
  await page.locator('#app [aria-busy=true] .lz-skeleton, #app [aria-busy=true]').first().waitFor();
  expect(await page.locator('.slick-row').count()).toBe(0);
  await change(page, { busy: false });
  await page.getByRole('heading', { level: 3 }).waitFor();
  await change(page, { error: 'The server does not answer.' });
  await page.getByText('The server does not answer.').waitFor();
  await page.getByRole('button', { name: 'Try again' }).click();
  expect((await asked(page)).at(-1)).toBe('again');
  await change(page, { error: undefined, rows: [{ id: 7, name: 'Seven', total: 1 }] });
  await page.getByRole('button', { name: 'Seven' }).waitFor();
  expect(await page.locator('.slick-row').count()).toBe(1);
  await page.close();
});

test('a height makes the rows scroll inside, and on a phone the columns keep their smallest width', async () => {
  const page = await open('ar', 390);
  await change(page, { height: '10rem' });
  await expect.poll(() => page.locator('.lz-record-grid').evaluate(box => (box as HTMLElement).offsetHeight)).toBe(160);
  const view = page.locator('.slick-viewport').filter({ has: page.locator('.slick-row') });
  expect(await view.evaluate(box => box.scrollHeight > box.clientHeight)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBe(0);
  await page.close();
});
