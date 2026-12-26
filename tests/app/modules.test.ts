import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import type { AddressInfo } from 'node:net';
import type { Browser, FrameLocator, Page } from 'playwright';
import { afterAll, beforeAll, expect, inject, test } from 'vitest';
import { engine, launch } from '../lib/browser.mjs';
import { check } from './check.ts';
import { open, sql } from './app.ts';

/* A module from its package to its removal, as an administrator does it, with the published application. One after the other: a module is there for everybody. */
let browser: Browser;
beforeAll(async () => { browser = await launch(); });
afterAll(async () => { await browser?.close(); });

/** A real proxy in front of the application. When the browser itself sends the headers of a proxy, it asks for permission before each request of a closed frame, as no real browser does. */
async function proxy() {
  const { url } = inject('app');
  /* For Firefox and Safari `start.ts` has put a real proxy there already. */
  if (url.startsWith('https:')) return { address: url, close: () => undefined };
  const server = http.createServer((asked, answer) => {
    const on = http.request(url + asked.url!, { method: asked.method!, headers: { ...asked.headers, 'x-forwarded-proto': 'https' } }, got => { answer.writeHead(got.statusCode!, got.headers); got.pipe(answer); });
    on.on('error', () => answer.destroy());
    asked.pipe(on);
  });
  await new Promise<void>(resolve => { server.listen(0, '127.0.0.1', resolve); });
  return { address: `http://127.0.0.1:${(server.address() as AddressInfo).port}`, close: () => { server.closeAllConnections(); server.close(); } };
}

/* A change of a version may wait 30 seconds for the tables of the module. When one takes long, the log says who holds what, because afterwards nobody can see it,
   and when it does not end, what the page and the application said. */
const watched = async (page: Page, change: Promise<unknown>) => {
  const late = setTimeout(() => {
    console.warn('A module takes long. Who waits for whom:', JSON.stringify(sql<unknown>(`SELECT json_agg(json_build_object('pid', pid, 'since', now() - xact_start, 'state', state, 'waits', wait_event, 'behind', pg_blocking_pids(pid), 'query', left(query, 160)))
      FROM pg_stat_activity WHERE datname = current_database() AND xact_start IS NOT NULL AND pid <> pg_backend_pid()`)));
  }, 8_000);
  try {
    await change;
  } catch (error) {
    console.warn('It did not end. The page:', await page.locator('body').innerText(), '\nThe application:', fs.readFileSync(inject('app').log, 'utf8').slice(-6000));
    throw error;
  } finally {
    clearTimeout(late);
  }
};

const listen = (page: Awaited<ReturnType<typeof open>>) => {
  const errors: string[] = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (/Content Security Policy/.test(message.text())) errors.push(message.text()); });
  return errors;
};

const LIST = {
  ar: { all: 'بحث وترتيب', grid: 'الإعلانات', search: 'العنوان أو النص', title: 'العنوان', text: 'النص', save: 'حفظ', saved: 'حُفظ الإعلان', add: 'إعلان جديد', next: 'الصفحة التالية', range: '26–41 من 41', problem: 'اكتب عنوانًا من 1 إلى 120 حرفًا.' },
  en: { all: 'Search and sort', grid: 'Announcements', search: 'Title or text', title: 'Title', text: 'Text', save: 'Save', saved: 'The announcement was saved', add: 'New announcement', next: 'Next page', range: '26–41 of 41', problem: 'Write a title of 1 to 120 characters.' },
};
/* The page of the example that takes the components and the data grid of the application: 40 invented records and `one`, which is there. */
const useList = async (page: Page, inside: Page | FrameLocator, schema: string, language: 'ar' | 'en', one: string) => {
  const w = LIST[language];
  sql(`WITH made AS (INSERT INTO ${schema}.announcements (company_id, title, text, created_by, created_date) SELECT 1, 'خبر ' || lpad(n::text, 2, '0'), 'نص', 'أمل', now() - n * interval '1 day' FROM generate_series(1, 40) n RETURNING 1) SELECT count(*) FROM made`);
  await inside.getByRole('link', { name: w.all }).click();
  const grid = inside.getByRole('table', { name: w.grid });
  const first = grid.locator('.slick-row[data-row="0"] .slick-cell').first();
  await first.getByRole('button', { name: one }).waitFor();
  expect(await grid.locator('.slick-row').count()).toBe(25);
  /* The name of a column stands above its cells, at the start of the line. */
  const [head, cell, box] = await Promise.all([grid.locator('.slick-header-column').first(), first, grid].map(async part => (await part.boundingBox())!));
  expect(Math.abs(head!.x - cell!.x)).toBeLessThan(3);
  expect(language === 'ar' ? box!.x + box!.width - cell!.x - cell!.width : cell!.x - box!.x).toBeLessThan(4);

  /* The server sorts all of them, so the last name comes from another page. */
  const title = grid.getByRole('columnheader', { name: w.title });
  await title.click();
  await expect.poll(() => title.getAttribute('aria-sort')).toBe('ascending');
  expect(await grid.getByText('خبر 40').count()).toBe(0);
  await title.click();
  await grid.getByText('خبر 40').waitFor();
  await inside.getByRole('button', { name: w.next }).click();
  await inside.getByText(w.range).waitFor();
  await inside.getByPlaceholder(w.search).fill('خبر 3');
  await expect.poll(() => grid.locator('.slick-row').count()).toBe(10);

  await grid.getByRole('button', { name: 'خبر 30' }).click();
  await inside.getByLabel(w.title).fill('  ');
  await inside.getByRole('button', { name: w.save }).click();
  await inside.getByText(w.problem).waitFor();
  expect(await inside.getByLabel(w.title).getAttribute('aria-invalid')).toBe('true');
  await inside.getByLabel(w.title).fill('خبر 3 <b>جديد</b>');
  await inside.getByRole('button', { name: w.save }).click();
  await inside.getByText(w.saved).first().waitFor();
  /* It comes back to the same search and order, and shows a text as a text. */
  await grid.getByRole('button', { name: 'خبر 3 <b>جديد</b>' }).waitFor();
  expect(await grid.locator('.slick-row').count()).toBe(10);
  sql(`WITH gone AS (DELETE FROM ${schema}.announcements WHERE created_by = 'أمل' RETURNING 1) SELECT count(*) FROM gone`);
};

test('a package is refused, installed, used in both languages, and removed', async () => {
  const page = await open(browser, 'app-ar', '/modules');
  const errors = listen(page);
  await page.getByText('لا توجد وحدات مثبتة').waitFor();
  await page.setInputFiles('input[type=file]', inject('app').modules.stranger);
  await page.getByText(/الموقّع غير مسجل في إعدادات هذا الخادم/).first().waitFor();
  await page.reload();
  await page.getByText('لا توجد وحدات مثبتة').waitFor();
  await page.setInputFiles('input[type=file]', inject('app').modules.trusted);
  const card = page.getByRole('region', { name: 'الإعلانات', exact: true });
  await card.getByText('كتابة الإعلانات وحذفها').waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });

  await card.getByRole('button', { name: 'تثبيت' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByText('كتابة الإعلانات وحذفها').waitFor();
  /* It runs inside the application, and nobody installs it without agreeing to that. */
  await dialog.getByText(/تعمل داخل التطبيق وتستطيع كل ما يستطيعه/).waitFor();
  await dialog.getByRole('button', { name: 'تثبيت' }).click();
  await dialog.getByText('ضع علامة الموافقة أولًا.').waitFor();
  await dialog.getByLabel('أوافق على ما تصل إليه').check();
  await dialog.getByRole('button', { name: 'تثبيت' }).click();
  await card.getByRole('button', { name: 'تشغيل' }).click();
  await card.getByRole('link', { name: 'فتح' }).click();
  await page.getByRole('heading', { level: 1, name: 'الإعلانات' }).waitFor();
  const menu = page.getByRole('navigation', { name: 'القائمة الرئيسية' });
  expect(await menu.getByRole('link', { name: 'الإعلانات' }).getAttribute('aria-current')).toBe('page');
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });

  await page.getByRole('link', { name: 'إعلان جديد' }).click();
  await page.getByLabel('النص').fill('الدوام حتى الثالثة.');
  await page.getByText('بقي 1981 حرفًا').waitFor();
  /* The browser would stop an empty title itself. This one is stopped by the module. */
  await page.getByLabel('العنوان').fill('   ');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByText('اكتب عنوانًا من 1 إلى 120 حرفًا.').waitFor();
  expect(await page.getByLabel('العنوان').getAttribute('aria-invalid')).toBe('true');
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.getByLabel('العنوان').fill('<img src=x onerror=alert(1)>');
  await page.getByRole('button', { name: 'حفظ' }).click();
  await page.getByRole('heading', { name: '<img src=x onerror=alert(1)>' }).waitFor();

  await useList(page, page, 'mod_example_announcements', 'ar', '<img src=x onerror=alert(1)>');
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  /* The components come from the application, and once: one React for all files of the module. */
  const scripts = await page.evaluate(() => performance.getEntriesByType('resource').map(({ name }) => new URL(name).pathname).filter(name => /react-[A-Z0-9]{8}\.js$/.test(name)));
  expect(new Set(scripts).size).toBe(scripts.length);
  expect(scripts.some(name => name.startsWith('/host/kit/'))).toBe(true);

  /* A newer version: what changed, the update, the refusal to lose anything, and the way back. */
  await page.waitForLoadState();
  await page.goto('/modules');
  await page.setInputFiles('input[type=file]', inject('app').modules.newer);
  await card.getByText('لون لكل إعلان').waitFor();
  await expect.poll(() => card.getByText('الإصدار الأول').count()).toBe(0);
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await card.getByRole('button', { name: 'تحديث إلى 1.1.0' }).click();
  await dialog.getByText('لا يطلب هذا الإصدار شيئًا جديدًا.').waitFor();
  await dialog.getByRole('button', { name: 'تحديث إلى 1.1.0' }).click();
  await watched(page, dialog.waitFor({ state: 'detached' }));
  await card.getByRole('button', { name: 'العودة إلى 1.0.0' }).waitFor();
  expect(sql<string>(`SELECT to_json(string_agg(color, '')) FROM mod_example_announcements.announcements`)).toBe('red');
  sql(`WITH changed AS (UPDATE mod_example_announcements.announcements SET color = 'blue' RETURNING 1) SELECT count(*) FROM changed`);
  await card.getByRole('button', { name: 'العودة إلى 1.0.0' }).click();
  await dialog.getByRole('button', { name: 'العودة إلى 1.0.0' }).click();
  await dialog.getByText(/تُفقد بيانات.*announcements\.color/).waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await dialog.getByRole('button', { name: 'إلغاء' }).click();
  sql(`WITH changed AS (UPDATE mod_example_announcements.announcements SET color = 'red' RETURNING 1) SELECT count(*) FROM changed`);
  await card.getByRole('button', { name: 'العودة إلى 1.0.0' }).click();
  await dialog.getByRole('button', { name: 'العودة إلى 1.0.0' }).click();
  await watched(page, card.getByRole('button', { name: 'تحديث إلى 1.1.0' }).waitFor());
  const history = page.getByRole('table', { name: 'سجل الإصدارات' });
  expect(await history.getByRole('row').count()).toBe(5);
  expect(await history.getByText('فشل ولم يتغير شيء').count()).toBe(1);

  await page.goto('/dashboard');
  await page.getByRole('heading', { name: 'آخر الإعلانات' }).waitFor();
  await check(page, errors);
  await page.context().close();

  const english = await open(browser, 'app-en', '/m/example.announcements');
  const heard = listen(english);
  await english.getByRole('heading', { level: 1, name: 'Announcements' }).waitFor();
  await useList(english, english, 'mod_example_announcements', 'en', '<img src=x onerror=alert(1)>');
  await check(english, heard);
  await english.setViewportSize({ width: 1280, height: 760 });
  await english.goto('/m/example.announcements');
  await english.getByRole('link', { name: 'Edit announcement' }).click();
  await english.getByRole('button', { name: 'Delete' }).click();
  expect(sql<number>('SELECT count(*) FROM mod_example_announcements.announcements')).toBe(1);
  await english.getByRole('button', { name: 'Press again to delete' }).click();
  await english.getByText('There are no announcements.').waitFor();
  await check(english, heard);
  await english.setViewportSize({ width: 1280, height: 760 });

  /* Who has no right of the module does not see it. */
  const viewer = await open(browser, 'demo-viewer', '/');
  expect(await viewer.getByRole('link', { name: 'الإعلانات' }).count()).toBe(0);
  expect((await viewer.goto('/m/example.announcements'))?.status()).toBe(403);
  await viewer.context().close();

  await english.goto('/modules');
  const own = english.getByRole('region', { name: 'Announcements', exact: true });
  await own.getByRole('button', { name: 'Turn off' }).click();
  await own.getByRole('button', { name: 'Remove' }).click();
  await english.getByRole('alertdialog').getByLabel('Delete its data too').check();
  await english.getByRole('alertdialog').getByRole('button', { name: 'Remove and delete data' }).click();
  await english.getByText('No modules are installed').waitFor();
  expect(sql<boolean>(`SELECT to_json(to_regnamespace('mod_example_announcements') IS NULL)`)).toBe(true);
  expect(heard).toEqual([]);
  await english.context().close();
}, 90_000);

test('a module that nobody trusts works in a closed frame and reaches nothing outside it', async () => {
  const front = await proxy();
  const page = await open(browser, 'app-ar', '/modules', { baseURL: front.address, extraHTTPHeaders: {} });
  const errors = listen(page);
  await page.setInputFiles('input[type=file]', inject('app').modules.guest);
  /* The module of the test before has the same name, and is still there when that test failed. */
  const card = page.getByRole('region', { name: 'الإعلانات', exact: true }).filter({ hasText: 'news.example.com' });
  await card.getByText('news.example.com').waitFor();
  await card.getByRole('button', { name: 'تثبيت' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByText('عناوين الأخبار').waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await dialog.getByLabel('أوافق على ما تصل إليه').check();
  await dialog.getByRole('button', { name: 'تثبيت' }).click();
  await card.getByRole('button', { name: 'تشغيل' }).click();
  await card.getByText('في عملية مغلقة', { exact: true }).waitFor();
  await card.getByRole('link', { name: 'فتح' }).click();

  /* It works as inside the application: links, a script of its own, a wrong field, saving, and the page around it goes along. */
  const frame = page.frameLocator('iframe.host-frame');
  await frame.getByRole('link', { name: 'إعلان جديد' }).click();
  await page.waitForURL('**/m/guest.announcements/edit');
  await page.getByRole('heading', { level: 1, name: 'إعلان جديد' }).waitFor();
  expect(await page.title()).toBe('إعلان جديد - Lozema');
  await frame.getByLabel('النص').fill('الدوام حتى الثالثة.');
  await frame.getByText('بقي 1981 حرفًا').waitFor();
  await frame.getByLabel('العنوان').fill('   ');
  await frame.getByRole('button', { name: 'حفظ' }).click();
  await frame.getByText('اكتب عنوانًا من 1 إلى 120 حرفًا.').waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  /* Everything of it can be seen without a scroll bar in the frame. */
  await expect.poll(() => page.evaluate(() => document.querySelector<HTMLIFrameElement>('iframe.host-frame')!.offsetHeight)).toBeGreaterThan(300);
  await frame.getByLabel('العنوان').fill('عنوان');
  await frame.getByRole('button', { name: 'حفظ' }).click();
  await page.waitForURL('**/m/guest.announcements');
  await frame.getByRole('heading', { name: 'عنوان' }).waitFor();
  expect(sql<number>('SELECT count(*) FROM mod_guest_announcements.announcements')).toBe(1);
  await page.evaluate(() => { document.documentElement.dataset['lzTheme'] = 'azure-dark'; });
  await expect.poll(() => frame.locator('html').getAttribute('data-lz-theme')).toBe('azure-dark');
  expect(errors).toEqual([]);

  /* The components and the grid of the application work there too, although the frame reaches no server. */
  await useList(page, frame, 'mod_guest_announcements', 'ar', 'عنوان');
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  expect(errors).toEqual([]);

  /* Its publisher switches something in it, for this company, and people see it with the next page. */
  const { file, key, installation } = inject('app').management;
  const give = (version: number, features: object[]) => {
    const content = Buffer.from(JSON.stringify({ kind: 'lozema-configuration-1', installation, version, created: new Date().toISOString(), notes: { ar: 'أسماء الكتّاب', en: 'Names of writers' }, features }));
    const value = crypto.sign('sha256', content, { key, dsaEncoding: 'ieee-p1363' }).toString('base64');
    fs.writeFileSync(file, JSON.stringify({ content: content.toString('base64'), signature: { keyId: 'any', algorithm: 'ecdsa-p256-sha256', value } }));
  };
  const writer = page.frameLocator('iframe.host-frame').locator('article bdi');
  await page.goto('/m/guest.announcements');
  await writer.waitFor();
  give(1, [{ module: 'guest.announcements', feature: 'writer-names', rules: [{ value: false, companies: [1] }] }]);
  await page.goto('/modules');
  await page.getByRole('button', { name: 'البحث عن تحديثات' }).click();
  await page.getByText('اكتمل البحث عن التحديثات.').first().waitFor();
  await card.getByRole('button', { name: 'مزايا يضبطها الناشر' }).click();
  const features = page.getByRole('dialog');
  await features.getByRole('row', { name: 'إظهار اسم الكاتب معطّلة من الناشر لهذه المنشأة' }).waitFor();
  await features.getByRole('row', { name: /أسماء الكتّاب/ }).waitFor();
  await check(page, errors);
  await page.setViewportSize({ width: 1280, height: 760 });
  await page.goto('/m/guest.announcements');
  await page.frameLocator('iframe.host-frame').getByRole('heading', { name: 'عنوان' }).waitFor();
  expect(await writer.count()).toBe(0);

  /* Now everything that a hostile page would try. */
  const outside: string[] = [];
  /* A real server that counts what arrives. The page is stopped where it stands, so nothing may. */
  const hostile = http.createServer((asked, answer) => { outside.push(asked.url!); answer.end(); });
  await new Promise<void>(resolve => { hostile.listen(0, '127.0.0.1', resolve); });
  const evil = `http://127.0.0.1:${(hostile.address() as AddressInfo).port}`;
  await fetch(`${evil}/counts`);
  expect(outside.splice(0)).toEqual(['/counts']);
  /* What a browser only wants to send counts too. In Firefox a route also sees what the browser itself then stops, so there the server alone counts. */
  if (engine !== 'firefox') await page.context().route(address => address.origin === evil, route => { outside.push(route.request().url()); return route.fulfill({ body: '' }); });
  const inside = page.frames().find(one => one !== page.mainFrame())!;
  const url = page.url();
  const tried = await inside.evaluate(async there => {
    const attempt = async (what: () => unknown) => { try { return `done: ${JSON.stringify(await what())}`; } catch (error) { return (error as Error).name; } };
    const loads = (tag: string, address: string) => new Promise((resolve, reject) => {
      const one = document.createElement(tag) as HTMLImageElement;
      one.addEventListener('load', () => resolve(true)); one.addEventListener('error', () => reject(new Error('stopped')));
      if (tag === 'link') { one.setAttribute('rel', 'stylesheet'); one.setAttribute('href', address); } else one.src = address;
      document.body.append(one);
    });
    return {
      cookie: await attempt(() => document.cookie),
      storage: await attempt(() => localStorage.length),
      page: await attempt(() => parent.document.title),
      top: await attempt(() => { top!.location.href = `${there}/top`; }),
      own: await attempt(() => fetch('/account/session').then(one => one.status)),
      other: await attempt(() => fetch(`${there}/fetch`).then(one => one.status)),
      beacon: await attempt(() => { if (!navigator.sendBeacon(`${there}/beacon`)) throw new Error('stopped'); }),
      picture: await attempt(() => loads('img', `${there}/picture.png`)),
      style: await attempt(() => loads('link', `${there}/style.css`)),
      script: await attempt(() => loads('script', `${there}/script.js`)),
      eval: await attempt(() => new Function('return 1')()),
      /* Firefox refuses with an error, the others open nothing. */
      window: await attempt(() => { try { return window.open(`${there}/window`) === null; } catch (error) { return (error as Error).name === 'InvalidAccessError'; } }),
    };
  }, evil);
  expect(tried).toMatchObject({ cookie: 'SecurityError', storage: 'SecurityError', page: 'SecurityError', top: 'SecurityError', own: 'TypeError', other: 'TypeError', picture: 'Error', style: 'Error', script: 'Error', eval: 'EvalError', window: 'done: true' });
  /* The page around it takes only actions and pages of this module. */
  await inside.evaluate(there => {
    const own = '/m/guest.announcements';
    for (const to of [`${there}/go`, '/account/sign-out', `${own}/../../users`, '/m/guest.announcementsx', 'javascript:alert(1)', there.replace('http:', ''), 5, {}]) parent.postMessage({ kind: 'go', to }, '*');
    for (const action of ['..', '../../Services/AddOns/List', 'save/../../x', '', 5, null]) parent.postMessage({ kind: 'call', id: 1, action, body: '{}' }, '*');
    for (const message of [null, 'text', 5, { kind: 'height', height: 'x' }]) parent.postMessage(message, '*');
  }, evil);
  await expect.poll(async () => {
    await inside.evaluate(() => parent.postMessage({ kind: 'height', height: 1e9 }, '*'));
    return page.evaluate(() => document.querySelector<HTMLIFrameElement>('iframe.host-frame')!.offsetHeight);
  }).toBe(20_000);
  expect(page.url()).toBe(url);
  /* It can lead itself away, but not out of this site, and so not carry anything there. Firefox answers both with an error; what counts is that nothing arrives outside. */
  await inside.evaluate(there => { const form = document.createElement('form'); form.action = `${there}/form`; document.body.append(form); form.submit(); }, evil).catch(() => undefined);
  await inside.evaluate(there => { location.href = `${there}/self?secret=1`; }, evil).catch(() => undefined);
  await page.waitForTimeout(500);
  expect(outside).toEqual([]);
  hostile.close();

  /* On the dashboard, beside parts of the application. */
  await page.goto('/dashboard');
  await page.getByRole('heading', { name: 'آخر الإعلانات' }).waitFor();
  await page.frameLocator('.host-parts iframe').getByText('عنوان').waitFor();
  /* By its own address it would look like the application. */
  await page.goto('/m/guest.announcements/frame/page/edit');
  expect(new URL(page.url()).pathname).toBe('/m/guest.announcements/edit');

  await page.goto('/modules');
  await card.getByRole('button', { name: 'النشاط' }).click();
  const activity = page.getByRole('dialog');
  await activity.getByRole('row', { name: /استخدام جداولها/ }).first().waitFor();
  await page.waitForTimeout(200);
  expect(await activity.getByText('عنوان').count()).toBe(0);
  await page.keyboard.press('Escape');
  await card.getByRole('button', { name: 'إيقاف طارئ' }).click();
  await dialog.getByRole('button', { name: 'إيقاف طارئ' }).click();
  await card.getByText('أوقفها مدير إيقافًا طارئًا', { exact: false }).waitFor();
  await card.getByRole('button', { name: 'إزالة' }).click();
  await dialog.getByLabel('حذف بياناتها أيضًا').check();
  await dialog.getByRole('button', { name: 'إزالة وحذف البيانات' }).click();
  await page.getByText('لا توجد وحدات مثبتة').waitFor();
  /* Its users in the database are gone too. */
  expect(sql<number>('SELECT count(*) FROM "ModuleRoles"')).toBe(0);
  await page.context().close();
  front.close();
}, 90_000);

test('a module that nobody trusts and that asks for nothing is installed without a box to tick', async () => {
  const page = await open(browser, 'app-ar', '/modules');
  await page.setInputFiles('input[type=file]', inject('app').modules.quiet);
  const card = page.getByRole('region', { name: 'الإعلانات', exact: true });
  await card.getByRole('button', { name: 'تثبيت' }).click();
  const dialog = page.getByRole('alertdialog');
  await dialog.getByText('لا يطلب هذا الإصدار شيئًا جديدًا.').waitFor();
  expect(await dialog.getByRole('checkbox').count()).toBe(0);
  await dialog.getByRole('button', { name: 'تثبيت' }).click();
  await dialog.waitFor({ state: 'detached' });
  await card.getByText('في عملية مغلقة', { exact: true }).waitFor();
  await card.getByRole('button', { name: 'إزالة' }).click();
  await dialog.getByLabel('حذف بياناتها أيضًا').check();
  await dialog.getByRole('button', { name: 'إزالة وحذف البيانات' }).click();
  await page.getByText('لا توجد وحدات مثبتة').waitFor();
  await page.context().close();
});
