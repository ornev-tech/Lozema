import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Browser, Page } from 'playwright';
import { afterAll, beforeAll, describe, test } from 'vitest';
import { modulesOf } from '../../docs/library/site/groups/combined-fields/barcode-picture';
import { engine, launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

/* LZ-ADD-06, 08, 09 and 10: a range of time, a barcode, an address and an amount with its unit. */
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
  /* Only the example, without the page of the library around it. A scene is one state of it, `props` are properties as in the playground. */
  const open = async (name: string, { scene = '', props = {}, ...options }: Parameters<Browser['newPage']>[0] & { scene?: string; props?: Record<string, unknown> } = {}) => {
    const page = await browser.newPage({ viewport: { width: 900, height: 900 }, reducedMotion: 'reduce', ...options });
    const given = Object.entries(props).map(([key, value]) => `&p.${key}=${encodeURIComponent(JSON.stringify(value))}`).join('');
    await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}${scene && `&scene=${scene}`}${given}`);
    await page.locator('[data-stage] > *').first().waitFor();
    await page.evaluate(() => document.fonts.ready);
    return page;
  };
  const alertOf = (page: Page) => page.locator('.lz-field-error');

  test('a range tells its length, over midnight too', async ({ expect: within }) => {
    const page = await open('TimeRangePicker');
    const group = page.getByRole('group', { name: t('ساعات الهدوء', 'Quiet hours') });
    await group.getByText(t('المدة: 9 ساعات، وتنتهي في اليوم التالي.', 'Length: 9 hours, ending on the next day.')).waitFor();
    const to = group.getByRole('combobox', { name: t('إلى', 'To') });
    await to.fill('٢٣:٤٥');
    /* Back to the start of the range. Tab would leave the page, and there the Firefox of the tests tells the field nothing. */
    await to.press('Shift+Tab');
    await group.getByText(t('المدة: ساعة و45 دقيقة.', 'Length: 1 hour and 45 minutes.')).waitFor();
    await within.poll(() => to.inputValue()).toBe('23:45');
    await page.close();
  });

  test('without the next day the order is checked, and a missing part only after leaving', async ({ expect: within }) => {
    const page = await open('TimeRangePicker', { scene: 'error' });
    await alertOf(page).getByText(t('وقت النهاية يجب أن يكون بعد وقت البداية.', 'The end must be later than the start.')).waitFor();
    const [from, to] = [page.getByRole('combobox').nth(0), page.getByRole('combobox').nth(1)];
    within(await to.getAttribute('aria-invalid')).toBe('true');
    await to.fill('18:00');
    await alertOf(page).waitFor({ state: 'detached' });
    await from.fill('');
    within(await alertOf(page).count()).toBe(0);
    await page.evaluate(() => (document.activeElement as HTMLElement).blur());
    await alertOf(page).getByText(t('اختر وقت البداية.', 'Choose the start.')).waitFor();
    await page.close();
  });

  test('the length may have limits', async () => {
    const page = await open('TimeRangePicker', { props: { longest: 480 } });
    await alertOf(page).getByText(t('أكبر مدة: 8 ساعات.', 'The most is 8 hours.')).waitFor();
    await page.close();
  });

  test('another unit keeps the amount', async ({ expect: within }) => {
    const page = await open('QuantityInput');
    const [number, unit] = [page.getByRole('textbox', { name: t('وزن الطرد', 'Weight of the parcel') }), page.getByRole('combobox', { name: t('الوحدة', 'Unit') })];
    await unit.selectOption('g');
    await within.poll(() => number.inputValue()).toBe('1,500');
    await unit.selectOption('t');
    await within.poll(() => number.inputValue()).toBe('0.0015');
    await unit.selectOption('kg');
    await within.poll(() => number.inputValue()).toBe('1.5');
    await page.close();
  });

  test('or keeps the number, and limits follow the unit', async ({ expect: within }) => {
    const page = await open('QuantityInput', { props: { convert: false } });
    await page.getByRole('combobox').selectOption('g');
    await within.poll(() => page.getByRole('textbox').inputValue()).toBe('1.5');
    const heavy = await open('QuantityInput', { scene: 'error' });
    await alertOf(heavy).getByText('30').waitFor();
    await heavy.getByRole('combobox').selectOption('g');
    await alertOf(heavy).getByText(/30,000/).waitFor();
    await Promise.all([page.close(), heavy.close()]);
  });

  test('a scanner that types ends with Enter, and the form is not sent', async ({ expect: within }) => {
    const page = await open('BarcodeInput');
    await page.evaluate(() => {
      const [stage, form] = [document.querySelector('[data-stage]')!, document.createElement('form')];
      stage.before(form);
      form.append(stage);
      form.addEventListener('submit', event => { event.preventDefault(); document.documentElement.dataset['sent'] = 'yes'; });
    });
    const field = page.getByRole('textbox', { name: t('باركود المنتج', 'Barcode of the product') });
    await field.fill('');
    await page.keyboard.type('96385074');
    await page.keyboard.press('Enter');
    within(await page.evaluate(() => document.documentElement.dataset['sent'])).toBeUndefined();
    /* The next scan replaces it. */
    await page.keyboard.type('2001234567893');
    await page.keyboard.press('Enter');
    within(await field.inputValue()).toBe('2001234567893');
    within(await alertOf(page).count()).toBe(0);
    await field.fill('2001234567890');
    await field.press('Tab');
    await alertOf(page).getByText(t('رقم التحقق الأخير لا يطابق', 'The last digit does not match')).waitFor();
    await field.fill('123');
    await field.press('Tab');
    await alertOf(page).getByText(t('المطلوب: 8 أو 12 أو 13 أو 14 رقمًا.', 'Needed: 8 or 12 or 13 or 14 digits.')).waitFor();
    await page.close();
  });

  test('the camera reads the code, closes and gives the focus back', async ({ expect: within }) => {
    const page = await open('BarcodeInput', { scene: 'scanned' });
    const field = page.getByRole('textbox', { name: t('باركود المنتج', 'Barcode of the product') });
    /* The WebKit of the tests never plays a film that a page draws (library.test.ts). There the window is opened and closed by hand. */
    if (engine === 'webkit') {
      await page.locator('.lz-scanner[data-state=asking]').waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'detached' });
      within(await field.inputValue()).toBe('');
      await page.close();
      return;
    }
    await page.locator('input[value="2001234567893"]').waitFor();
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    within(await field.inputValue()).toBe('2001234567893');
    await page.close();
  });

  test('without permission it says what to do', async () => {
    const page = await open('BarcodeInput', { scene: 'denied' });
    await page.getByRole('dialog').getByText(t('لا إذن لاستخدام الكاميرا', 'No permission to use the camera')).waitFor();
    await page.keyboard.press('Escape');
    await page.getByRole('dialog').waitFor({ state: 'detached' });
    await page.close();
  });

  test('an address asks for the parts of its country', async ({ expect: within }) => {
    const page = await open('AddressEditor');
    const field = (name: string) => page.getByRole('textbox', { name });
    within(await field(t('رقم المبنى', 'Building number')).inputValue()).toBe('2929');
    const country = page.getByRole('combobox', { name: t('الدولة', 'Country') });
    await country.fill(t('مصر', 'Egypt'));
    await country.press('Enter');
    await page.getByRole('combobox', { name: t('المحافظة', 'Governorate') }).selectOption('EG-GZ');
    within(await field(t('الشارع', 'Street')).inputValue()).toBe(t('شارع العليا', 'Olaya Street'));
    within(await field(t('الرقم الفرعي', 'Secondary number')).count()).toBe(0);
    await field(t('الرمز البريدي', 'Postal code')).fill('123');
    await field(t('الرمز البريدي', 'Postal code')).press('Tab');
    await alertOf(page).getByText(t('المطلوب 5 أو 7 أرقام.', 'Needed: 5 or 7 digits.')).waitFor();
    await field(t('الرمز البريدي', 'Postal code')).fill('١١٧٦٥');
    await field(t('الرمز البريدي', 'Postal code')).press('Tab');
    await within.poll(() => field(t('الرمز البريدي', 'Postal code')).inputValue()).toBe('11765');
    await page.close();
  });

  test('every problem shows after Save, and one that is only read stands in lines', async ({ expect: within }) => {
    const wrong = await open('AddressEditor', { scene: 'error' });
    within(await alertOf(wrong).count()).toBe(5);
    const read = await open('AddressEditor', { scene: 'read-only' });
    within(await read.locator('address > bdi').allTextContents()).toEqual(lang === 'ar' ? ['14 شارع مكرم عبيد', 'الدور 3، الشقة 12', 'مدينة نصر', 'القاهرة', 'بجوار الصيدلية', 'مصر'] : ['14 Makram Ebeid Street', 'Floor 3, Apartment 12', 'Nasr City', 'Cairo', 'Beside the pharmacy', 'Egypt']);
    await Promise.all([wrong.close(), read.close()]);
  });
});

/* A film in place of the camera, through the same door as a real one. Only Chromium takes a film. */
test.runIf(engine === 'chromium')('the camera of the device reads a barcode that is held up to it', async ({ expect: within }) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'camera-'));
  const film = path.join(folder, 'barcode.y4m');
  const [width, height] = [640, 480];
  const modules = modulesOf('2001234567893');
  const light = Buffer.alloc(width * height, 200);
  for (let y = 120; y < 360; y++) for (let x = 0; x < 95 * 4; x++) if (modules[Math.floor(x / 4)] === '1') light[y * width + 130 + x] = 40;
  const frame = Buffer.concat([Buffer.from('FRAME\n'), light, Buffer.alloc((width * height) / 2, 128)]);
  fs.writeFileSync(film, Buffer.concat([Buffer.from(`YUV4MPEG2 W${width} H${height} F10:1 Ip A1:1 C420\n`), ...Array.from({ length: 10 }, () => frame)]));
  const own = await launch({ args: ['--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', `--use-file-for-fake-video-capture=${film}`] });
  const page = await own.newPage();
  await page.goto(`${server.url}/en/stage/BarcodeInput.html#language=en`);
  const field = page.getByRole('textbox', { name: 'Barcode of the product' });
  await field.fill('');
  await page.getByRole('button', { name: 'Read with the camera' }).click();
  await page.getByRole('dialog').waitFor();
  await page.getByRole('dialog').waitFor({ state: 'detached' });
  within(await field.inputValue()).toBe('2001234567893');
  await own.close();
  fs.rmSync(folder, { recursive: true });
});
