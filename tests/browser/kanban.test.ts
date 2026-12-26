import type { Browser, Locator, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { openExample } from '../lib/example.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-LST-13: a board for any kind of card. The examples show orders to suppliers, so nothing here knows of tasks. */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  browser = await launch();
  server = await serve(ROOT);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

const words = {
  ar: { on: 'Alt+ArrowLeft', back: 'Alt+ArrowRight', moveTo: 'نقل إلى', sent: 'أُرسلت', check: 'فحص', received: 'استُلمت', down: 'أسفل', up: 'أعلى', lane: 'نقل إلى صف', omar: 'عمر', add: 'إضافة بطاقة إلى مسودة', foldDraft: 'طي مسودة', openDraft: 'فتح مسودة', said: 'انتقلت "أزرار معدنية" إلى أُرسلت، الموضع 2 من 3', full: 'لا يوجد عمود', refused: 'لا يمكن نقل "سحّابات" إلى مسودة', more: 'عرض المزيد (4)', atLimit: 'بلغ العمود حده: 3 من 3', over: 'تجاوز العمود حده: 3 من 2', retry: 'إعادة المحاولة', none: 'لا بطاقات', cell: 'مسودة: 3 بطاقات' },
  en: { on: 'Alt+ArrowRight', back: 'Alt+ArrowLeft', moveTo: 'Move to', sent: 'Sent', check: 'Inspection', received: 'Received', down: 'Down', up: 'Up', lane: 'Move to lane', omar: 'Omar', add: 'Add a card to Draft', foldDraft: 'Fold Draft', openDraft: 'Unfold Draft', said: '"Metal buttons" moved to Sent, position 2 of 3', full: 'There is no column', refused: '"Zippers" cannot move to Draft', more: 'Show more (4)', atLimit: 'The column has reached its limit: 3 of 3', over: 'The column is over its limit: 3 of 2', retry: 'Try again', none: 'No cards', cell: 'Draft: 3 cards' },
} as const;

const cell = (page: Page, column: string, lane = '') => page.locator(`[data-cell][data-column="${column}"][data-lane="${lane}"]`);
const card = (page: Page, id: string) => page.locator(`[data-card="${id}"]`);
const cards = (where: Locator) => where.locator('[data-card]').evaluateAll(all => all.map(one => (one as HTMLElement).dataset['card']));
const focused = (page: Page) => page.evaluate(() => document.activeElement?.closest<HTMLElement>('[data-card]')?.dataset['card']);
const said = (page: Page) => page.evaluate(() => [...document.querySelectorAll('output, [role="alert"]')].map(one => one.textContent).join(' | '));
const moved = (page: Page) => page.locator('[data-moved]').getAttribute('data-moved');
const middle = async (what: Locator) => { const { x, y, width, height } = (await what.boundingBox())!; return { x: x + width / 2, y: y + height / 2 }; };
async function take(page: Page, id: string) {
  const { x, y } = await middle(card(page, id).locator('.lz-num').last());
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 10, y + 10, { steps: 3 });
}

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const w = words[lang];
  const open = (name = 'kanban', options = {}) => openExample(browser, server, name, lang, { viewport: { width: 1280, height: 800 }, ...options });

  test('a card is dragged between two others, and the page hears its neighbours', async ({ expect }) => {
    const page = await open();
    await take(page, 'PO-101');
    const under = (await card(page, 'PO-105').boundingBox())!;
    await page.mouse.move(under.x + under.width / 2, under.y + 4, { steps: 5 });
    expect(await page.locator('.lz-kanban-drop').count()).toBe(1);
    await page.mouse.up();
    await expect.poll(() => cards(cell(page, 'sent'))).toEqual(['PO-104', 'PO-101', 'PO-105']);
    expect(await moved(page)).toBe('PO-101 sent 1 PO-104 PO-105');
    expect(await cards(cell(page, 'draft'))).toEqual(['PO-102', 'PO-103']);
    /* The press at the end of a drag opens nothing. */
    expect(await page.locator('[data-opened]').getAttribute('data-opened')).toBe('');
    expect(await page.locator('.lz-kanban-ghost, .lz-kanban-drop').count()).toBe(0);
    await page.close();
  });

  test('Escape gives a drag up, and a place that takes no card says so', async ({ expect }) => {
    const page = await open();
    await take(page, 'PO-101');
    const { x, y } = await middle(cell(page, 'sent'));
    await page.mouse.move(x, y, { steps: 4 });
    await page.keyboard.press('Escape');
    await page.mouse.up();
    expect([await cards(cell(page, 'draft')), await moved(page)]).toEqual([['PO-101', 'PO-102', 'PO-103'], '']);
    /* What was received stays received. */
    await take(page, 'PO-106');
    await expect.poll(() => cell(page, 'draft').getAttribute('data-closed')).toBe('true');
    const draft = await middle(cell(page, 'draft'));
    await page.mouse.move(draft.x, draft.y, { steps: 4 });
    expect(await page.locator('.lz-kanban-drop').count()).toBe(0);
    await page.mouse.up();
    await expect.poll(() => said(page)).toContain(w.refused);
    expect(await cards(cell(page, 'received'))).toEqual(['PO-106']);
    await page.close();
  });

  test('every move goes with the keys: the focus stays on the card, and its new place is said', async ({ expect }) => {
    const page = await open();
    await card(page, 'PO-102').getByRole('button').last().focus();
    await page.keyboard.press(w.on);
    await expect.poll(() => cards(cell(page, 'sent'))).toEqual(['PO-104', 'PO-102', 'PO-105']);
    expect(await focused(page)).toBe('PO-102');
    await expect.poll(() => said(page)).toContain(w.said);
    await page.keyboard.press('Alt+ArrowDown');
    await expect.poll(() => cards(cell(page, 'sent'))).toEqual(['PO-104', 'PO-105', 'PO-102']);
    /* The end of the column: nothing happens. */
    await page.keyboard.press('Alt+ArrowDown');
    await page.keyboard.press(w.back);
    await expect.poll(() => cards(cell(page, 'draft'))).toEqual(['PO-101', 'PO-103', 'PO-102']);
    expect(await focused(page)).toBe('PO-102');
    await page.keyboard.press(w.back);
    await expect.poll(() => said(page)).toContain(w.full);
    /* Enter opens the card as always. */
    await page.keyboard.press('Enter');
    await expect.poll(() => page.locator('[data-opened]').getAttribute('data-opened')).toBe('PO-102');
    await page.close();
  });

  test('every move goes with the menu, which knows where the card stands now', async ({ expect }) => {
    const page = await open();
    const menu = async (id: string) => { await card(page, id).getByRole('button').first().click(); };
    const item = (name: string) => page.getByRole('menuitem', { name, exact: true });
    await menu('PO-101');
    expect(await page.getByRole('menuitem', { name: w.up }).getAttribute('aria-disabled')).toBe('true');
    await page.getByRole('menuitem', { name: w.down }).click();
    await expect.poll(() => cards(cell(page, 'draft'))).toEqual(['PO-102', 'PO-101', 'PO-103']);
    expect(await focused(page)).toBe('PO-101');
    /* Its neighbour moved it to the top, and its menu says so. */
    await menu('PO-102');
    expect(await page.getByRole('menuitem', { name: w.up }).getAttribute('aria-disabled')).toBe('true');
    await page.getByRole('menuitem', { name: w.down }).click();
    await expect.poll(() => cards(cell(page, 'draft'))).toEqual(['PO-101', 'PO-102', 'PO-103']);
    await menu('PO-103');
    await item(w.moveTo).click();
    await item(w.received).click();
    await expect.poll(() => cards(cell(page, 'received'))).toEqual(['PO-103', 'PO-106']);
    expect(await focused(page)).toBe('PO-103');
    await page.close();
  });

  test('a limit warns, and a strict one takes no more cards', async ({ expect }) => {
    const page = await open();
    await card(page, 'PO-101').getByRole('button').last().focus();
    await page.keyboard.press(w.on);
    await page.getByText(w.atLimit).waitFor({ state: 'attached' });
    await page.keyboard.press(w.on);
    await expect.poll(() => cards(cell(page, 'check'))).toEqual(['PO-101']);
    /* The next column is full, so the card goes past it. */
    await card(page, 'PO-104').getByRole('button').last().focus();
    await page.keyboard.press(w.on);
    await expect.poll(() => cards(cell(page, 'received'))).toEqual(['PO-104', 'PO-106']);
    expect(await cell(page, 'check').getByRole('button').count()).toBe(2);
    await page.close();
  });

  test('a new card stays in the hands of the keyboard, F2 writes a title, and Escape leaves it', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.add }).click();
    await page.keyboard.type('Haly');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await cards(cell(page, 'draft')))[0]).toBe('PO-206');
    await page.keyboard.type('Lozema');
    await page.keyboard.press('Enter');
    await expect.poll(async () => (await cards(cell(page, 'draft'))).length).toBe(5);
    await page.keyboard.press('Escape');
    await expect.poll(() => cell(page, 'draft').locator('input').count()).toBe(0);
    await card(page, 'PO-206').getByRole('button').last().focus();
    await page.keyboard.press('F2');
    await page.keyboard.press('Control+a');
    await page.keyboard.type('Changed $& #');
    await page.keyboard.press('Enter');
    await card(page, 'PO-206').getByText('Changed $& #', { exact: true }).waitFor();
    expect(await focused(page)).toBe('PO-206');
    await page.keyboard.press('F2');
    await page.keyboard.type('Never');
    await page.keyboard.press('Escape');
    await card(page, 'PO-206').getByText('Changed $& #', { exact: true }).waitFor();
    await page.close();
  });

  test('more cards come when they are asked for, and the first new one gets the focus', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.more }).click();
    await expect.poll(async () => (await cards(cell(page, 'received'))).length).toBe(3);
    await expect.poll(() => focused(page)).toBe('PO-93');
    await page.close();
  });

  test('a folded column keeps its cards, takes others, and holds the focus for them', async ({ expect }) => {
    const page = await open();
    await page.getByRole('button', { name: w.foldDraft }).click();
    expect([await cards(cell(page, 'draft')), await cell(page, 'draft').getAttribute('aria-label')]).toEqual([[], w.cell]);
    await card(page, 'PO-104').getByRole('button').last().focus();
    await page.keyboard.press(w.back);
    await expect.poll(() => page.evaluate(() => document.activeElement?.getAttribute('aria-label'))).toBe(w.openDraft);
    await page.keyboard.press('Enter');
    await expect.poll(() => cards(cell(page, 'draft'))).toEqual(['PO-104', 'PO-101', 'PO-102', 'PO-103']);
    await page.close();
  });

  test('lanes are rows: a card changes its lane with the menu and by dragging', async ({ expect }) => {
    const page = await open('kanban-lanes');
    expect([await cards(cell(page, 'draft', 'sara')), await cards(cell(page, 'draft', 'omar'))]).toEqual([['PO-101', 'PO-103'], ['PO-102']]);
    await card(page, 'PO-101').getByRole('button').first().click();
    await page.getByRole('menuitem', { name: w.lane, exact: true }).click();
    await page.getByRole('menuitem', { name: w.omar, exact: true }).click();
    await expect.poll(() => cards(cell(page, 'draft', 'omar'))).toEqual(['PO-101', 'PO-102']);
    await take(page, 'PO-103');
    const { x, y } = await middle(cell(page, 'check', 'omar'));
    await page.mouse.move(x, y, { steps: 6 });
    await page.mouse.up();
    await expect.poll(() => cards(cell(page, 'check', 'omar'))).toEqual(['PO-103']);
    await page.getByRole('button', { name: w.omar, exact: false }).first().click();
    await expect.poll(() => cell(page, 'check', 'omar').count()).toBe(0);
    await page.close();
  });

  test('loading, nothing there, a failure and too many cards each look like what they are', async ({ expect }) => {
    const page = await open('kanban-states');
    const [loading, empty, failed, over] = await page.locator('.lz-kanban').all() as [Locator, Locator, Locator, Locator];
    expect([await loading.getAttribute('aria-busy'), await loading.locator('.lz-bone').count(), await loading.getByText(w.none, { exact: true }).count()]).toEqual(['true', 8, 0]);
    expect([await empty.getByRole('heading').count(), await empty.locator('[data-cell]').count()]).toEqual([5, 0]);
    expect(await failed.getByRole('button', { name: w.retry }).count()).toBe(1);
    await over.getByText(w.over).waitFor({ state: 'attached' });
    await page.close();
  });

  test('a board only to read has no menus and lets nothing be dragged', async ({ expect }) => {
    const page = await open('kanban-fixed');
    expect(await page.locator('[data-card] button').count()).toBe(0);
    await take(page, 'PO-101');
    expect(await page.locator('.lz-kanban-ghost').count()).toBe(0);
    await page.mouse.up();
    await page.close();
  });

  test('on a phone one column fills the screen, and the page itself does not scroll sideways', async ({ expect }) => {
    for (const width of [320, 390, 767]) {
      const page = await open('kanban', { viewport: { width, height: 800 } });
      const size = await page.evaluate(() => ({ page: document.documentElement.scrollWidth, column: document.querySelector('[data-cell]')!.getBoundingClientRect().width }));
      expect(size.page).toBeLessThanOrEqual(width);
      expect(size.column).toBeCloseTo(Math.min(width * 0.8, 320), 0);
      await page.close();
    }
  });
});

test('a finger that moves at once scrolls, and one that rests takes the card', async ({ expect, skip }) => {
  if (browser.browserType().name() !== 'chromium') return skip('Only Chromium can be told to touch and to move.');
  const page = await openExample(browser, server, 'kanban', 'ar', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const finger = await page.context().newCDPSession(page);
  const touch = (type: 'touchStart' | 'touchMove' | 'touchEnd', x = 0, y = 0) => finger.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y }] });
  const from = await middle(card(page, 'PO-103').locator('.lz-num').last());
  await touch('touchStart', from.x, from.y);
  for (let step = 1; step <= 6; step++) await touch('touchMove', from.x + step * 25, from.y);
  await touch('touchEnd');
  await expect.poll(() => page.locator('.lz-kanban').evaluate(board => Math.abs(board.scrollLeft))).toBeGreaterThan(40);
  expect(await moved(page)).toBe('');
  /* The board still rolls for a moment after the finger is gone. */
  await page.locator('.lz-kanban').evaluate(async board => {
    for (let still = 0, last = NaN; still < 10; still = board.scrollLeft === last ? still + 1 : 0) { last = board.scrollLeft; await new Promise(requestAnimationFrame); }
    board.scrollLeft = 0;
  });
  const start = await middle(card(page, 'PO-103').locator('.lz-num').last());
  const end = (await card(page, 'PO-101').boundingBox())!;
  await touch('touchStart', start.x, start.y);
  await page.waitForTimeout(500);
  for (let step = 1; step <= 6; step++) await touch('touchMove', start.x, start.y + ((end.y + 5 - start.y) * step) / 6);
  await touch('touchEnd');
  await expect.poll(() => cards(cell(page, 'draft'))).toEqual(['PO-103', 'PO-101', 'PO-102']);
  await page.close();
  return undefined;
});
