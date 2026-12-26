import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* The grid pages of the component library: the real grid on a server that is played in the page and on data of the page itself (DS-07.7). */
let browser: Browser;
let server: Awaited<ReturnType<typeof serve>>;
beforeAll(async () => {
  [browser, server] = await Promise.all([launch(), serve(path.join(ROOT, 'docs/library/dist/site'))]);
});
afterAll(async () => {
  await browser?.close();
  server?.close();
});

type Lang = 'ar' | 'en';
const both = describe.concurrent.each(['ar', 'en'] as const);
const wordsOf = (lang: Lang) => (ar: string, en: string) => (lang === 'ar' ? ar : en);
/** The playground of a page alone in a window, with the values of its controls. `early` runs in the page before anything else. */
async function open(lang: Lang, name: string, values: Record<string, string | boolean> = {}, early?: () => void, more = ''): Promise<{ page: Page; problems: string[] }> {
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  if (early) await page.addInitScript(early);
  const problems: string[] = [];
  page.on('pageerror', error => problems.push(error.message));
  const controls = Object.entries(values).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
  await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${more}${controls}`);
  return { page, problems };
}
const row = '.slick-row[role] .slick-cell';

both('the list of orders, %s', lang => {
  const t = wordsOf(lang);
  const code = (page: Page, at: number) => page.locator('.slick-row[role]').filter({ hasText: /LZ-/ }).nth(at);

  test('asks the played server for a page, a search, a status and an order', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'DataGrid');
    await page.locator(row).first().waitFor();
    is(await code(page, 0).innerText()).toContain('LZ-10200');
    is(await page.locator('.slick-pg-stat').innerText()).toBe(t('السجلات من 1 إلى 100 من 200', 'Records 1-100 of 200'));
    const total = async (at: number) => Number((await code(page, at).innerText()).match(/([\d,]+\.\d\d)/)![1]!.replace(',', ''));
    await page.locator('.slick-header-column[data-id="total"]').click();
    await page.locator('.slick-header-column[data-id="total"] .slick-sort-indicator-asc').waitFor();
    await page.locator('.slick-header-column[data-id="total"]').click();
    await is.poll(async () => (await total(0)) >= (await total(1)) && (await total(0)) > 4000).toBe(true);
    await page.locator('.slick-header-column[data-id="code"]').click();
    await page.locator('.slick-header-column[data-id="code"]').click();
    await is.poll(() => code(page, 0).innerText()).toContain('LZ-10200');
    await page.getByRole('button', { name: t('الصفحة التالية', 'Next page') }).click();
    await is.poll(() => code(page, 0).innerText()).toContain('LZ-10100');
    await page.getByRole('searchbox').fill('LZ-10042');
    await is.poll(() => page.locator('.slick-pg-stat').innerText()).toBe(t('السجلات من 1 إلى 1 من 1', 'Records 1-1 of 1'));
    is(await page.locator('.slick-footerrow-column strong:visible').innerText()).toMatch(/\d/);
    await page.getByRole('searchbox').fill('nobody');
    await page.getByRole('heading', { name: t('لا توجد نتائج', 'No results') }).waitFor();
    is(await page.locator('.s-DataGrid').isVisible()).toBe(false);
    await page.getByRole('button', { name: t('مسح البحث', 'Clear the search') }).click();
    await page.locator(row).first().waitFor();
    is(problems).toEqual([]);
    await page.close();
  });

  test('can be pressed after a question was taken back for a newer one', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'DataGrid');
    await page.locator(row).first().waitFor();
    await page.locator('.slick-header-column[data-id="total"]').evaluate((head: HTMLElement) => { head.click(); head.click(); });
    await page.locator('.slick-header-column[data-id="total"] .slick-sort-indicator-desc').waitFor();
    await is.poll(() => page.locator('.blockOverlay').count()).toBe(0);
    await page.locator('.slick-row[role] [aria-expanded="false"]').first().click({ timeout: 5000 });
    is(problems).toEqual([]);
    await page.close();
  });

  test('sorts, searches and pages 100,000 orders of its own without a server', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'DataGrid', { data: 'local', rows: '100000' });
    const asked: string[] = [];
    page.on('request', request => { if (request.url().includes('/Library/')) asked.push(request.url()); });
    await page.locator(row).first().waitFor();
    is(await page.locator('.slick-row').count()).toBeLessThan(60);
    await page.getByRole('searchbox').fill('LZ-100421');
    /* That it comes, not how fast: on a full machine Safari's engine needed more than 10 seconds. The speed has limits of its own in tests/budgets/grid-limits.mjs. */
    await is.poll(() => page.locator('.slick-row[role]').count(), { timeout: 30_000 }).toBeLessThan(15);
    is(await code(page, 0).innerText()).toContain('LZ-100421');
    is(asked).toEqual([]);
    is(problems).toEqual([]);
    await page.close();
  });

  test('says that it could not be loaded and never that it is empty', async ({ expect: is }) => {
    const { page } = await open(lang, 'DataGrid', { state: 'error' });
    const again = page.locator('.lz-grid-problem').getByRole('button', { name: t('إعادة المحاولة', 'Try again') });
    await again.waitFor();
    is(await page.locator('.lz-empty').count()).toBe(0);
    await again.click();
    await page.locator(row).first().waitFor();
    await again.waitFor({ state: 'hidden' });
    await page.close();
  });

  test('is loaded with one press after a failure, also when it was sorted before the first answer', async ({ expect: is }) => {
    /* The first answer takes a quarter of a second. The page itself sorts in that time, because a test outside of it can come too late. */
    const { page } = await open(lang, 'DataGrid', { state: 'error' }, () => {
      const watch = new MutationObserver(() => {
        const [problem, head] = ['.lz-grid-problem', '.slick-header-column[data-id="total"]'].map(one => document.querySelector<HTMLElement>(one));
        if (!problem || !head) return;
        watch.disconnect();
        document.documentElement.dataset['sorted'] = problem.hidden ? 'early' : 'late';
        head.click();
      });
      watch.observe(document, { childList: true, subtree: true });
    });
    await page.locator('html[data-sorted]').waitFor();
    is(await page.locator('html').getAttribute('data-sorted')).toBe('early');
    await page.locator('.lz-grid-problem').getByRole('button').click();
    await page.locator(row).first().waitFor({ timeout: 10_000 });
    is(await page.locator('.lz-grid-problem').isVisible()).toBe(false);
    await page.close();
  });

  test('is exported, arranged and shown as cards from the bar above it', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'DataGrid');
    await page.locator(row).first().waitFor();
    await page.getByRole('radio', { name: t('بطاقات', 'Cards') }).check({ force: true });
    await page.locator('.lz-row-cards').first().waitFor();
    await page.getByRole('radio', { name: t('جدول', 'Table') }).check({ force: true });
    await page.getByRole('button', { name: t('تصدير', 'Export') }).click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    is(problems).toEqual([]);
    await page.close();
  });

  test('chooses rows, changes them on the server and names the refused one', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'GridSelection');
    await page.locator(row).first().waitFor();
    for (const at of [0, 1, 2]) await page.locator('.slick-row[role] .slick-cell').filter({ has: page.locator('.select-item') }).nth(at).click();
    await page.getByRole('button', { name: t('شحن', 'Ship'), exact: true }).first().click();
    await page.getByText(t(/شُحن \d طلبًا/ as never, /\d orders shipped/ as never)).first().waitFor();
    is(problems).toEqual([]);
    await page.close();
  });

  test('opens a row and adds up the groups', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'DataGrid', { groups: true });
    await page.locator('.lz-group-total').first().waitFor();
    is(await page.locator('.slick-group').first().innerText()).toMatch(/\d/);
    await page.locator('.slick-row[role] [aria-expanded="false"]').first().click();
    await page.locator('.slick-row[role] [aria-expanded="true"]').first().waitFor();
    is(problems).toEqual([]);
    await page.close();
  });

  test('loads more orders while the rows are scrolled', async ({ expect: is }) => {
    const { page, problems } = await open(lang, 'LongGrid');
    await page.locator(row).first().waitFor();
    const height = () => page.locator('.grid-canvas').evaluateAll(all => Math.max(...all.map(one => (one as HTMLElement).offsetHeight)));
    const before = await height();
    await page.locator('.slick-viewport.sg-main.sg-body').evaluate(one => { one.scrollTop = one.scrollHeight; });
    await is.poll(height).toBeGreaterThan(before);
    is(problems).toEqual([]);
    await page.close();
  });
});

describe('Arabic digits', () => {
  test('are shown by the cells, the totals and the pager, which still reads what is typed in either digits', async ({ expect: is }) => {
    const { page, problems } = await open('ar', 'DataGrid', {}, undefined, '&digits=arab');
    await page.locator(row).first().waitFor();
    await is.poll(() => page.locator('.slick-pg-stat').innerText()).toBe('السجلات من ١ إلى ١٠٠ من ٢٠٠');
    is(await page.locator('.slick-row[role]').first().innerText()).toMatch(/٤٥٫٠٠/);
    is(await page.locator('.slick-footerrow-column strong:visible').innerText()).toContain('٥٧٨٬٢٢٥٫٠٠');
    await page.locator('.slick-pg-current').fill('٢');
    await page.locator('.slick-pg-current').press('Enter');
    await is.poll(() => page.locator('.slick-pg-stat').innerText()).toBe('السجلات من ١٠١ إلى ٢٠٠ من ٢٠٠');
    is(problems).toEqual([]);
    await page.close();
  });
  test('are shown by a list that loads while scrolling, and never in English', async ({ expect: is }) => {
    const { page } = await open('ar', 'LongGrid', {}, undefined, '&digits=arab');
    await is.poll(() => page.locator('.lz-grid-more').innerText()).toBe('المعروض ٢٠٠ من ١٠٠٬٠٠٠');
    await page.close();
    const { page: english } = await open('en', 'DataGrid', {}, undefined, '&digits=arab');
    await english.locator(row).first().waitFor();
    is(await english.locator('body').innerText()).not.toMatch(/[٠-٩]/);
    await english.close();
  });
});
