import fs from 'node:fs';
import { createRequire } from 'node:module';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { open, sql } from './app.ts';

/* The whole way of the usage report: off, agreed, sent by its job, withdrawn. One installation has one consent, so both languages share one test. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
const ADDRESS = '/settings/usage-report';

let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

async function isAccessible(page: Page, what: string) {
  await page.evaluate(axe);
  const found = await page.evaluate(async () => (await (globalThis as unknown as { axe: { run: () => Promise<{ violations: { id: string; nodes: { html: string }[] }[] }> } }).axe.run()).violations.map(one => `${one.id}: ${one.nodes[0]!.html.slice(0, 120)}`));
  expect(found, what).toEqual([]);
}

test('a report leaves only after a consent, as the page showed it, and never after the withdrawal', async () => {
  const { reports, password } = inject('app');
  const arrived = () => fs.readFileSync(reports, 'utf8');
  const arabic = await open(browser, 'app-ar', '/settings');
  await arabic.locator(`main a[href$="${ADDRESS}"]`).click();
  await arabic.waitForURL(`**${ADDRESS}`);
  expect(await arabic.locator('main').innerText()).toContain('الإرسال متوقف');
  expect(await arabic.locator('input[name=IsOn]').isChecked()).toBe(false);
  await isAccessible(arabic, 'off, Arabic');

  const page = await open(browser, 'app-en', ADDRESS);
  expect(await page.locator('main').innerText()).toContain('Sending is off');
  await isAccessible(page, 'off, English');

  /* Starts the job on its page, and tells how many reports this run sent. */
  type Run = { id: number; sent: number | null } | null;
  const lastRun = () => sql<Run>(`SELECT (SELECT json_build_object('id', "JobRunId", 'sent', "Handled") FROM "JobRuns" WHERE "JobKey" = 'usage-report' AND "EndedDate" IS NOT NULL ORDER BY "JobRunId" DESC LIMIT 1)`);
  await expect.poll(lastRun).not.toBeNull(); /* The server starts every job once by itself. */
  const send = async () => {
    const before = lastRun()!.id;
    const jobs = await open(browser, 'app-en', '/jobs');
    await jobs.locator('.lz-card').filter({ hasText: 'Usage report' }).getByRole('button', { name: 'Run now' }).click();
    await expect.poll(() => lastRun()!.id).toBeGreaterThan(before);
    await jobs.context().close();
    return lastRun()!.sent;
  };
  expect(await send()).toBe(0);
  expect(arrived()).toBe('');

  const save = async () => { await page.fill('#current', password); await page.locator('main form button[type=submit]').click(); await page.getByRole('status').first().waitFor(); };
  await page.locator('input[name=IsOn]').check();
  await page.fill('#Country', 'sa');
  await save();
  expect(await page.locator('main').innerText()).toContain('Your consent is saved');
  await isAccessible(page, 'agreed');
  const shown = JSON.parse(await page.locator('main pre').innerText()) as { installation: string; country: string; modules?: unknown };
  expect([shown.country, shown.modules]).toEqual(['SA', undefined]);
  expect(await send()).toBe(1);
  expect((JSON.parse(arrived()) as typeof shown).installation).toBe(shown.installation);

  await page.goto(ADDRESS);
  expect(await page.locator('main').innerText()).toContain('Last sent:');
  await page.locator('input[name=IsOn]').uncheck();
  await save();
  expect(await page.getByRole('status').first().innerText()).toContain(shown.installation);
  const before = arrived();
  expect(await send()).toBe(0);
  expect(arrived()).toBe(before);
  await page.context().close();
  await arabic.context().close();
});
