import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import esbuild from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type * as FileManager from '../../src/Lozema.React/file-manager/file-manager';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-26: `serverFiles` asks the addresses of `MapLozemaFiles`, and turns its codes into words. */
declare const folders: typeof FileManager;

const asked: { method: string; url: string; token: string | undefined; body: string }[] = [];
let browser: Browser;
let page: Page;
let server: http.Server;
beforeAll(async () => {
  server = http.createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => {
      const { method = '', url = '' } = request;
      const body = Buffer.concat(parts).toString('latin1');
      asked.push({ method, url, token: request.headers['x-token'] as string | undefined, body });
      const answer = (status: number, value?: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(value === undefined ? '' : JSON.stringify(value));
      if (url === '/') response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>x</title>');
      else if (url.startsWith('/broken')) response.writeHead(500, { 'content-type': 'text/html' }).end('<h1>SqlException at line 12</h1>');
      else if (method === 'GET') answer(200, { path: [], entries: [], can: { addFiles: true, addFolders: false } });
      else if (method === 'DELETE') answer(403, { code: 'denied' });
      else if (method === 'PATCH') answer(409, { code: 'nameTaken' });
      else if (url.endsWith('/move')) answer(204);
      else if (body.includes('filename="bad.pdf"')) answer(415, { code: 'kind' });
      else answer(201, { id: 'b' });
    });
  });
  await new Promise<void>(done => { server.listen(0, '127.0.0.1', done); });
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/Lozema.React/file-manager/file-manager.ts')], bundle: true, write: false, format: 'iife', globalName: 'folders', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@lozema/core': path.join(ROOT, 'src/Lozema.Core/index.ts') } });
  browser = await launch();
  page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await page.addScriptTag({ content: outputFiles[0]!.text });
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

type Call = 'open' | 'upload' | 'refused' | 'addFolder' | 'rename' | 'move' | 'remove';
const call = (what: Call, url = '/files', language: 'ar' | 'en' = 'en') => page.evaluate(async ([name, address, words]) => {
  const storage = folders.serverFiles({ url: address, language: words, headers: () => ({ 'x-token': 'abc' }) });
  const entry = { id: 'a/../1', name: 'one.pdf', isFolder: false };
  const { signal } = new AbortController();
  const send = (file: string) => storage.upload(new File(['x'], file), 'f&1', { signal, onProgress: () => {} });
  const calls = { open: () => storage.open('f&1', { signal }), upload: () => send('two.pdf'), refused: () => send('bad.pdf'), addFolder: () => storage.addFolder('New', null), rename: () => storage.rename(entry, 'x'), move: () => storage.move(entry, 'f'), remove: () => storage.remove(entry) };
  return calls[name]().then(() => 'done', (error: Error) => error.message);
}, [what, url, language] as const);

test('each change goes to its address with the token, and an id cannot leave its place', async () => {
  expect(await call('open')).toBe('done');
  expect(asked.at(-1)).toMatchObject({ method: 'GET', url: '/files?folder=f%261', token: undefined });
  expect(await call('upload')).toBe('done');
  expect(asked.at(-1)).toMatchObject({ method: 'POST', url: '/files/files?folder=f%261', token: 'abc' });
  expect(asked.at(-1)!.body).toContain('name="file"; filename="two.pdf"');
  expect(await call('addFolder')).toBe('done');
  expect(asked.at(-1)).toMatchObject({ method: 'POST', url: '/files/folders', token: 'abc', body: '{"name":"New","folder":null}' });
  expect(await call('move')).toBe('done');
  expect(asked.at(-1)).toMatchObject({ method: 'POST', url: '/files/a%2F..%2F1/move', token: 'abc', body: '{"folder":"f"}' });
  expect(await page.evaluate(() => folders.serverFiles({ url: '/files', language: 'en', headers: () => ({}) }).address({ id: 'a', name: 'one.pdf', isFolder: false }, 'download'))).toBe('/files/a/content?download=true');
});

test('a code of the server becomes words, and a failure of the server is not shown', async () => {
  expect(await call('rename')).toBe('There is something with this name here already');
  expect(await call('remove', '/files', 'ar')).toBe('ليس لديك صلاحية لهذا الإجراء');
  expect(await call('refused')).toBe('This kind of file is not allowed, or its content does not match its name');
  expect(await call('open', '/broken')).toBe('The request did not succeed. Try again');
  expect(await call('open', 'http://127.0.0.1:1/files')).toBe('There is no connection to the server');
});
