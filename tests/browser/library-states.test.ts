import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* DS-08 and DS-11: what the properties do that the comparison with other systems asked for. library.test.ts only looks whether the states can be seen. */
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

describe.concurrent.each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  /* One state of a component alone, without the steps that the page would take. */
  const open = async (name: string, scene: string) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}&scene=${scene}`);
    await page.locator('[data-stage] > *').first().waitFor();
    return page;
  };
  const file = (name: string) => ({ name, mimeType: 'image/jpeg', buffer: Buffer.from('picture') });

  test('a button with an address is a real link, and a wide one takes the whole line', async () => {
    const page = await open('Button', 'linked');
    const link = page.getByRole('link', { name: t('كل الطلبات', 'All orders') });
    /* The library keeps its examples from leading away, so the address is read and not followed. */
    expect(await link.getAttribute('href')).toBe('#orders');
    expect(await link.getAttribute('role')).toBeNull();
    const [wide, around] = await page.getByRole('button', { name: t('تسجيل الدخول', 'Sign in') }).evaluate(e => [e.getBoundingClientRect().width, e.parentElement!.clientWidth - 2 * Number.parseFloat(getComputedStyle(e.parentElement!).paddingInlineStart)]);
    expect(wide).toBe(around);
    await page.close();
  });

  test('the clear button empties the field, tells the page and leaves the focus in the field', async () => {
    const page = await open('TextInput', 'clearable');
    const field = page.getByRole('textbox');
    expect(await field.inputValue()).not.toBe('');
    await page.getByRole('button', { name: t('مسح', 'Clear') }).click();
    expect(await field.inputValue()).toBe('');
    expect(await field.evaluate(e => e === document.activeElement)).toBe(true);
    /* An empty field has nothing to clear. */
    expect(await page.locator('.lz-clear').isVisible()).toBe(false);
    await page.keyboard.type('Haly');
    expect(await page.locator('.lz-clear').isVisible()).toBe(true);
    await page.close();
  });

  test('a button that is off with a reason is reached by the keyboard, says why, and does nothing', async () => {
    const page = await open('Button', 'off-with-reason');
    const button = page.locator('#root button, button.lz-btn-main').first();
    await button.evaluate(e => {
      const form = document.createElement('form');
      e.parentElement!.append(form);
      form.append(e);
      (e as HTMLButtonElement).type = 'submit';
      form.addEventListener('submit', event => { event.preventDefault(); form.dataset.sent = 'yes'; });
    });
    await page.mouse.move(0, 0);
    await page.keyboard.press('Tab');
    expect(await button.evaluate(e => e === document.activeElement)).toBe(true);
    await page.getByRole('tooltip').waitFor();
    expect(await button.evaluate(e => document.getElementById(e.getAttribute('aria-describedby') ?? '')?.textContent)).toBe(t('أضف منتجًا واحدًا على الأقل أولًا', 'Add at least one product first'));
    await page.keyboard.press('Enter');
    await button.click({ force: true });
    expect(await page.locator('form').getAttribute('data-sent')).toBe(null);
    await page.close();
  });

  test('the counter keeps what is too long, marks it as an error of the field, and takes the error back', async ({ expect: within }) => {
    const page = await open('LetterCount', 'over');
    const field = page.getByRole('textbox');
    const written = await field.inputValue();
    expect(written.length).toBeGreaterThan(20);
    await within.poll(() => field.getAttribute('aria-invalid')).toBe('true');
    expect(await page.locator('.lz-field-count bdi').textContent()).toBe(`${written.length} / 20`);
    await field.fill('Haly');
    await page.waitForFunction(() => !document.querySelector('.lz-field-error'));
    expect(await field.getAttribute('aria-invalid')).not.toBe('true');
    await page.close();
  });

  test('a warning is read with the field, does not make it wrong, and goes away', async () => {
    const page = await open('Field', 'warning');
    const field = page.getByRole('textbox');
    const read = () => field.evaluate(e => (e.getAttribute('aria-describedby') ?? '').split(' ').map(id => document.getElementById(id)?.textContent ?? '').join(' '));
    expect(await read()).toContain(t('أقل من التكلفة', 'Below the cost'));
    expect(await field.getAttribute('aria-invalid')).not.toBe('true');
    await field.fill('140');
    await field.press('Tab');
    expect(await page.locator('.lz-field-warning').count()).toBe(0);
    await page.close();
  });

  test('takes no more files than allowed, says why, and takes another one after one was removed', async () => {
    const page = await open('FileUpload', 'refused');
    const states = page.locator('.lz-files > li');
    const refused = page.locator('.lz-files .lz-field-error');
    /* The page adds three files by itself. */
    await refused.waitFor();
    expect([await states.count(), await refused.count()]).toEqual([3, 1]);
    expect(await refused.textContent()).toContain('2');
    await states.first().getByRole('button', { name: new RegExp(t('إزالة', 'Remove')) }).click();
    await page.locator('input[type=file]').setInputFiles([file('sofa.jpg')]);
    await page.locator('.lz-files > li', { hasText: 'sofa.jpg' }).waitFor();
    expect(await page.locator('.lz-files > li', { hasText: 'sofa.jpg' }).locator('.lz-field-error').count()).toBe(0);
    await page.close();
  });

  test('a list of files shows a picture, downloads and removes', async () => {
    const page = await open('FileList', 'all');
    const list = page.getByRole('list', { name: t('مرفقات الطلب', 'Files of the order') });
    expect(await list.getByRole('link').first().getAttribute('href')).toBe('#invoice');
    await list.getByRole('button', { name: 'chair-front.jpg', exact: true }).click();
    await page.getByRole('dialog').waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'hidden' });
    await list.getByRole('button', { name: new RegExp(`^${t('إزالة', 'Remove')}`) }).first().click();
    await page.waitForFunction(() => document.querySelectorAll('[data-stage] ul > li').length === 1);
    await page.close();
  });

  test('a section loads its content when it opens, and only then', async () => {
    const page = await open('Accordion', 'loaded');
    /* The page opens the second section by itself. */
    await page.getByText('11077').waitFor();
    const summary = page.locator('details:last-child summary');
    await summary.click();
    expect(await page.getByText('11077').isVisible()).toBe(false);
    await summary.click();
    expect(await page.getByText('11077').isVisible()).toBe(true);
    await page.close();
  });

  test('a list asks for more items and drops the button when all are there', async () => {
    const page = await open('ItemList', 'more');
    await page.getByRole('listitem').nth(3).waitFor();
    expect(await page.getByRole('button', { name: t('عرض المزيد', 'Show more') }).count()).toBe(0);
    await page.close();
  });

  test('a status on a picture is said in words, once, and stands in words beside a person', async () => {
    const page = await open('Avatar', 'status');
    const online = t('متصل', 'Online');
    const all = await page.locator('.lib-row').innerText();
    /* Once under the name, and once only read out, for the picture that stands alone. */
    expect([all.split('\n').filter(line => line === online).length, await page.locator('.lib-row .lz-sr').allTextContents()]).toEqual([1, [`${t('نورة علي', 'Noura Ali')}, ${online}`]]);
    /* The dot lies at the end corner of the round picture. */
    const [dot, picture] = await Promise.all(['.lz-avatar-lg > .lz-dot', '.lz-avatar-lg'].map(async where => (await page.locator(where).boundingBox())!));
    expect(lang === 'ar' ? Math.abs(dot!.x - picture!.x) : Math.abs(dot!.x + dot!.width - picture!.x - picture!.width)).toBeLessThan(3);
    await page.close();
  });

  test('the second password has to be the same, and an empty one never is', async () => {
    const page = await open('PasswordStrength', 'confirm');
    const [first, second] = [page.locator('input').nth(0), page.locator('input').nth(1)];
    const met = page.locator('.lz-rules li').last().and(page.locator('.lz-met'));
    expect([await page.locator('.lz-rules li').count(), await met.count()]).toEqual([5, 0]);
    await second.fill('abcdefghij1!');
    await met.waitFor();
    await first.fill('');
    await second.fill('');
    await met.waitFor({ state: 'detached' });
    await page.close();
  });

  test('a filled chart keeps the gap of a missing value', async () => {
    const page = await open('LineChart', 'area');
    const areas = page.locator('.lz-chart-area');
    await areas.first().waitFor();
    expect((await areas.evaluateAll(all => all.map(one => one.getAttribute('d')!.match(/Z/g)!.length)))).toEqual([2, 1]);
    await page.close();
  });

  test('a wait with a pause is invisible at first', async () => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    await page.goto(`${server.url}/${lang}/stage/Spinner.html#language=${lang}&scene=delayed`);
    const wait = page.locator('.lz-wait');
    await wait.waitFor({ state: 'attached' });
    /* The style is asked for, because the time of the machine is not known. */
    expect(await wait.evaluate(e => getComputedStyle(e).animationDelay.split(',').at(-1)!.trim())).toBe('1s');
    await page.waitForFunction(() => getComputedStyle(document.querySelector('.lz-wait')!).visibility === 'visible' && getComputedStyle(document.querySelector('.lz-wait')!).opacity === '1');
    await page.close();
  });

  test('a frame takes the values of tokens from the page around it, each message in place of the one before, and never an address', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/Button.html`);
    const inside = page.frameLocator('[aria-labelledby="try"] iframe');
    await inside.getByRole('button').first().waitFor();
    const set = async (values: Record<string, string>) => {
      await page.evaluate(sent => {
        const frame = document.querySelector<HTMLIFrameElement>('[aria-labelledby="try"] iframe')!.contentWindow!;
        frame.postMessage(sent, location.origin);
      }, { 'lozema-library': { kind: 'tokens', values } });
      /* The message is handled in a later turn, which a busy machine may delay. The last value of a message tells that it was taken. */
      await inside.locator(`html[style*="${Object.values(values).at(-1)!}"]`).waitFor({ state: 'attached' });
    };
    const value = (name: string) => inside.locator('html').evaluate((html, wanted) => (html as HTMLElement).style.getPropertyValue(wanted), name);
    await set({ '--lozema-accent': '#138296', '--lozema-radius-md': '0px' });
    expect([await value('--lozema-accent'), await value('--lozema-radius-md')]).toEqual(['#138296', '0px']);
    await set({ '--lozema-accent': 'url(https://example.com/x)', color: 'red', '--lozema-radius-sm': '3px' });
    expect([await value('--lozema-accent'), await value('--lozema-radius-md'), await value('color'), await value('--lozema-radius-sm')]).toEqual(['', '', '', '3px']);
    await page.close();
  });
});
