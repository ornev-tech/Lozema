import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { call, open, sql } from './app.ts';
import { check } from './check.ts';

/* TM-05: a task over a list and on a page of its own. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser.close(); });

const errorsOf = (page: Page) => { const errors: string[] = []; page.on('pageerror', error => errors.push(error.message)); return errors; };
const add = async (page: Page, Entity: object): Promise<number> => (await call<{ TaskId: number }>(page, 'Tasks/Task/Create', { RequestId: crypto.randomUUID(), Entity })).TaskId;
const stored = (id: number) => sql<{ Title: string; Priority: string; Progress: number; Version: number; Description: string | null }>(`SELECT row_to_json(t) FROM "Tasks" t WHERE "TaskId" = ${id}`);

test('a task opens over the list, is changed and saved, and unsaved work is not lost', async () => {
  const page = await open(browser, 'app-ar', '/tasks/mine');
  const errors = errorsOf(page);
  const id = await add(page, { Title: 'مهمة في اللوحة', AssigneeId: sql<number>(`SELECT "UserId" FROM "Users" WHERE "Username" = 'app-ar'`) });
  await page.reload();
  await page.locator(`[data-task="${id}"] .task-title a`).click();
  const panel = page.locator('dialog[open]').first();
  await panel.locator('#task-Title').waitFor();
  expect(new URL(page.url()).searchParams.get('task')).toBe(String(id));
  await panel.locator('#task-Title').fill('عنوان جديد');
  await panel.locator('#task-Priority').selectOption('high');

  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'متابعة التحرير' }).click();
  expect(await panel.locator('#task-Title').inputValue()).toBe('عنوان جديد');
  await panel.locator('#task-Title').press('Control+KeyS');
  await page.locator('.lz-toast', { hasText: 'حُفظت المهمة' }).waitFor();
  expect(stored(id)).toMatchObject({ Title: 'عنوان جديد', Priority: 'high' });
  await check(page, errors);

  /* The address names the tab, and a link opens it again. */
  await panel.getByRole('tab', { name: 'النشاط' }).click();
  expect(new URL(page.url()).searchParams.get('tab')).toBe('activity');
  await page.reload();
  await panel.locator('[role="tab"][aria-selected="true"]', { hasText: 'النشاط' }).waitFor();

  /* The back button closes it, because it stands in the address. */
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goBack();
  await expect.poll(() => page.locator('dialog[open]').count()).toBe(0);
  await page.locator(`[data-task="${id}"]`, { hasText: 'عنوان جديد' }).waitFor();
  expect(new URL(page.url()).search).toBe('');
  expect(sql<boolean>(`SELECT to_json("SeenAt" IS NOT NULL) FROM "TaskMarks" WHERE "TaskId" = ${id}`)).toBe(true);
  await page.context().close();
}, 90_000);

test('the page of a task: both layouts, description, activity', async () => {
  const page = await open(browser, 'app-en', '/tasks/mine');
  const errors = errorsOf(page);
  const id = await add(page, { Title: 'A page of its own', Description: '<p>Before</p>' });
  await page.goto(`/tasks/${id}`);
  await page.locator('#task-Title').waitFor();
  expect(await page.title()).toContain('A page of its own');
  await page.getByRole('button', { name: 'Edit description' }).click();
  const editor = page.locator('.lz-rich [contenteditable="true"]');
  await editor.click();
  await page.keyboard.press('Control+End');
  await page.keyboard.type(' and after');
  await page.locator('#task-Progress').fill('40');

  /* Another layout keeps what is typed. */
  await page.getByText('Classic', { exact: true }).click();
  expect(await page.locator('#task-Progress').inputValue()).toBe('40');
  await expect.poll(() => editor.textContent()).toContain('and after');
  await page.locator('.lz-savebar').getByRole('button', { name: 'Save' }).click();
  await page.locator('.lz-toast', { hasText: 'Task saved' }).waitFor();
  expect(stored(id)).toMatchObject({ Progress: 40, Description: expect.stringMatching(/^<p( dir="auto")?>Before and after<\/p>$/) });
  await page.locator('#activity', { hasText: 'Created the task' }).waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.getByText('Tabbed', { exact: true }).click();
  await page.getByRole('tab', { name: 'Activity' }).click();
  await page.locator('.host-history', { hasText: 'Progress' }).waitFor();
  expect(new URL(page.url()).hash).toBe('#activity');
  await check(page, errors);
  await page.context().close();
}, 90_000);

test('somebody else saved first: both changes stay', async () => {
  const page = await open(browser, 'app-ar', '/tasks/mine');
  const id = await add(page, { Title: 'مشتركة', Priority: 'low' });
  await page.goto(`/tasks/${id}`);
  await page.locator('#task-Title').fill('عنواني أنا');
  await call(page, 'Tasks/Task/Update', { TaskId: id, Version: stored(id).Version, Entity: { Title: 'عنوان الآخر', Progress: 70 } });
  await page.locator('.lz-savebar button').first().click();
  await page.locator('.lz-callout', { hasText: 'العنوان' }).waitFor();
  expect(await page.locator('#task-Title').inputValue()).toBe('عنواني أنا');
  expect(await page.locator('#task-Progress').inputValue()).toBe('70');
  expect(stored(id).Title).toBe('عنوان الآخر');
  await page.locator('.lz-savebar button').first().click();
  await page.locator('.lz-toast', { hasText: 'حُفظت المهمة' }).waitFor();
  expect(stored(id)).toMatchObject({ Title: 'عنواني أنا', Progress: 70 });
  await page.context().close();
}, 90_000);

test('a private task of somebody else has no page, whoever asks', async () => {
  const page = await open(browser, 'app-ar', '/tasks/mine');
  const id = await add(page, { Title: 'سر' });
  const other = await open(browser, 'app-en', '/');
  const [hidden, missing] = [await other.goto(`/tasks/${id}`), await other.goto('/tasks/999999999')];
  expect([hidden!.status(), missing!.status()]).toEqual([404, 404]);
  await other.goto(`/tasks/mine?task=${id}`);
  await other.locator('dialog[open] .lz-callout').waitFor();
  expect(await other.locator('dialog[open]').textContent()).not.toContain('سر');
  await page.context().close();
  await other.context().close();
}, 60_000);
