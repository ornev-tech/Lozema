import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* DS-12 and the rest of DS-08: the examples of the library, used as a person uses them. */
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

const middleOf = async (page: Page, selector: string) => {
  const box = (await page.locator(selector).first().boundingBox())!;
  return { ...box, midX: box.x + box.width / 2, midY: box.y + box.height / 2 };
};

/** The letters have arrived and the parts have measured themselves, so nothing moves away under a press. */
const still = (page: Page) => page.evaluate(async () => {
  await document.fonts.ready;
  await new Promise<void>(done => { requestAnimationFrame(() => requestAnimationFrame(() => done())); });
});

/* Firefox and Safari answer a press before the page has drawn what follows from it. So what a press changes is awaited, and never read at once. */
/* Playwright's Firefox drops a press of the pointer when several of its windows are pressed at the same moment: the page gets no event at all, not even
   the move before it. So there one page is used after the other. Every test and every expected value is the same. */
const oneByOne = engine === 'firefox';
(oneByOne ? describe : describe.concurrent).each(['ar', 'en'] as const)('%s', lang => {
  const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
  const [later, earlier] = lang === 'ar' ? ['ArrowLeft', 'ArrowRight'] : ['ArrowRight', 'ArrowLeft'];
  /* Only the example, without the page of the library around it. */
  const open = async (name: string, options = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await still(page);
    return page;
  };

  test('a rating is chosen with the arrow keys, read as words, and taken back', async ({ expect: within }) => {
    const page = await open('Rating');
    const star = (n: number) => page.getByRole('radio', { name: t(`${n} من 5`, `${n} of 5`), exact: true });
    await within.poll(() => star(4).isChecked()).toBe(true);
    await star(4).focus();
    await page.keyboard.press(later!);
    await within.poll(() => star(5).isChecked()).toBe(true);
    await page.keyboard.press(later!);
    await within.poll(() => star(5).isChecked()).toBe(true);
    await page.keyboard.press(earlier!);
    await page.keyboard.press(earlier!);
    await within.poll(() => star(3).isChecked()).toBe(true);
    await within.poll(() => star(3).evaluate(e => e === document.activeElement)).toBe(true);
    await star(2).click();
    await within.poll(() => page.locator('.lz-rating-star > .lz-rating-on').count()).toBe(2);
    await page.getByRole('button', { name: t('مسح التقييم', 'Clear the rating') }).click();
    await within.poll(() => page.getByRole('radio', { checked: true }).count()).toBe(0);
    /* The average is cut inside its fifth star, on the side where reading ends. */
    const average = page.getByRole('img', { name: t('4.3 من 5', '4.3 of 5') });
    const [whole, full] = [(await average.boundingBox())!, (await average.locator('.lz-rating-on').boundingBox())!];
    expect(full.width / whole.width).toBeCloseTo(0.86, 2);
    expect(Math.abs(lang === 'ar' ? full.x + full.width - whole.x - whole.width : full.x - whole.x)).toBeLessThan(1);
    await page.close();
  });

  test('half stars are entered with keys and with the pointer', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
    await page.goto(`${server.url}/${lang}/stage/Rating.html#language=${lang}&p.half=true`);
    await still(page);
    const score = (n: string) => page.getByRole('radio', { name: t(`${n} من 5`, `${n} of 5`), exact: true });
    await score('4').focus();
    await page.keyboard.press(earlier!);
    await within.poll(() => score('3.5').isChecked()).toBe(true);
    const [star, full] = [await middleOf(page, '.lz-rating-star:nth-child(4) > .lz-icon'), await middleOf(page, '.lz-rating-half')];
    expect(full.width).toBeCloseTo(star.width / 2, 0);
    expect(Math.abs(lang === 'ar' ? full.x + full.width - star.x - star.width : full.x - star.x)).toBeLessThan(1);
    await score('1.5').click();
    await within.poll(() => score('1.5').isChecked()).toBe(true);
    await page.close();
  });

  test('a signature is drawn, undone, cleared, or typed', async ({ expect: within }) => {
    const page = await open('SignaturePad');
    const confirm = page.getByRole('button', { name: t('تأكيد الاستلام', 'Confirm') });
    const pad = page.getByRole('img', { name: t('مساحة التوقيع', 'Signature area') });
    const line = async (dy: number) => {
      const { x, midY, width } = await middleOf(page, '.lz-sign-pad > svg');
      await page.mouse.move(x + width / 4, midY + dy);
      await page.mouse.down();
      await page.mouse.move(x + width / 3, midY + dy - 20, { steps: 4 });
      await page.mouse.move(x + width / 2, midY + dy, { steps: 4 });
      await page.mouse.up();
    };
    await within.poll(() => confirm.isDisabled()).toBe(true);
    await within.poll(() => pad.getAttribute('aria-label')).toContain(t('لا يوجد توقيع', 'No signature'));
    await line(0);
    await line(30);
    await within.poll(() => pad.locator('path').count()).toBe(2);
    await within.poll(() => pad.getAttribute('aria-label')).toContain(t('موقّع', 'Signed'));
    await within.poll(() => confirm.isDisabled()).toBe(false);
    /* The line is under the pen, also when the area became narrower. */
    await page.setViewportSize({ width: 400, height: 900 });
    await still(page);
    await line(-30);
    await within.poll(() => pad.locator('path').count()).toBe(3);
    const { x, width } = await middleOf(page, '.lz-sign-pad > svg');
    const drawn = (await pad.locator('path').last().boundingBox())!;
    expect(Math.abs(drawn.x - x - width / 4)).toBeLessThan(4);
    await page.getByRole('button', { name: t('تراجع عن آخر خط', 'Undo the last line') }).click();
    await within.poll(() => pad.locator('path').count()).toBe(2);
    await page.getByRole('button', { name: t('مسح التوقيع', 'Clear the signature') }).click();
    await within.poll(() => confirm.isDisabled()).toBe(true);
    await page.getByRole('button', { name: t('كتابة', 'Type') }).or(page.getByRole('radio', { name: t('كتابة', 'Type') })).first().click();
    await page.getByRole('textbox').fill('Mona Ali');
    await within.poll(() => confirm.isDisabled()).toBe(false);
    await page.close();
  });

  test('images turn by button, key and small copy, and never by themselves', async ({ expect: within }) => {
    const page = await open('ImageCarousel');
    await page.waitForFunction(() => [...document.images].slice(0, 1).every(image => image.naturalWidth > 0));
    const [next, previous] = [page.getByRole('button', { name: t('الصورة التالية', 'Next image') }), page.getByRole('button', { name: t('الصورة السابقة', 'Previous image') })];
    const inView = () => page.evaluate(() => {
      const box = document.querySelector('.lz-carousel-view')!.getBoundingClientRect();
      return [...document.querySelectorAll('.lz-carousel-track > li')].findIndex(e => Math.abs(e.getBoundingClientRect().left - box.left) < 3);
    });
    const place = page.locator('.lz-carousel-bar output');
    await within.poll(() => previous.isDisabled()).toBe(true);
    await within.poll(() => inView()).toBe(0);
    await next.click();
    await within.poll(() => place.textContent()).toBe(t('2 من 3', '2 of 3'));
    await within.poll(() => inView()).toBe(1);
    await next.press(later!);
    await within.poll(() => inView()).toBe(2);
    await within.poll(() => next.isDisabled()).toBe(true);
    await page.locator('.lz-carousel-thumbs button').first().click();
    await within.poll(() => inView()).toBe(0);
    /* What is out of view takes no focus. */
    await within.poll(() => page.locator('.lz-carousel-track > li[inert]').count()).toBe(2);
    await page.locator('.lz-carousel-track button').first().click();
    await page.getByRole('dialog').waitFor();
    await page.close();
  });

  test('a map without a background loads nothing, and its table chooses what the map shows', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 } });
    const asked: string[] = [];
    page.on('request', request => asked.push(new URL(request.url()).origin));
    await page.goto(`${server.url}/${lang}/stage/MapView.html#language=${lang}`);
    await page.locator('.lz-map-region').first().waitFor();
    await still(page);
    expect(new Set(asked)).toEqual(new Set([new URL(server.url).origin]));
    /* All regions are in view, east on the right in both languages. */
    const places = await page.evaluate(() => {
      const box = document.querySelector('.lz-map-box')!.getBoundingClientRect();
      const all = [...document.querySelectorAll('.lz-map-region')].map(e => e.getBoundingClientRect());
      return { inside: all.every(e => e.left >= box.left && e.right <= box.right && e.top >= box.top && e.bottom <= box.bottom), saudi: all[0]!.left, oman: all[2]!.left };
    });
    expect(places.inside).toBe(true);
    expect(places.oman).toBeGreaterThan(places.saudi);
    await page.locator('.lz-map summary').click();
    await page.getByRole('button', { name: t('عُمان', 'Oman') }).click();
    await within.poll(() => page.locator('.lz-map-chosen').count()).toBe(1);
    await within.poll(() => page.locator('.lz-map-foot output').textContent()).toContain('95,000');
    await within.poll(() => page.locator('.lz-map-region:not([data-step])').count()).toBe(1);
    /* The keys move the map, and Home brings all of it back. */
    const start = await middleOf(page, '.lz-map-region');
    await page.locator('.lz-map-plot').focus();
    await page.keyboard.press('ArrowRight');
    await within.poll(async () => (await middleOf(page, '.lz-map-region')).x).toBeCloseTo(start.x - 60, 0);
    await page.keyboard.press('+');
    await within.poll(async () => (await middleOf(page, '.lz-map-region')).width).toBeGreaterThan(start.width * 1.8);
    await page.keyboard.press('Home');
    await within.poll(async () => (await middleOf(page, '.lz-map-region')).width).toBeCloseTo(start.width, 0);
    await page.close();
  });

  test('a missing customer is added from the field, chosen, and the focus comes back', async ({ expect: within }) => {
    const page = await open('LookupCreate');
    const field = page.getByRole('combobox');
    const add = page.getByRole('button', { name: t('إضافة عميل', 'Add customer') });
    const save = page.getByRole('dialog').getByRole('button', { name: t('إضافة', 'Add'), exact: true });
    const name = page.getByRole('dialog').getByRole('textbox');
    await field.fill('Zamzam');
    await add.click();
    await within.poll(() => name.inputValue()).toBe('Zamzam');
    /* Closing without a change asks nothing and changes nothing. */
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await within.poll(() => field.inputValue()).toBe('');
    await add.click();
    await save.click();
    await page.getByText(t('اكتب اسم العميل', 'Enter the name of the customer')).waitFor();
    await name.fill(t('شركة النور', 'Alnoor Company'));
    await save.click();
    await page.getByText(t('يوجد عميل بهذا الاسم', 'A customer has this name already')).waitFor();
    await name.fill('Zamzam Trading');
    await save.click();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.waitForFunction(() => (document.querySelector('[role=combobox]') as HTMLInputElement).value === 'Zamzam Trading');
    await within.poll(() => field.evaluate(e => e === document.activeElement)).toBe(true);
    /* The new record is in the list from now on. */
    await field.click();
    await page.getByRole('option', { name: 'Zamzam Trading', selected: true }).waitFor();
    await page.keyboard.press('Escape');
    /* Without the permission there is nothing to press. */
    await page.evaluate(() => { location.hash += '&p.noPermission=true'; });
    await within.poll(() => add.count()).toBe(0);
    await page.close();
  });

  test('bars are as long as their values, start where reading starts, and open their category', async ({ expect: within }) => {
    const page = await open('BarChart');
    const bars = await page.evaluate(() => [...document.querySelectorAll('.lz-bars-line > svg')].map(svg => {
      const [box, bar] = [svg.getBoundingClientRect(), svg.querySelector('rect')!.getBoundingClientRect()];
      return { share: bar.width / box.width, start: getComputedStyle(svg).direction === 'rtl' ? box.right - bar.right : bar.left - box.left };
    }));
    expect(bars.map(bar => Math.round(bar.share * 42))).toEqual([42, 16, 31, 4, 18, 7, 9, 12]);
    expect(bars.every(bar => Math.abs(bar.start) < 1)).toBe(true);
    await page.getByRole('button', { name: t('تغليف تالف', 'Damaged packaging') }).click();
    await page.locator('output').filter({ hasText: t('تغليف تالف', 'Damaged packaging') }).waitFor();
    /* Hiding a series makes the others use the whole width. */
    await page.locator('.lz-legend button').first().click();
    await within.poll(() => page.locator('.lz-bars-line').count()).toBe(4);
    await page.close();
  });

  test('the parts fit a small phone', async () => {
    for (const name of ['Rating', 'SignaturePad', 'ImageCarousel', 'MapView', 'Footer', 'BarChart', 'LookupCreate']) {
      const page = await open(name, { viewport: { width: 320, height: 700 } });
      expect([name, await page.evaluate(() => document.documentElement.scrollWidth)]).toEqual([name, 320]);
      await page.close();
    }
  });
});

test('the HTML shown for the footer is the markup that the component makes', async () => {
  const page = await browser.newPage();
  await page.goto(`${server.url}/en/Footer.html#language=en`);
  await page.locator('footer.lz-footer').first().waitFor();
  const { shown, made } = await page.evaluate(() => {
    const data = JSON.parse(document.querySelector('script[type="application/json"]')!.textContent!) as { codes: { html: string } };
    const box = document.createElement('div');
    box.innerHTML = data.codes.html;
    const outline = (element: Element): string => `${element.localName}.${element.className}(${[...element.children].map(outline).join()})`;
    return { shown: outline(box.querySelector('footer')!), made: outline(document.querySelector('footer.lz-footer')!) };
  });
  expect(shown).toBe(made);
  await page.close();
});
