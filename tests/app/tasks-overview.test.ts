import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, open, sql } from './app.ts';
import { check } from './check.ts';

/* TM-04.5 and TM-05.3: the first page of the tasks, and the card for a link to a task. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser.close(); });

const errorsOf = (page: Page) => { const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); return errors; };
const day = (from: number) => new Date(Date.now() + 3 * 3_600_000 + from * 86_400_000).toISOString().slice(0, 10);
const add = async (page: Page, Entity: object): Promise<number> => (await call<{ TaskId: number }>(page, 'Tasks/Task/Create', { RequestId: crypto.randomUUID(), Entity })).TaskId;
const me = (name: string) => sql<number>(`SELECT "UserId" FROM "Users" WHERE "Username" = '${name}'`);

test('each number opens a list with as many tasks', async () => {
  const page = await open(browser, 'demo-manager', '/tasks');
  const errors = errorsOf(page);
  const AssigneeId = me('demo-manager');
  const project = (await call<{ ProjectId: number }>(page, 'Tasks/Project/Create', { RequestId: crypto.randomUUID(), Entity: { Code: 'OVERVIEW', Name: 'مشروع النظرة' } })).ProjectId;
  for (const [Title, from] of [['من أمس', -1], ['اليوم الأولى', 0], ['اليوم الثانية', 0], ['بعد ثلاثة أيام', 3], ['بعد شهر', 30], ['بلا موعد', null]] as const) await add(page, { Title, AssigneeId, ProjectId: project, ...(from === null ? {} : { DueDate: day(from) }) });
  await page.reload();
  const figures = page.locator('[data-figure]');
  await expect.poll(() => figures.count()).toBe(6);
  await page.locator(`[data-project="${project}"] .lz-progress`).waitFor();
  await page.locator('.task-brief [data-task]', { hasText: 'من أمس' }).first().waitFor();
  await check(page, errors);

  await page.setViewportSize({ width: 1280, height: 760 });
  const links = await figures.evaluateAll(all => all.map(one => ({ name: (one as HTMLElement).dataset['figure']!, value: Number(one.querySelector('.lz-kpi-value')!.textContent!.replace(/[^0-9]/g, '')), href: one.querySelector('a')!.href })));
  for (const { name, value, href } of links) {
    await page.goto(href);
    await page.locator('.task-list, .lz-empty').first().waitFor();
    expect([name, await page.locator('.task-row').count()]).toEqual([name, value]);
  }
  /* Other tests may have given this person tasks as well. */
  for (const [name, least] of [['Overdue', 1], ['Today', 2], ['Week', 3], ['NoDate', 1]] as const) expect(links.find(one => one.name === name)!.value).toBeGreaterThanOrEqual(least);
  await page.context().close();
}, 90_000);

test('a card shows what a link leads to, by pointer and keyboard', async () => {
  const page = await open(browser, 'demo-editor', '/tasks/mine');
  const errors = errorsOf(page);
  const id = await add(page, { Title: 'لها بطاقة', AssigneeId: me('demo-editor'), Description: '<p>أول <b>الكلام</b></p><p>وآخره</p>', Priority: 'high' });
  await page.reload();
  const link = page.locator(`[data-task="${id}"] a[href^="?task="]`);
  const card = page.locator('#task-preview');
  await link.hover();
  await card.waitFor();
  expect(await card.textContent()).toContain('أول الكلام وآخره');
  expect(await link.getAttribute('aria-describedby')).toBe('task-preview');
  /* The pointer may go to the card, and Escape takes it away. */
  await card.hover();
  await page.waitForTimeout(400);
  expect(await card.count()).toBe(1);
  await page.keyboard.press('Escape');
  await expect.poll(() => card.count()).toBe(0);
  expect(await link.getAttribute('aria-describedby')).toBeNull();

  await page.mouse.move(2, 2);
  await link.focus();
  await page.keyboard.press('Shift+Tab');
  await page.keyboard.press('Tab');
  await card.waitFor();
  await check(page, errors);
  await page.context().close();
}, 60_000);

test('the card of a task that the reader may not see holds only its number', async () => {
  const [page, other] = [await open(browser, 'demo-manager', '/tasks/mine'), await open(browser, 'demo-editor', '/tasks/mine')];
  const id = await add(page, { Title: 'سر المدير' });
  await add(other, { Title: 'تحمل الرابط', AssigneeId: me('demo-editor') });
  await other.reload();
  const link = other.locator('.task-row a[href^="?task="]').first();
  await link.evaluate((element, to) => element.setAttribute('href', `?task=${to}`), id);
  await link.hover();
  const card = other.locator('#task-preview');
  await card.waitFor();
  expect((await card.textContent())!.trim()).toBe(`T-${id}`);
  await page.context().close();
  await other.context().close();
}, 60_000);
