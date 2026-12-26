import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import path from 'node:path';
import type { Browser, BrowserContextOptions, Page } from 'playwright';
import { expect, inject } from 'vitest';

/** `app-ar` and `app-en` may do everything and read in their language. The invented manager, editor and viewer read Arabic. `session.test.ts` makes its own two. */
export type Person = 'app-ar' | 'app-en' | 'session-ar' | 'session-en' | 'demo-manager' | 'demo-editor' | 'demo-viewer';
export const LANGUAGES = ['ar', 'en'] as const;

const signedIn = new Map<Person, Promise<Awaited<ReturnType<Awaited<ReturnType<Browser['newContext']>>['storageState']>>>>();
/* The application stands behind a proxy that ends HTTPS, so it is told that the request came by HTTPS. Each test file is a visitor with an address
   of its own, because one address may try to sign in 20 times in a minute, and that limit stays on. It is the same in each run, because the list of sessions shows it. */
const PROXY = { 'x-forwarded-proto': 'https', 'x-forwarded-for': `10.${[...createHash('md5').update(path.basename(expect.getState().testPath!)).digest().subarray(0, 3)].join('.')}` };

/** A page of the running application for somebody who has signed in. Each call has a context of its own; close it with `page.context().close()`. */
export async function open(browser: Browser, person: Person, address: string, options: BrowserContextOptions = {}): Promise<Page> {
  const { url, password } = inject('app');
  const settings: BrowserContextOptions = { baseURL: url, extraHTTPHeaders: PROXY, timezoneId: 'Asia/Riyadh', viewport: { width: 1280, height: 760 }, reducedMotion: 'reduce', ignoreHTTPSErrors: true, ...options };
  if (!signedIn.has(person)) signedIn.set(person, (async () => {
    /* One address may sign in only a few times a minute, and every test file signs in, so each time comes from another address. */
    const from = `10.${[0, 0, 0].map(() => Math.floor(Math.random() * 254) + 1).join('.')}`;
    const context = await browser.newContext({ ...settings, extraHTTPHeaders: { ...PROXY, 'x-forwarded-for': from } });
    const page = await context.newPage();
    await page.goto('/account/sign-in');
    await page.fill('#username', person);
    await page.fill('#password', password);
    await Promise.all([page.waitForURL(to => !to.pathname.startsWith('/account/sign-in')), page.locator('.host-sign button[type=submit]').click()]);
    const state = await context.storageState();
    await context.close();
    return state;
  })());
  const context = await browser.newContext({ ...settings, storageState: await signedIn.get(person)! });
  const page = await context.newPage();
  await page.goto(address);
  return page;
}

/** Calls a service as the person of the page, for changes that a test needs but does not test. */
export async function call<T = Record<string, unknown>>(page: Page, service: string, request: object = {}): Promise<T> {
  const answer = await page.evaluate(async ([address, body]) => {
    const token = document.querySelector<HTMLInputElement>('input[name=__RequestVerificationToken]')!.value;
    const response = await fetch(address!, { method: 'POST', body: body!, headers: { 'content-type': 'application/json', 'x-csrf-token': token } });
    return { status: response.status, text: await response.text() };
  }, [`/Services/${service}`, JSON.stringify(request)]);
  if (answer.status !== 200) throw new Error(`${service}: ${answer.status} ${answer.text}`);
  return JSON.parse(answer.text) as T;
}

/** Asks the database itself. The query must give one JSON value. */
export function sql<T>(query: string): T {
  const { database } = inject('app');
  const r = spawnSync('psql', ['-XAt', '-v', 'ON_ERROR_STOP=1', '-h', database.host, '-p', database.port, '-U', database.user, '-d', database.name, '-c', query], { env: { ...process.env, PGPASSWORD: database.password }, encoding: 'utf8' });
  if (r.status !== 0) throw new Error(`psql: ${r.stderr}`);
  return JSON.parse(r.stdout) as T;
}

/** Until the page has drawn nothing new for a moment. A list draws its rows and its header twice while it opens, and axe reports parts that were replaced while it looked. */
export function settled(page: Page): Promise<void> {
  return page.evaluate(() => new Promise<void>(resolve => {
    const done = () => { observer.disconnect(); resolve(); };
    let timer = setTimeout(done, 250);
    const observer = new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 250); });
    observer.observe(document, { childList: true, subtree: true });
  }));
}
