import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* CX-10: marks on records, the flag and star of a person, and the states of a module. */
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
  const open = async (part: string, scene = '') => {
    const page = await browser.newPage({ viewport: { width: 1100, height: 800 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/${part}.html#language=${lang}${scene && `&scene=${scene}`}`);
    await page.locator('.lz-mark, .lz-mark-toggle, .lz-badge').first().waitFor();
    return page;
  };
  const star = (page: Page) => page.getByRole('button', { name: t('مفضل', 'Favorite'), exact: true });
  const flag = (page: Page) => page.getByRole('button', { name: t('علامة متابعة', 'Flag'), exact: true });

  test('each mark has a shape of its own and words, and the person when known', async ({ expect: within }) => {
    const page = await open('RecordMark');
    const marks = page.locator('.lz-mark');
    within(await marks.allTextContents()).toEqual([t('مسودة', 'Draft'), t('يعمل عليه الآن: سارة أحمد', 'Locked by Sara Ahmed'), t('فيه تغييرات لم تُحفظ', 'Unsaved changes'), t('معلَّم للمتابعة', 'Flagged'), t('مفضل', 'Favorite')]);
    within(new Set(await marks.locator('path').evaluateAll(all => all.map(one => one.getAttribute('d')))).size).toBe(5);
    /* A name in other letters does not turn the sentence around. */
    within(await marks.nth(1).locator('bdi').textContent()).toBe(t('سارة أحمد', 'Sara Ahmed'));
    await page.close();
    const nameless = await open('RecordMark', 'nameless');
    within(await nameless.locator('.lz-mark').allTextContents()).toEqual([t('مقفل', 'Locked')]);
    await nameless.close();
  });

  test('a quiet mark keeps its words', async ({ expect: within }) => {
    const page = await open('RecordMark', 'quiet');
    const mark = page.locator('.lz-mark-locked');
    const words = t('يعمل عليه الآن: سارة أحمد', 'Locked by Sara Ahmed');
    within(await mark.getAttribute('title')).toBe(words);
    within(await mark.locator('.lz-sr').textContent()).toBe(words);
    await page.close();
  });

  test('the same mark stands in a page header, a card, a list and the record picker', async ({ expect: within }) => {
    const page = await open('RecordMark', 'places');
    const drawing = (place: string) => page.locator(`${place} .lz-mark-locked path`).getAttribute('d');
    const inHeader = await drawing('h1');
    within(inHeader).toBeTruthy();
    within(await drawing('.lz-card')).toBe(inHeader);
    within(await drawing('table')).toBe(inHeader);
    await page.close();
    const picker = await open('RecordMark', 'picker');
    within(await picker.locator('dialog[open] .lz-mark-locked path').getAttribute('d')).toBe(inHeader);
    await picker.close();
  });

  test('the button changes at once, and a second press waits for the first', async ({ expect: within }) => {
    const page = await open('MarkToggle');
    within(await star(page).getAttribute('aria-pressed')).toBe('true');
    within(await flag(page).getAttribute('aria-pressed')).toBe('false');
    /* On and off differ by more than the color. */
    const filled = (one: ReturnType<typeof star>) => one.locator('.lz-icon').evaluate(icon => getComputedStyle(icon).fill !== 'none');
    within([await filled(star(page)), await filled(flag(page))]).toEqual([true, false]);
    const states = await flag(page).evaluate(async button => {
      const seen: (string | null)[] = [];
      new MutationObserver(() => seen.push(button.getAttribute('aria-pressed'))).observe(button, { attributeFilter: ['aria-pressed'] });
      (button as HTMLButtonElement).click();
      (button as HTMLButtonElement).click();
      await new Promise(done => setTimeout(done, 100));
      const atOnce = button.getAttribute('aria-pressed');
      await new Promise(done => setTimeout(done, 600));
      return [atOnce, button.getAttribute('aria-pressed'), seen.length];
    });
    within(states).toEqual(['true', 'true', 1]);
    await flag(page).press('Space');
    await page.locator('.lz-mark-toggle-flag[aria-pressed="false"]').waitFor();
    await page.close();
  });

  test('a mark that was not kept goes back and says why', async ({ expect: within }) => {
    const page = await open('MarkToggle', 'failed');
    const why = t('انقطع الاتصال. لم تُحفظ العلامة.', 'The connection was lost. The mark was not kept.');
    await page.locator('.lz-tip', { hasText: why }).waitFor();
    within(await star(page).getAttribute('aria-pressed')).toBe('false');
    /* Read out a moment later, so that the same words are read again too. */
    await page.locator('[aria-live], output').filter({ hasText: why }).first().waitFor({ state: 'attached' });
    await page.close();
  });

  test('in a list each button names its record', async () => {
    const page = await open('MarkToggle', 'small');
    const chair = page.getByRole('button', { name: t('مفضل: كرسي مكتب', 'Favorite: Office chair'), exact: true });
    await chair.click();
    await page.locator('.lz-mark-toggle[aria-pressed="true"]').nth(1).waitFor();
    await page.close();
  });

  test('the states of a module: one name, icon and order for the mark and the choice', async ({ expect: within }) => {
    const page = await open('StatusMark');
    const names = [t('جديد', 'New'), t('بانتظار الاعتماد', 'Waiting for approval'), t('معتمد', 'Approved'), t('مغلق', 'Closed')];
    within((await page.locator('option').allTextContents()).map(text => text.trim())).toEqual(names);
    await page.getByRole('combobox').selectOption(names[2]!);
    await page.locator('.lz-badge-success', { hasText: names[2]! }).waitFor();
    within(await page.locator('.lz-badge .lz-icon').count()).toBe(1);
    await page.close();
    const unknown = await open('StatusMark', 'unknown');
    within(await unknown.locator('.lz-badge').textContent()).toBe('archived');
    await unknown.close();
  });
});
