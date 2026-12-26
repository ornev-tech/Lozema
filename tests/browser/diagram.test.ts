import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-23: steps and what joins them, for people with a mouse, a finger, a keyboard or a screen reader. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(path.join(ROOT, 'docs/library/dist/site'));
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

/* Playwright's Firefox drops a press when several of its windows are pressed at the same moment, so there one page is used after the other. */
(engine === 'firefox' ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const open = async (name: string, { scene = '', ...options }: Parameters<Browser['newPage']>[0] & { scene?: string } = {}) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const node = (page: Page, name: string) => page.locator(`.lz-diagram-node[title*="${name}"]`);
  const said = (page: Page, text: string) => page.getByText(text).first().waitFor({ state: 'attached' });
  const middle = async (page: Page, name: string) => {
    const { x, y, width, height } = (await node(page, name).boundingBox())!;
    return { x: x + width / 2, y: y + height / 2 };
  };
  const [asked, refuse] = [t('طلب إرجاع', 'Return requested'), t('رفض الطلب', 'Refuse')];
  const forward = lang === 'ar' ? -1 : 1;

  test('the steps go in the direction of reading, and each one says where it leads', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    const [first, last] = [await middle(page, asked), await middle(page, refuse)];
    within((last.x - first.x) * forward).toBeGreaterThan(300);
    within(await node(page, t('هل مضت', 'Within')).locator('.lz-sr').textContent()).toBe(t('يؤدي إلى: لا: فحص المنتج، نعم: رفض الطلب', 'Leads to: Yes: Inspect the product, No: Refuse'));
    within(await page.locator('.lz-diagram-page [tabindex="0"]').count()).toBe(1);
    await page.close();
  });

  test('the arrow keys go from step to step, and Alt moves one', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    await node(page, asked).focus();
    await page.keyboard.press(lang === 'ar' ? 'ArrowLeft' : 'ArrowRight');
    const decision = node(page, t('هل مضت', 'Within'));
    await decision.and(page.locator(':focus')).waitFor();
    const before = (await decision.boundingBox())!;
    await page.keyboard.press('Alt+ArrowDown');
    await page.keyboard.press(lang === 'ar' ? 'Alt+ArrowLeft' : 'Alt+ArrowRight');
    const after = (await decision.boundingBox())!;
    within(after.y - before.y).toBeGreaterThan(3);
    within((after.x - before.x) * forward).toBeGreaterThan(3);
    await decision.and(page.locator(':focus')).waitFor();
    await page.getByRole('button', { name: t('ترتيب تلقائي', 'Arrange'), exact: true }).click();
    within((await decision.boundingBox())!.x).toBeCloseTo(before.x, 0);
    await page.close();
  });

  test('a step is added, named, connected and deleted with the keyboard only', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    await node(page, refuse).focus();
    await page.keyboard.press('Enter');
    await page.getByRole('button', { name: t('إضافة خطوة', 'Add a step') }).focus();
    await page.keyboard.press('Enter');
    /* The field with the name has the focus, and what stands in it is marked. */
    await page.getByRole('textbox', { name: t('اسم الخطوة', 'Name of the step') }).and(page.locator(':focus')).waitFor();
    await page.keyboard.type('X1');
    within(await page.locator('.lz-diagram-node').count()).toBe(6);
    within(await node(page, refuse).locator('.lz-sr').textContent()).toContain('X1');
    await page.getByRole('button', { name: t('وصل بخطوة', 'Connect to') }).focus();
    await page.keyboard.press('Enter');
    await page.keyboard.press('Enter');
    await said(page, t(`وُصلت «X1» بـ «${asked}»`, `“X1” is connected to “${asked}”`));
    await node(page, 'X1').first().focus();
    await page.locator('.lz-diagram-node:focus').press('Delete');
    within(await page.locator('.lz-diagram-node').count()).toBe(5);
    await page.close();
  });

  test('a step is pulled to another place, and a line from its edge to another step', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    const from = await middle(page, refuse);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x - forward * 40, from.y + 80, { steps: 5 });
    await page.mouse.up();
    const to = await middle(page, refuse);
    within(Math.abs(to.x - from.x + forward * 40)).toBeLessThan(6);
    within(Math.abs(to.y - from.y - 80)).toBeLessThan(6);

    const lines = await page.locator('.lz-diagram-head').count();
    await node(page, asked).hover();
    const grip = (await page.locator('.lz-diagram-page li').first().locator('.lz-diagram-grip').boundingBox())!;
    await page.mouse.move(grip.x + grip.width / 2, grip.y + grip.height / 2);
    await page.mouse.down();
    await page.mouse.move(to.x, to.y, { steps: 5 });
    await page.locator('.lz-diagram-new').waitFor({ state: 'attached' });
    await page.mouse.up();
    within(await page.locator('.lz-diagram-head').count()).toBe(lines + 1);
    await page.close();
  });

  test('Escape gives up a pull', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    const from = await middle(page, refuse);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 90, { steps: 4 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    within((await middle(page, refuse)).y).toBeCloseTo(from.y, 0);
    await page.close();
  });

  test('a step let go at once stands where the hand was last, also when that place was not drawn yet', async ({ expect: within }) => {
    const page = await open('FlowDiagram');
    const from = await middle(page, refuse);
    await page.evaluate(({ x, y, by }) => {
      const target = document.elementFromPoint(x, y)!;
      const send = (type: string, dx: number, dy: number) => target.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, isPrimary: true, pointerId: 1, pointerType: 'mouse', button: type === 'pointermove' ? -1 : 0, buttons: type === 'pointerup' ? 0 : 1, clientX: x + dx, clientY: y + dy }));
      send('pointerdown', 0, 0);
      send('pointermove', by / 2, 40);
      send('pointermove', by, 80);
      send('pointerup', by, 80);
    }, { ...from, by: forward * -40 });
    await page.waitForFunction(() => new Promise(done => { requestAnimationFrame(() => requestAnimationFrame(() => done(true))); }));
    const to = await middle(page, refuse);
    within(Math.abs(to.x - from.x + forward * 40)).toBeLessThan(6);
    within(Math.abs(to.y - from.y - 80)).toBeLessThan(6);
    await page.close();
  });

  test('made smaller to fit, a step still follows the mouse', async ({ expect: within }) => {
    const page = await open('FlowDiagram', { viewport: { width: 700, height: 800 } });
    await page.locator('.lz-toolbar').getByRole('button', { name: /100/ }).click();
    await page.getByRole('menuitem', { name: t('ملء المكان', 'Fit the place') }).click();
    within(await page.locator('.lz-diagram-box').evaluate(e => e.scrollWidth - e.clientWidth)).toBeLessThanOrEqual(1);
    const from = await middle(page, refuse);
    await page.mouse.move(from.x, from.y);
    await page.mouse.down();
    await page.mouse.move(from.x, from.y + 60, { steps: 5 });
    await page.mouse.up();
    within(Math.abs((await middle(page, refuse)).y - from.y - 60)).toBeLessThan(8);
    await page.close();
  });

  test('one that is only read has no tools for changing and can be scrolled with the keyboard', async ({ expect: within }) => {
    const page = await open('FlowDiagram', { scene: 'direction=down', viewport: { width: 320, height: 800 } });
    within(await page.getByRole('button', { name: t('إضافة خطوة', 'Add a step') }).count()).toBe(0);
    within(await page.locator('.lz-diagram-box').getAttribute('tabindex')).toBe('0');
    within(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    await page.close();
  });
});
