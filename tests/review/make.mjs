/* The page on which the owner looks at the whole design system once: every component in both languages and on a phone, a choice of them in every theme, and what waits for a decision.
   node tests/review/make.mjs <folder> [names]   needs: pnpm build --web. Give names to make only their pictures again.
   The page is published privately for the owner. Its pictures hold invented data only and are not kept in the repository. */
import fs from 'node:fs';
import path from 'node:path';
import { launch } from '../lib/browser.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';

const [, , out, ...only] = process.argv;
if (!out) throw new Error('Name the folder to write');
const SITE = path.join(ROOT, 'docs/library/dist/site');
const { pages } = JSON.parse(fs.readFileSync(path.join(SITE, 'pages.json'), 'utf8'));
const THEMES = ['azure-accessible', 'haly', 'haly-red', 'lozema-white', 'azure-classic', 'azure-dark'];
/* One of each kind: buttons, fields, choices, dates, lists, tables, messages, windows, figures and the frame. */
const IN_ALL_THEMES = ['Button', 'TextInput', 'Combobox', 'Calendar', 'Tabs', 'SimpleTable', 'DataGrid', 'Kanban', 'Message', 'Dialog', 'BarChart', 'AppShell'];
fs.mkdirSync(path.join(out, 'pictures'), { recursive: true });

const WIDE = /^(shell|patterns|data-grid|grid-|kanban|simple-table|pivot-table|event-calendar|advanced-records|record-picker)/;
/* Small parts are shown in a small window, so that they fill their picture. */
const ROOMY = /^(charts|advanced-charts|overlays|feedback|content|extras|image-manager|rich-text|advanced-forms|base|measures|pages|page-navigation|change)$/;
const views = pages.flatMap(({ name, group, states }) => {
  /* What opens is shown open. */
  const scene = states.map(one => one.id ?? one).find(id => id.startsWith('open')) ?? '', width = WIDE.test(group) ? 1100 : ROOMY.test(group) ? 760 : 480;
  return [['ar', THEMES[0], width], ['en', THEMES[0], width], ['ar', THEMES[0], 390], ...(IN_ALL_THEMES.includes(name) ? THEMES.slice(1).map(theme => ['ar', theme, width]) : [])]
    .map(([lang, theme, wide]) => ({ name, scene, lang, theme, width: wide }));
}).filter(view => !only.length || only.includes(view.name));

/* A window, a menu or a hint is shown as a person sees it: open. */
async function open(page, name) {
  const first = page.locator('.site-stage :is(button, a, select, input):visible').first();
  if (/^(Dialog|ConfirmDialog|SidePanel|RecordPicker|Toasts)$/.test(name)) await first.click();
  else if (/^(MenuButton|SplitButton|RowActions|DatePicker)$/.test(name)) await page.locator('.site-stage [aria-haspopup]:visible').first().click();
  else if (/^(Combobox|MultiSelect)$/.test(name)) await page.locator('.site-stage [role="combobox"]:visible').first().click();
  else if (/^(Tooltip|HoverCard)$/.test(name)) await first.focus();
  else return false;
  return true;
}

const browser = await launch(), server = await serve(SITE), failed = [];
await Promise.all([0, 1, 2, 3].map(async worker => {
  for (const { name, scene, lang, theme, width } of views.filter((_, at) => at % 4 === worker)) {
    const page = await browser.newPage({ viewport: { width, height: 760 }, deviceScaleFactor: 2, reducedMotion: 'reduce', isMobile: width < 500, hasTouch: width < 500 });
    const id = [name, lang, theme === THEMES[0] ? '' : theme, width < 500 ? 'phone' : ''].filter(Boolean).join('-');
    try {
      await page.goto(`${server.url}/${lang}/stage/${name}.html#${new URLSearchParams({ language: lang, theme, ...(scene && { scene }) })}`);
      await page.locator('.site-stage > *').first().waitFor({ state: 'attached' });
      await page.waitForLoadState('networkidle');
      await page.waitForTimeout(name.includes('Grid') ? 900 : 300);
      const opened = await open(page, name);
      if (opened) await page.waitForTimeout(350);
      const height = await page.evaluate(room => {
        const bottoms = [...document.querySelectorAll('.site-stage, dialog[open], [popover]:popover-open, .lz-pop, .lz-menu, .lz-list, [role="tooltip"], [role="listbox"], [role="menu"], [role="dialog"]')].filter(one => one.checkVisibility()).map(one => one.getBoundingClientRect().bottom);
        return document.querySelector('dialog[open]') ? innerHeight : Math.min(innerHeight, Math.ceil(Math.max(64, ...bottoms) + room));
      }, opened ? 16 : 0);
      await page.screenshot({ path: path.join(out, 'pictures', `${id}.jpg`), type: 'jpeg', quality: 72, clip: { x: 0, y: 0, width, height } });
    } catch (error) {
      failed.push(`${id}: ${error.message.split('\n')[0]}`);
    }
    await page.close();
  }
}));
await browser.close();
server.close();

const data = pages.map(page => ({ name: page.name, title: page.title, group: page.group, ids: page.covers, adds: page.adds, states: page.states.map(one => one.id ?? one), themes: IN_ALL_THEMES.includes(page.name) ? THEMES : [] }));
fs.writeFileSync(path.join(out, 'components.json'), JSON.stringify(data));
for (const line of failed) console.log(`FAIL ${line}`);
console.log(`${views.length - failed.length} of ${views.length} pictures, ${data.length} components`);
process.exitCode = failed.length ? 1 : 0;
