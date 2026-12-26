import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import type { Browser } from 'playwright';
import { afterAll, beforeAll, describe, expect, test } from 'vitest';
import { openTypes } from '../../docs/library/site/api.mjs';
import { parts } from '../../docs/library/site/catalog.mjs';
import { surroundings } from '../../docs/library/site/handlers.mjs';
import { otherNames } from '../../docs/library/site/names.mjs';
import { propWords } from '../../docs/library/site/props.mjs';
import { usage } from '../../docs/library/site/usage.mjs';
import { engine, launch } from '../lib/browser.mjs';
import { pageChecks } from '../lib/library-matrix.mjs';
import { pageFaults, withoutPage, withoutWords } from '../lib/library-page.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { underlines } from '../lib/underlines.mjs';

/* IM-06.1. Every component that an application can import has a page with a live example, its code, every theme and its tests. */
const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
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

interface Page {
  name: string;
  covers: string[];
  adds: string[];
  ids: string[];
  properties: { name: string; documented: { ar: boolean; en: boolean } }[];
  events: Page['properties'];
  variants: string[];
  states: string[];
  shows: string[];
  seen: { id: string; where: string; scene: boolean; isWide?: boolean }[];
  frame: boolean;
  framework: boolean;
  sections: Record<'ar' | 'en', string[]>;
  omitted: string[];
}
let read: Page[] | undefined;
const pages = () => (read ??= (JSON.parse(fs.readFileSync(path.join(ROOT, 'docs/library/dist/site/pages.json'), 'utf8')) as { pages: Page[] }).pages);

/** The copies of an example, one in each theme. An example may have a part with a theme of its own inside, which is no copy. */
const COPIES = '.site-themes [data-lz-theme]:not(.site-themes [data-lz-theme] *)';

/** Every component of every file that an application can import. */
const importable = () => {
  const { exports: files } = JSON.parse(fs.readFileSync(path.join(ROOT, 'src/Lozema.React/package.json'), 'utf8')) as { exports: Record<string, { types: string }> };
  const types = openTypes(ROOT);
  const all = Object.assign({}, ...Object.values(files).map(({ types: file }) => types.componentsOf(path.join('src/Lozema.React', file)))) as ReturnType<typeof types.componentsOf>;
  const planted = types.componentsOf('tests/lib/planted-component.tsx');
  types.close();
  return { all, planted };
};

test('no component is without a page, and every property is explained in both languages', () => {
  const { all, planted } = importable();
  expect(Object.keys(all).length).toBeGreaterThan(100);
  expect(withoutPage(all, pages())).toEqual([]);
  expect(withoutWords(all, propWords)).toEqual([]);
  /* A new component without a page and without words does not get through. */
  expect(withoutPage({ ...all, ...planted }, pages())).toEqual(['PlantedComponent']);
  expect(withoutWords({ ...all, ...planted }, propWords)).toEqual(['plantedTone: no words']);

  /* Nothing is explained that does not exist. What stands between the tags of a button comes from HTML. */
  const used = new Set(Object.entries(all).flatMap(([part, { props }]) => props.map(({ name }) => (`${part}.${name}` in propWords ? `${part}.${name}` : name))));
  expect(Object.keys(propWords).filter(key => !used.has(key) && !/^(Button|CloseButton)\.children$/.test(key))).toEqual([]);
  expect(new Set(parts.map(part => part.name)).size).toBe(parts.length);
  expect(Object.keys(otherNames).toSorted()).toEqual(parts.map(part => part.name).toSorted());
});

test('every page says when to use the component, its keys, what is read out and what is particular in Arabic', () => {
  const names = new Set(parts.map(part => part.name));
  expect(Object.keys(usage).toSorted()).toEqual([...names].toSorted());
  const faults = Object.entries(usage).flatMap(([name, { when, not, keys = [], reader, arabic, near }]) => [
    ...[when, not, reader, arabic, ...keys.map(([, ...words]) => words)].flatMap(([ar, en]) => (/[\u0600-\u06ff]/.test(ar) && ar.endsWith('.') && en.length > 8 && en.endsWith('.') && ar !== en ? [] : [`${name}: ${en}`])),
    ...[when, not, reader, arabic].flatMap(both => both.flatMap(text => text.split('`').filter((other, at) => at % 2 && !names.has(other)))).map(other => `${name}: ${other} has no page`),
    ...near.split(' ').filter(other => !names.has(other) || other === name).map(other => `${name}: ${other} is no other page`),
    ...(new Set(keys.map(([pressed]) => pressed)).size === keys.length ? [] : [`${name}: a key stands twice`]),
  ]);
  expect(faults).toEqual([]);
});

test('the code on every page can be used as it stands', () => {
  /* The files stand beside the examples, so that their imports are found. */
  const folder = path.join(ROOT, 'docs/library/dist/code');
  fs.rmSync(folder, { recursive: true, force: true });
  fs.mkdirSync(folder, { recursive: true });
  const files = new Map<string, string>(parts.flatMap(part => (['ar', 'en'] as const).flatMap(lang => {
    const { codes: { react }, scenes } = JSON.parse(/<script type="application\/json">(.*?)<\/script>/s.exec(fs.readFileSync(path.join(ROOT, `docs/library/dist/site/${lang}/${part.name}.html`), 'utf8'))![1]!) as { codes: { react?: string }; scenes: { id: string; code: string }[] };
    return [...(react ? [[`${part.name}-${lang}.tsx`, react] as const] : []), ...scenes.filter(one => one.code).map(one => [`${part.name}-${one.id}-${lang}.tsx`, one.code] as const)];
  })));
  /* Examples in the tables that stand in no example of the page follow the type. They have to compile too. */
  for (const part of parts) {
    const { from, properties, codes, scenes } = JSON.parse(/<script type="application\/json">(.*?)<\/script>/s.exec(fs.readFileSync(path.join(ROOT, `docs/library/dist/site/en/${part.name}.html`), 'utf8'))![1]!) as { from: string; properties: { name: string; example?: string }[]; codes: { react?: string }; scenes: { code: string }[] };
    if (!from.startsWith('@lozema/react') || !codes.react) continue;
    const written = [codes.react, ...scenes.map(one => one.code)].join('\n').replace(/\s+/g, ' ');
    const own = properties.flatMap(({ example }) => (example && !written.includes(example) ? [example] : []));
    if (own.length) files.set(`${part.name}-table.tsx`, `import { ${part.name} } from '${from}';\nimport type { ComponentProps } from 'react';\n${surroundings}declare const given: ComponentProps<typeof ${part.name}>;\nexport const all = [\n${own.map(example => `  <${part.name} key="" {...given} ${example} />,\n`).join('')}];\n`);
  }
  /* Stands for the outlines that an application brings for its map. */
  fs.copyFileSync(path.join(ROOT, 'docs/library/site/data/gulf.ts'), path.join(folder, 'gulf.ts'));
  for (const [name, code] of files) fs.writeFileSync(path.join(folder, name), code);
  fs.writeFileSync(path.join(folder, 'tsconfig.json'), JSON.stringify({ extends: '../../../../tsconfig.json', include: ['*.tsx'], exclude: [] }));
  const wrong = spawnSync(path.join(ROOT, 'node_modules/.bin/tsc'), ['-p', folder], { encoding: 'utf8' });
  expect(files.size).toBeGreaterThan(350);
  expect([wrong.stdout, wrong.status]).toEqual(['', 0]);
  expect([...files.values()].filter(code => /\bt\(|\bL\./.test(code))).toEqual([]);
});

test('pages.json tells what each page has, and claims only entries of the inventory', () => {
  const inventory = new Set((JSON.parse(fs.readFileSync(path.join(ROOT, 'study/v1/results/component-specs/specs.json'), 'utf8')) as { components: { id: string }[] }).components.map(one => one.id));
  const second = new Set((JSON.parse(fs.readFileSync(path.join(ROOT, 'study/v2/additions.json'), 'utf8')) as { id: string }[]).map(one => one.id));
  const all = pages();
  expect(all.map(one => one.name)).toEqual(parts.map(one => one.name));
  expect(all.flatMap(one => [...one.covers, ...one.ids]).filter(id => !inventory.has(id) && !second.has(id))).toEqual([]);
  expect(all.flatMap(one => one.covers).filter(id => !inventory.has(id))).toEqual([]);
  expect(all.flatMap(one => one.adds).filter(id => !second.has(id))).toEqual([]);
  expect(all.flatMap(one => [...one.properties, ...one.events].filter(({ documented }) => !documented.ar || !documented.en).map(({ name }) => `${one.name}.${name}`))).toEqual([]);
  expect(all.filter(one => JSON.stringify(one.sections.ar) !== JSON.stringify(one.sections.en)).map(one => one.name)).toEqual([]);
  /* A part of the page cannot be there and be left out with a reason. */
  expect(all.filter(one => one.omitted.some(section => one.sections.ar.includes(section))).map(one => one.name)).toEqual([]);
});

const SITE = path.join(ROOT, 'docs/library/dist/site');
/** Every page of the site: the components, the lists, the theme editor and the guides. */
const namesOf = (lang: string) => fs.readdirSync(path.join(SITE, lang), { recursive: true, encoding: 'utf8' }).filter(file => file.endsWith('.html') && !file.startsWith('stage')).map(file => file.slice(0, -'.html'.length)).toSorted();
const shown = new Set(parts.map(part => part.name));
const isList = (name: string) => !shown.has(name);
const exists = (address: string) => fs.existsSync(path.join(SITE, address));

test('a dead link, a broken picture, an empty example, an id that stands twice and a text without translation are found', async () => {
  const page = await browser.newPage();
  server.pages.set('/ar/planted.html', `<!doctype html><html lang="ar" dir="rtl"><title>x</title><body>
    <a href="none.html">صفحة</a><a href="#none">قسم</a><a href="Button.html">الزر</a><p id="two">أ</p><p id="two">ب</p><img src="data:image/png;base64,AAAA" alt="">
    <div class="site-live"><span></span></div><div class="site-live"><a href="#invented">سارة</a></div><h2>Forgotten words</h2><p lang="en">Meant to be English</p><p>زر <code>Button</code></p></body></html>`);
  await page.goto(`${server.url}/ar/planted.html`);
  expect(await pageFaults(page, 'ar', exists)).toEqual(['the link #none leads nowhere', 'the id two stands twice', 'the picture data:image/png;base64,AAAA is broken', 'an example is empty: div.site-live', 'not translated: h2. Forgotten words', 'the link /ar/none.html is dead']);
  server.pages.set('/en/planted.html', '<!doctype html><html lang="en"><title>x</title><body><button>حفظ</button><button lang="ar">حفظ</button></body></html>');
  await page.goto(`${server.url}/en/planted.html`);
  expect(await pageFaults(page, 'en', exists)).toEqual(['not translated: button. حفظ']);
  await page.close();
});

/* The pages are many by now. In groups they are opened beside each other, each small enough to end in time on a slow machine. */
/* The examples of the camera show a film that the page draws itself. The WebKit of the tests never begins to play one, not even on an empty page (looked at with version 26.6).
   There the camera must be asked for and its window open; that it reads is seen in the other two. */
const WITHOUT_FILM: Record<string, string | undefined> = { 'BarcodeInput scanning': '.lz-scanner[data-state=asking]', 'BarcodeInput scanned': '.lz-scanner[data-state=asking]' };
const GROUPS = Array.from({ length: 24 }, (_, group) => group);
/* Four pages with every theme take the engine of Safari a minute and more, eight took it up to three. */
const PAGES = Array.from({ length: 48 }, (_, group) => group);

describe.concurrent.each(pageChecks.languages as ('ar' | 'en')[])('%s', lang => {
  describe.concurrent.each(PAGES)('pages %#', group => {
    test('every page shows its example in every theme and has no accessibility fault', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce' });
      let at = '';
      page.on('pageerror', error => problems.push(`${at}: ${error.message}`));
      page.on('console', message => { /* 2152398850 is a load that Firefox ends itself, because the test has gone to the next page. A file that is missing is found below. */
        if (message.type() === 'error' && !/download failed.*status=2152398850/.test(message.text())) problems.push(`${at}: console: ${message.text().slice(0, 200)}`);
      });
      page.on('response', response => { if (response.status() >= 400) problems.push(`${at}: ${response.url()} is missing`); });
      for (const name of namesOf(lang).filter((_, index) => index % PAGES.length === group)) {
        at = name;
        await page.setViewportSize({ width: 1300, height: 800 });
        await page.goto(`${server.url}/${lang}/${name}.html`);
        await page.locator(isList(name) ? '#main h1' : '.site-live > *, .site-live-frame').first().waitFor({ state: 'attached' });
        await page.addScriptTag({ content: axe });
        const look = () => page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
        const found = await page.evaluate(async () => {
          const { run } = (globalThis as unknown as { axe: { run(c: object, o: object): Promise<{ violations: { id: string; nodes: { target: string[] }[] }[] }> } }).axe;
          const { violations } = await run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'] });
          return violations.map(one => `${one.id}: ${one.nodes.map(node => node.target.join(' ')).join(', ')}`);
        });
        found.push(...(await pageFaults(page, lang, exists)));
        found.push(...(await underlines(page)).map(one => `underlined: ${one}`));
        for (const width of pageChecks.widths) {
          await page.setViewportSize({ width, height: 800 });
          if (await look()) found.push(`sideways at ${width}`);
        }
        /* A theme changes a few sizes too, such as that of small text. The narrowest screen shows it first. */
        await page.setViewportSize({ width: Math.min(...pageChecks.widths), height: 800 });
        for (const theme of [...pageChecks.themes, 'contrast']) {
          await page.evaluate(one => { document.documentElement.dataset.lzTheme = one; }, theme);
          if (await look()) found.push(`sideways in ${theme}`);
        }
        if (!isList(name)) {
          /* What pages.json says stands on the page. */
          const drawn = await page.evaluate(() => ({ sections: [...document.querySelectorAll('.site-page > div > section > h2')].map(one => one.id), looks: document.querySelectorAll('.site-looks > figure').length, shows: [...document.querySelectorAll('.site-live [data-shows], .site-looks [data-shows]')].flatMap(one => (one as HTMLElement).dataset.shows!.split(' ')) }));
          const said = pages().find(one => one.name === name)!;
          if (JSON.stringify(drawn.sections) !== JSON.stringify(said.sections[lang])) found.push(`sections: ${drawn.sections.join(' ')}`);
          /* The values that states.mjs names are looked for with the states. */
          const elsewhere = said.seen.map(({ id }) => id.split('=')).filter(([, value]) => value);
          const wanted = said.states.length + said.variants.filter(one => !elsewhere.some(([prop, value]) => (value === '*' ? one.startsWith(`${prop}=`) : one === `${prop}="${value}"`))).length;
          if (drawn.looks !== wanted) found.push(`shows ${drawn.looks} variants and states, not ${wanted}`);
          /* A frame has its marks in a document of its own. */
          if (!said.frame && !said.framework && JSON.stringify([...new Set(drawn.shows)].toSorted()) !== JSON.stringify(said.shows.filter(id => !said.seen.some(one => one.id === id && !drawn.shows.includes(id))).toSorted())) found.push(`shows the states ${drawn.shows.join(' ')}, not ${said.shows.join(' ')}`);
          const inThemes = await page.locator(COPIES).evaluateAll(all => all.map(one => (one as HTMLElement).dataset.lzTheme!));
          if (!said.frame && !said.framework && inThemes.toSorted().join() !== [...pageChecks.themes, 'contrast'].toSorted().join()) found.push(`themes: ${inThemes.join(', ')}`);
          const counts = await page.evaluate(copies => [document.querySelectorAll(copies).length, [...document.querySelectorAll(copies)].every(one => one.childElementCount > 0), document.querySelector('.site-code')!.textContent!.length > 20, document.querySelectorAll('[aria-labelledby="tests"] li').length > 0], COPIES);
          /* A whole page is not copied into seven themes; its playground has them. */
          if (said.frame || said.framework) counts.splice(0, 2, 7, true);
          if (JSON.stringify(counts) !== '[7,true,true,true]') found.push(`parts of the page: ${JSON.stringify(counts)}`);
        }
        problems.push(...found.map(one => `${name}: ${one}`));
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);
  });

  describe.concurrent.each(GROUPS)('states %#', group => {
    test('every state that a page claims can be seen, alone and with what a person does to reach it', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 1100, height: 800 } });
      let at = '';
      page.on('pageerror', error => problems.push(`${at}: ${error.message}`));
      const all = pages().flatMap(({ name, seen }) => seen.map(one => ({ ...one, name }))).filter((_, index) => index % GROUPS.length === group);
      expect(all.length).toBeGreaterThan(5);
      for (const { name, id, where: place, scene, isWide } of all) {
        const where = engine === 'webkit' ? WITHOUT_FILM[`${name} ${id}`] ?? place : place;
        at = `${name} ${id}`;
        await page.setViewportSize({ width: isWide ? 1280 : 1100, height: 800 });
        /* The same page with another hash would not be loaded again. */
        await page.goto('about:blank');
        await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}&scene=${scene ? id : 'all'}`);
        await page.locator(where).filter({ visible: true }).first().waitFor({ timeout: 10_000 }).catch(() => problems.push(`${at} is not to be seen: ${where}`));
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);
  });

  describe.concurrent.each(GROUPS)('playgrounds %#', group => {
    test('every example can be drawn in every state, with long words and without records', async () => {
      const problems: string[] = [];
      const page = await browser.newPage({ reducedMotion: 'reduce', viewport: { width: 390, height: 800 } });
      let at = '';
      page.on('pageerror', error => problems.push(`${at}: ${error.message}`));
      for (const { name } of parts.filter((_, index) => index % GROUPS.length === group)) {
        at = name;
        await page.goto(`${server.url}/${lang}/stage/${name}.html#language=${lang}`);
        await page.locator('.site-stage > *').first().waitFor({ state: 'attached' });
        for (const words of ['state=hover', 'state=focus', 'state=pressed', 'state=disabled', 'state=busy', 'state=readOnly', 'state=error', 'content=long', 'content=mixed', 'content=empty', 'density=touch&theme=contrast']) {
          at = `${name} ${words}`;
          await page.evaluate(address => {
            location.hash = address;
            return new Promise(done => requestAnimationFrame(() => requestAnimationFrame(done)));
          }, `language=${lang}&${words}`);
          const { stages, isWide } = await page.evaluate(() => ({ stages: document.querySelectorAll('.site-stage').length, isWide: document.documentElement.scrollWidth > innerWidth }));
          if (stages !== 1) problems.push(`${at}: nothing is drawn any more`);
          if (isWide) problems.push(`${at}: sideways at 390`);
        }
      }
      await page.close();
      expect(problems).toEqual([]);
    }, 180_000);
  });

  test('the playground changes the language, the theme, the width, the state and the properties, writes the code and keeps all of it in the address', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    await page.goto(`${server.url}/${lang}/Button.html`);
    const play = page.locator('[aria-labelledby="try"]');
    const inside = page.frameLocator('iframe');
    const button = inside.locator('.site-stage button');
    await button.waitFor();
    const html = inside.locator('html');
    const choose = (name: string, value: string) => play.getByLabel(name, { exact: true }).selectOption(value);

    await choose(t('اللغة', 'Language'), lang === 'ar' ? 'en' : 'ar');
    await within.poll(() => html.getAttribute('dir')).toBe(lang === 'ar' ? 'ltr' : 'rtl');
    expect(await button.textContent()).toBe(t('Save', 'حفظ'));
    await choose(t('المظهر', 'Theme'), 'azure-dark');
    await within.poll(() => html.getAttribute('data-lz-theme')).toBe('azure-dark');
    await choose(t('عرض الشاشة', 'Width of the screen'), '320');
    await within.poll(() => html.evaluate(() => window.innerWidth)).toBe(320);
    const before = await button.evaluate(one => getComputedStyle(one).backgroundColor);
    await choose(t('الحالة', 'State'), 'hover');
    await within.poll(() => button.evaluate(one => getComputedStyle(one).backgroundColor)).not.toBe(before);
    const forced = await button.evaluate(one => getComputedStyle(one).backgroundColor);
    await choose(t('الحالة', 'State'), 'normal');
    await button.hover();
    /* The shown state is the real one. */
    await within.poll(() => button.evaluate(one => getComputedStyle(one).backgroundColor)).toBe(forced);

    await choose('variant', 'danger');
    await choose(t('الحالة', 'State'), 'busy');
    await play.getByLabel('children', { exact: true }).fill('OK');
    await within.poll(() => button.getAttribute('class')).toContain('lz-btn-danger');
    await within.poll(() => button.getAttribute('aria-busy')).toBe('true');
    expect(await play.getByLabel(t('شيفرة التجربة', 'Code of the trial'), { exact: true }).textContent()).toContain('<Button variant="danger" busy>OK</Button>');

    /* Somebody else opens the link. */
    const other = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    await other.goto(page.url());
    const same = other.frameLocator('iframe').locator('.site-stage button');
    await same.waitFor();
    expect(await same.textContent()).toBe('OK');
    expect(await same.getAttribute('class')).toContain('lz-btn-danger');
    expect(await other.locator('[aria-labelledby="try"]').getByLabel(t('المظهر', 'Theme'), { exact: true }).inputValue()).toBe('azure-dark');
    await other.close();

    await play.getByRole('button', { name: t('إعادة الضبط', 'Reset') }).click();
    await within.poll(() => button.textContent()).toBe(t('حفظ', 'Save'));
    expect(new URL(page.url()).hash).toBe('');
    await page.close();
  });

  test('a trial can be taken back and repeated, in another direction and at any width, and its settings can be read', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    await page.goto(`${server.url}/${lang}/Button.html`);
    const play = page.locator('[aria-labelledby="try"]');
    const inside = page.frameLocator('[aria-labelledby="try"] iframe');
    const button = inside.locator('.site-stage button');
    await button.waitFor();
    const html = inside.locator('html');
    const press = (ar: string, en: string) => play.getByRole('button', { name: t(ar, en), exact: true }).click();

    /* The direction alone, the language stays. */
    await play.getByLabel(t('الاتجاه', 'Direction'), { exact: true }).selectOption(lang === 'ar' ? 'ltr' : 'rtl');
    await within.poll(() => html.getAttribute('dir')).toBe(lang === 'ar' ? 'ltr' : 'rtl');
    expect(await html.getAttribute('lang')).toBe(lang);
    await play.getByLabel(t('عرض الشاشة', 'Width of the screen'), { exact: true }).selectOption('own');
    const width = play.getByLabel(t('العرض بالبكسل', 'Width in pixels'), { exact: true });
    await width.fill('500');
    await width.blur();
    await within.poll(() => html.evaluate(() => window.innerWidth)).toBe(500);
    /* Typing a word is one step. The letters come at the same moment for the page, because on a busy machine a pause between two of them can be as long as
       the pause of a person who starts a new step. */
    await page.clock.setFixedTime(new Date());
    await play.getByLabel('children', { exact: true }).pressSequentially('XYZ');
    await within.poll(() => button.textContent()).toContain('XYZ');
    await play.locator('summary', { hasText: 'JSON' }).click();
    const settings = JSON.parse((await play.getByLabel(t('الإعدادات', 'Settings'), { exact: true }).textContent())!) as { component: string; width: string; properties: { children: string } };
    expect([settings.component, settings.width]).toEqual(['Button', '500']);
    expect(settings.properties.children).toContain('XYZ');

    await press('تراجع', 'Undo');
    await within.poll(() => button.textContent()).toBe(t('حفظ', 'Save'));
    expect(await html.evaluate(() => window.innerWidth)).toBe(500);
    await press('إعادة', 'Redo');
    await within.poll(() => button.textContent()).toContain('XYZ');
    await page.close();
  });

  test('says so when the browser refuses the full screen', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    await page.goto(`${server.url}/${lang}/Button.html`);
    const play = page.locator('[aria-labelledby="try"]');
    await page.evaluate(() => { Element.prototype.requestFullscreen = () => Promise.reject(new TypeError('denied')); });
    await play.getByRole('button', { name: lang === 'ar' ? 'ملء الشاشة' : 'Full screen', exact: true }).click();
    await within.poll(() => play.getByText(lang === 'ar' ? 'رفض المتصفح' : 'The browser refused').isVisible()).toBe(true);
    await page.close();
  });

  test('the log tells what the component really reported, and data can be changed but never brings code', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const play = page.locator('[aria-labelledby="try"]');
    const inside = page.frameLocator('[aria-labelledby="try"] iframe');
    const log = play.getByRole('list', { name: t('الأحداث', 'Events') });
    await page.goto(`${server.url}/${lang}/Checkbox.html`);
    const box = inside.getByRole('checkbox');
    await box.click();
    await within.poll(() => log.textContent()).toContain('onChange(false');
    /* The example goes on as without the log. */
    expect(await box.isChecked()).toBe(false);

    /* An event that the example leaves alone, sent by a button of the page. */
    await page.goto(`${server.url}/${lang}/Button.html`);
    await inside.getByRole('button').waitFor();
    await play.locator('summary', { hasText: t('سجل الأحداث', 'Event log') }).click();
    await play.getByRole('button', { name: 'onClick', exact: true }).click();
    await within.poll(() => page.url()).toContain('hear=onClick');
    await play.getByRole('button', { name: t('ضغطة', 'Click'), exact: true }).click();
    await within.poll(() => log.textContent()).toContain('onClick("click event")');

    await page.goto(`${server.url}/${lang}/Select.html`);
    const select = inside.getByRole('combobox');
    await select.waitFor();
    await play.locator('summary', { hasText: t('بيانات المثال', 'Data of the example') }).click();
    const data = play.getByLabel('items', { exact: true });
    const use = play.getByRole('button', { name: t('تطبيق البيانات', 'Use this data') });
    await data.fill('alert(1)');
    await use.click();
    await play.getByText(t('لا يمكن قراءة هذه البيانات:', 'This cannot be read:')).waitFor();
    await data.fill('[{"value":"a","text":"First <b>one</b>"}]');
    await use.click();
    await within.poll(() => select.textContent()).toContain('First <b>one</b>');
    await page.close();
  });

  test('an address cannot put more into an example than data, and only of the right kind', async () => {
    const page = await browser.newPage();
    const asked: string[] = [];
    page.on('dialog', dialog => { asked.push(dialog.message()); void dialog.dismiss(); });
    await page.goto(`${server.url}/${lang}/stage/Button.html#p.dangerouslySetInnerHTML=${encodeURIComponent('{"__html":"<img src=x onerror=alert(1)>"}')}&p.onClick=%22alert(1)%22&p.variant=${encodeURIComponent('{"a":1}')}&p.children=${encodeURIComponent('[{"$$typeof":"x"}]')}&theme=nothing&width=99999&p.x=broken`);
    const button = page.locator('.site-stage button');
    await button.waitFor();
    expect(await page.locator('.site-stage img').count()).toBe(0);
    expect(await page.locator('html').getAttribute('data-lz-theme')).toBe('azure-accessible');
    expect(asked).toEqual([]);
    await page.close();
  });

  test('the search also finds what other people call a component', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
    await page.goto(`${server.url}/${lang}/index.html`);
    for (const [typed, name] of [['dropdown', 'Select'], ['modal', 'Dialog'], ['snackbar', 'Toasts'], ['grid', 'DataGrid'], ['query bar', 'QueryBar'], ['LZ-ACT-10', 'RowActions'], ['منسدل', 'Select'], ['مودال', 'Dialog']] as const) {
      await page.keyboard.press('Control+k');
      await page.getByRole('combobox').fill(typed);
      await page.locator(`[role="option"][href$="${name}.html"], [role="option"] [href$="${name}.html"], [role="option"]`).first().waitFor();
      const found = await page.getByRole('option').allTextContents();
      expect(found.some(text => text.includes(parts.find(part => part.name === name)![lang])), `${typed}: ${found.join(', ')}`).toBe(true);
      await page.keyboard.press('Escape');
    }
    await page.close();
  });

  test('the search ranks, shows ten first, finds properties and texts, suggests, remembers and leads to the very place', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 800 }, reducedMotion: 'reduce' });
    const t = (ar: string, en: string) => (lang === 'ar' ? ar : en);
    const field = page.getByRole('combobox');
    const options = page.getByRole('option');
    /* Its name in the code stands at the end of the line. */
    const codes = () => options.locator('.lz-item-end').allTextContents();
    await page.goto(`${server.url}/${lang}/index.html`);
    await page.keyboard.press('Control+k');
    for (const [typed, name] of [['dropdown', 'Select'], ['select', 'Select'], ['combobox', 'Combobox'], ['grid', 'QueryBar'], ['table', 'PivotTable'], ['modal', 'Dialog'], ['dialog', 'Dialog'], ['popup', 'PopoverButton'], ['drawer', 'SidePanel'], ['datepicker', 'DatePicker'], ['إختيار', 'RadioGroup'], ['اختيار', 'RadioGroup'], ['جدول', 'PivotTable'], ['قائمة', 'Select'], ['نافذة', 'Dialog'], ['تاريخ', 'DatePicker']] as const) {
      await field.fill(typed);
      await within.poll(codes, { message: typed }).toContain(name);
    }
    for (const [typed, name] of [['datepicker', 'DatePicker'], ['LZ-ACT-10', 'RowActions'], ['combobox', 'Combobox']] as const) {
      await field.fill(typed);
      await within.poll(async () => (await codes())[0], { message: typed }).toBe(name);
    }

    /* More than ten: the last line brings the others and the search stays open. */
    await field.fill('disabled');
    await within.poll(() => options.count()).toBe(11);
    await page.keyboard.press('ArrowUp');
    await page.keyboard.press('Enter');
    await within.poll(() => options.count()).toBeGreaterThan(20);

    /* Nothing found: words that are written almost like that. */
    await field.fill('buton');
    await within.poll(() => options.allTextContents()).toEqual(['Button']);
    await page.keyboard.press('Enter');
    await within.poll(async () => (await codes())[0]).toBe('Button');

    await field.fill('maxShown');
    await within.poll(codes).toEqual(['MultiSelect']);
    await page.keyboard.press('Enter');
    await page.waitForURL(`**/${lang}/MultiSelect.html#prop-maxShown`);
    await page.locator('#prop-maxShown:target').waitFor();
    await within.poll(() => page.locator('#prop-maxShown').evaluate(row => { const { top } = row.getBoundingClientRect(); return top > 48 && top < innerHeight; })).toBe(true);

    await page.keyboard.press('Control+k');
    await page.getByRole('group', { name: t('آخر ما بحثت عنه', 'Your last searches') }).getByRole('option', { name: 'maxShown' }).click();
    await within.poll(codes).toEqual(['MultiSelect']);
    await page.close();
  });

  test('the search opens again at once after the browser itself closed it', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
    await page.goto(`${server.url}/${lang}/index.html`);
    await page.keyboard.press('Control+k');
    await page.getByRole('combobox').waitFor();
    /* The browser tells the page a moment later that a dialog is closed. The next press may come before that. */
    await page.evaluate(() => {
      document.querySelector('dialog')!.close();
      document.dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyK', key: 'k', ctrlKey: true, bubbles: true }));
    });
    await page.waitForTimeout(300);
    expect(await page.locator('dialog[open]').count()).toBe(1);
    await page.getByRole('combobox').fill('modal');
    await page.getByRole('option').first().waitFor();
    await page.keyboard.press('Escape');
    await page.locator('dialog').waitFor({ state: 'detached' });
    expect(await page.evaluate(() => document.documentElement.classList.contains('lz-bar-room'))).toBe(false);
    await page.close();
  });

  test('the search finds a component by its name in either language or in the code, and the language can be changed there', async () => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 800 } });
    for (const typed of ['النافذة', 'Dialog', 'ConfirmDialog']) {
      await page.goto(`${server.url}/${lang}/index.html`);
      await page.keyboard.press('Control+k');
      await page.getByRole('combobox').fill(typed);
      await page.getByRole('option').first().waitFor();
      const target = typed === 'ConfirmDialog' ? 'ConfirmDialog' : 'Dialog';
      await page.keyboard.press('Enter');
      await page.waitForURL(`**/${lang}/${target}.html`);
    }
    const other = lang === 'ar' ? 'en' : 'ar';
    await page.locator('[popovertarget="languages"]').click();
    await page.locator(`#languages [lang="${other}"]`).click();
    await page.waitForURL(`**/${other}/ConfirmDialog.html`);
    await page.close();
  });

  test('the page about completeness shows every measure with its numbers, and finds an entry by its id and by what it lacks', async ({ expect: within }) => {
    const page = await browser.newPage({ viewport: { width: 1300, height: 900 } });
    await page.goto(`${server.url}/${lang}/coverage.html`);
    const rows = page.locator('[aria-labelledby="entries"] tbody tr');
    await page.locator('.cov-measures > li').first().waitFor();
    expect(await page.locator('.cov-measures > li').count()).toBe(18);
    await page.getByRole('radio', { name: lang === 'ar' ? 'الكل' : 'All' }).click();
    await within.poll(() => rows.count()).toBe(172);
    /* The second inventory stands apart: the same eighteen measures and its own entries. */
    expect(await page.locator('[aria-labelledby="additions"] tbody').evaluateAll(all => all.map(one => (one as HTMLTableSectionElement).rows.length))).toEqual([18, 36]);
    await page.getByLabel(lang === 'ar' ? 'الحالة' : 'State', { exact: true }).selectOption('missing');
    const missing = await rows.count();
    expect(missing).toBeLessThan(172);
    await page.getByLabel(lang === 'ar' ? 'الحالة' : 'State', { exact: true }).selectOption('');
    await page.getByLabel(lang === 'ar' ? 'بحث' : 'Search', { exact: true }).fill('act-01');
    await within.poll(() => rows.count()).toBe(1);
    await rows.getByRole('link').click();
    await page.waitForURL(`**/${lang}/Button.html`);
    await page.close();
  });
});

/* A browser gives the full screen only to the window that has the focus. So this one runs alone, after the tests that open windows at the same time. */
test.each(['ar', 'en'] as const)('the example of the playground fills the screen: %s', async lang => {
  const page = await browser.newPage({ viewport: { width: 1300, height: 900 }, reducedMotion: 'reduce' });
  await page.goto(`${server.url}/${lang}/Button.html`);
  const play = page.locator('[aria-labelledby="try"]');
  await page.frameLocator('[aria-labelledby="try"] iframe').locator('.site-stage button').waitFor();
  await page.bringToFront();
  await play.getByRole('button', { name: lang === 'ar' ? 'ملء الشاشة' : 'Full screen', exact: true }).click();
  await expect.poll(() => page.evaluate(() => document.fullscreenElement?.className)).toBe('site-frame');
  await page.close();
});
