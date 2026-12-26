import path from 'node:path';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import esbuild from 'esbuild';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import type * as Attachments from '../../src/Lozema.React/attachments/attachments';
import { launch } from '../lib/browser.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-03: `serverStorage` against a real server with its four addresses. */
declare const files: typeof Attachments;

interface Asked { method: string; url: string; token: string | undefined; body: string }
const asked: Asked[] = [];
let browser: Browser;
let page: Page;
let server: http.Server;
beforeAll(async () => {
  server = http.createServer((request, response) => {
    const parts: Buffer[] = [];
    request.on('data', (part: Buffer) => parts.push(part));
    request.on('end', () => {
      const body = Buffer.concat(parts).toString('latin1');
      const { method = '', url = '' } = request;
      asked.push({ method, url, token: request.headers['x-token'] as string | undefined, body });
      const answer = (status: number, value: unknown) => response.writeHead(status, { 'content-type': 'application/json' }).end(JSON.stringify(value));
      if (url === '/') response.writeHead(200, { 'content-type': 'text/html' }).end('<!doctype html><title>x</title>');
      else if (url.startsWith('/broken')) response.writeHead(500, { 'content-type': 'text/html' }).end('<h1>SqlException at line 12</h1>');
      else if (method === 'GET') answer(200, [{ id: 'a/1', name: 'one.pdf', size: 3, type: 'application/pdf' }]);
      else if (method === 'DELETE') answer(403, {});
      else if (body.includes('filename="big.pdf"')) answer(413, {});
      else if (body.includes('filename="bad.pdf"')) answer(422, { message: 'The file holds a virus' });
      else answer(201, { id: 'b', name: 'two.pdf', size: 5, type: 'application/pdf' });
    });
  });
  await new Promise<void>(done => { server.listen(0, '127.0.0.1', done); });
  const { outputFiles } = await esbuild.build({ entryPoints: [path.join(ROOT, 'src/Lozema.React/attachments/attachments.ts')], bundle: true, write: false, format: 'iife', globalName: 'files', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, alias: { '@lozema/core': path.join(ROOT, 'src/Lozema.Core/index.ts') } });
  browser = await launch();
  page = await browser.newPage();
  await page.goto(`http://127.0.0.1:${(server.address() as AddressInfo).port}/`);
  await page.addScriptTag({ content: outputFiles[0]!.text });
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const upload = (name: string, url = '/files') => page.evaluate(async ([file, address]) => {
  const parts: number[] = [];
  const storage = files.serverStorage({ url: address!, language: 'en', headers: () => ({ 'x-token': 'abc' }) });
  try {
    const kept = await storage.upload(new File([new Uint8Array(400_000)], file!), { signal: new AbortController().signal, onProgress: part => parts.push(part) });
    return { kept: kept.id, last: parts.at(-1) };
  } catch (error) {
    return { error: (error as Error).message };
  }
}, [name, url]);

test('the list, one file sent with its progress, and the addresses of a file', async () => {
  const list = await page.evaluate(() => files.serverStorage({ url: '/files', language: 'en' }).list({ signal: new AbortController().signal }));
  expect(list.map(({ id }) => id)).toEqual(['a/1']);
  expect(await upload('two.pdf')).toEqual({ kept: 'b', last: 1 });
  expect(asked.at(-1)).toMatchObject({ method: 'POST', url: '/files', token: 'abc' });
  expect(asked.at(-1)!.body).toContain('name="file"; filename="two.pdf"');
  /* An id cannot leave its place in the address. */
  expect(await page.evaluate(() => {
    const { address } = files.serverStorage({ url: '/files', language: 'en' });
    const file = { id: 'a/../1', name: 'one.pdf', size: 3, type: 'application/pdf' };
    return [address(file, 'view'), address(file, 'download')];
  })).toEqual(['/files/a%2F..%2F1', '/files/a%2F..%2F1?download=1']);
});

test('what the server refuses is said in words for people, and a failure of the server is not shown', async () => {
  expect(await upload('bad.pdf')).toEqual({ error: 'The file holds a virus' });
  expect(await upload('big.pdf')).toEqual({ error: 'The file is larger than the server accepts' });
  expect(await upload('two.pdf', '/broken')).toEqual({ error: 'The server refused the request' });
  expect(await upload('two.pdf', 'http://127.0.0.1:1/files')).toEqual({ error: 'There is no connection to the server. Try again.' });
  const refusal = await page.evaluate(() => files.serverStorage({ url: '/files', language: 'ar' }).remove!({ id: 'a', name: 'one.pdf', size: 3, type: 'application/pdf' }).then(() => '', (error: Error) => error.message));
  expect(refusal).toBe('ليس لديك صلاحية لهذا');
  expect(asked.at(-1)).toMatchObject({ method: 'DELETE', url: '/files/a' });
});

test('an upload that is stopped ends at once', async () => {
  const message = await page.evaluate(async () => {
    const control = new AbortController();
    const sent = files.serverStorage({ url: '/files', language: 'en' }).upload(new File([new Uint8Array(50_000_000)], 'two.pdf'), { signal: control.signal, onProgress: () => control.abort() });
    return sent.then(() => 'kept', () => 'stopped');
  });
  expect(message).toBe('stopped');
});
