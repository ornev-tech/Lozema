import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, open, sql } from './app.ts';
import { check } from './check.ts';

/* TM-04: "My tasks" and the form for a new task, which opens over every page. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser.close(); });

const errorsOf = (page: Page) => { const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); return errors; };
const day = (from: number) => new Date(Date.now() + 3 * 3_600_000 + from * 86_400_000).toISOString().slice(0, 10);
const add = async (page: Page, Entity: object): Promise<number> => (await call<{ TaskId: number }>(page, 'Tasks/Task/Create', { RequestId: crypto.randomUUID(), Entity })).TaskId;
const stateOf = (id: number) => sql<string>(`SELECT to_json("State") FROM "Tasks" WHERE "TaskId" = ${id}`);
const row = (page: Page, id: number) => page.locator(`[data-task="${id}"]`);
const me = (name: string) => sql<number>(`SELECT "UserId" FROM "Users" WHERE "Username" = '${name}'`);

test('my tasks stand under the day on which they are due', async () => {
  const page = await open(browser, 'app-ar', '/tasks/mine');
  const errors = errorsOf(page);
  const AssigneeId = me('app-ar');
  const late = await add(page, { Title: 'متأخرة من أمس', DueDate: day(-1), AssigneeId });
  const today = await add(page, { Title: 'مهمة اليوم', DueDate: day(0), AssigneeId, Priority: 'high' });
  const later = await add(page, { Title: 'بعد شهر', DueDate: day(30), AssigneeId });
  const never = await add(page, { Title: 'بلا تاريخ', AssigneeId });
  await page.reload();
  for (const [period, id] of [['Overdue', late], ['Today', today], ['Upcoming', later], ['NoDate', never]] as const)
    await page.locator(`[data-period="${period}"] [data-task="${id}"]`).waitFor();

  /* Closed parts stay closed after a reload. */
  await page.locator('[data-period="Upcoming"] h2 button').click();
  await expect.poll(() => row(page, later).count()).toBe(0);
  await page.reload();
  await row(page, today).waitFor();
  expect(await row(page, later).count()).toBe(0);
  await page.locator('[data-period="Upcoming"] h2 button').click();

  /* Completing takes it away, and undo brings it back with its status. */
  await row(page, today).locator('.task-turn').click();
  await expect.poll(() => row(page, today).count()).toBe(0);
  expect(stateOf(today)).toBe('done');
  await page.locator('.lz-toast button', { hasText: 'تراجع' }).click();
  await row(page, today).waitFor();
  expect(stateOf(today)).toBe('todo');

  await check(page, errors);
  await page.context().close();
}, 90_000);

test('several tasks change at once, and the own order stays', async () => {
  const page = await open(browser, 'app-en', '/tasks/mine');
  const errors = errorsOf(page);
  const AssigneeId = me('app-en');
  const ids = [await add(page, { Title: 'First', AssigneeId }), await add(page, { Title: 'Second', AssigneeId }), await add(page, { Title: 'Third', AssigneeId })] as const;
  await page.reload();
  const order = () => page.locator('[data-period="NoDate"] [data-task]').evaluateAll(all => all.map(one => Number((one as HTMLElement).dataset['task'])));
  await row(page, ids[0]).waitFor();
  expect((await order()).slice(0, 3)).toEqual([ids[2], ids[1], ids[0]]);
  await row(page, ids[0]).locator('.task-title a').focus();
  await page.keyboard.press('Alt+ArrowUp');
  await expect.poll(order).toEqual([ids[2], ids[0], ids[1]]);
  await expect.poll(() => sql<number>(`SELECT count(*) FROM "TaskMarks" WHERE "TaskId" IN (${ids.join()}) AND "Place" IS NOT NULL`)).toBe(3);
  await page.reload();
  await row(page, ids[0]).waitFor();
  expect(await order()).toEqual([ids[2], ids[0], ids[1]]);

  for (const id of [ids[0], ids[1]]) await row(page, id).getByRole('checkbox').check();
  await page.locator('.task-bulk').getByRole('button', { name: 'Due date' }).click();
  await page.getByRole('menuitem', { name: 'Tomorrow' }).click();
  await page.locator(`[data-period="Tomorrow"] [data-task="${ids[1]}"]`).waitFor();
  expect(sql<string[]>(`SELECT json_agg(DISTINCT "DueDate") FROM "Tasks" WHERE "TaskId" IN (${ids[0]}, ${ids[1]})`)).toEqual([day(1)]);
  await check(page, errors);
  await page.context().close();
}, 90_000);

test('a new task from a page that knows nothing of tasks', async () => {
  const page = await open(browser, 'app-ar', '/account/profile');
  const errors = errorsOf(page);
  /* The place of the key counts, not the letter of an Arabic keyboard. */
  await page.keyboard.press('Alt+KeyN');
  const form = page.locator('dialog[open]');
  await form.waitFor();
  await expect.poll(() => page.evaluate(() => document.activeElement?.id)).toBe('new-task-Title');
  await page.keyboard.press('Enter');
  await form.getByText('اكتب عنوان المهمة.').first().waitFor();
  const title = `من صفحة الحساب ${Date.now()}`;
  await form.locator('#new-task-Title').fill(title);
  await form.getByRole('button', { name: 'حقول أكثر' }).click();
  await check(page, errors);
  await form.locator('#new-task-Title').press('Enter');
  await expect.poll(() => page.locator('dialog[open]').count()).toBe(0);
  await page.locator('.lz-toast', { hasText: 'أُضيفت المهمة' }).waitFor();
  expect(new URL(page.url()).pathname).toBe('/account/profile');
  expect(sql<number>(`SELECT count(*) FROM "Tasks" WHERE "Title" = '${title}'`)).toBe(1);
  await page.context().close();
}, 90_000);

test('a second try after a lost answer adds the task once', async () => {
  const page = await open(browser, 'app-ar', '/tasks/mine');
  const title = `مرة واحدة ${Date.now()}`;
  let isLost = false;
  await page.route('**/Services/Tasks/Task/Create', async route => {
    if (isLost) return route.continue();
    isLost = true;
    await route.fetch();
    return route.abort();
  });
  /* Chromium may send the next request of a page that was already loaded past the route, so the page is loaded after it was set. */
  await page.reload();
  await page.locator('[data-task-new]').click();
  await page.locator('#new-task-Title').fill(title);
  await page.keyboard.press('Enter');
  await page.locator('dialog[open]').getByText('تحقق من الاتصال').first().waitFor();
  await page.keyboard.press('Enter');
  await page.locator('dialog[open] button[type=submit]').click().catch(() => { /* It is closed already. */ });
  await expect.poll(() => page.locator('dialog[open]').count()).toBe(0);
  expect(sql<number>(`SELECT count(*) FROM "Tasks" WHERE "Title" = '${title}'`)).toBe(1);
  await page.context().close();
}, 90_000);

test('whoever only reads finds no way to add or change', async () => {
  const page = await open(browser, 'demo-viewer', '/');
  expect(await page.locator('[data-task-new]').count()).toBe(sql<number>(`SELECT count(DISTINCT 1) FROM "UserPermissions" p JOIN "Users" u USING ("UserId") WHERE u."Username" = 'demo-viewer' AND p."PermissionKey" = 'Tasks:Create' AND p."Granted"`));
  await page.context().close();
}, 60_000);
