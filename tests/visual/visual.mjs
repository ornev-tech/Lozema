/* Visual regression: draws the target branch and the change on the same machine and compares them.
   node tests/visual/visual.mjs --base <folder of the other checkout>
   node tests/visual/visual.mjs --self-test, alone or with --base: first proves that pictures repeat and that a planted color is found
   Marked pictures and a report go to artifacts/visual/. A wanted change is accepted by a reviewer who has seen them:
   the pull request gets the label "design-change", and only the owner's approval of the look counts. */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { bridgeFolders } from '../lib/framework.mjs';
import { comparePictures } from '../lib/compare-pictures.mjs';
import { serve } from '../lib/serve.mjs';
import { ROOT } from '../lib/source-files.mjs';
import { LANGUAGES, scenes, SIZES, THEMES } from './scenes.mjs';

const OUT = path.join(ROOT, 'artifacts/visual');
const arg = name => process.argv[process.argv.indexOf(name) + 1];
const browser = await chromium.launch({ args: ['--font-render-hinting=none'] });

/* What React draws may measure itself at once, such as the hours of a calendar. With letters that arrive a moment later the picture is sometimes a pixel off, so the letters come first. */
const lettersFirst = html => html.replace(/<script type="module" src="([^"]*examples\.js)"><\/script>/, (_, src) => `<script type="module">await Promise.all([...document.fonts].map(font => font.load())); await import('${src}'); document.documentElement.dataset.drawn = '';</script>`);

async function capture(root, sabotage = '', themes = THEMES) {
  const server = await serve(root, await bridgeFolders(root));
  const pictures = new Map();
  await Promise.all(SIZES.map(async size => {
    const page = await browser.newPage({ viewport: { width: size.width, height: size.height }, reducedMotion: 'reduce' });
    /* "Two days ago" and the day of today would change from one picture to the next. Only the date stands still, the timers go on. */
    await page.clock.setFixedTime(new Date('2026-12-24T09:00:00Z'));
    for (const scene of scenes(root)) for (const { lang, dir } of LANGUAGES) {
      server.pages.set(`/${scene.name}-${lang}`, `<!doctype html><html lang="${lang}" dir="${dir}">${lettersFirst(scene.html(lang))}<style>${sabotage}</style></html>`);
      await page.goto(`${server.url}/${scene.name}-${lang}`);
      if (lettersFirst(scene.html(lang)) !== scene.html(lang)) await page.waitForSelector('html[data-drawn]');
      /* A native select may keep the text it drew before its font arrived. It is laid out once more. */
      await page.evaluate(async () => {
        await document.fonts.ready;
        for (const select of document.querySelectorAll('select')) {
          select.style.setProperty('display', 'none');
          void select.offsetWidth;
          select.style.removeProperty('display');
        }
        /* The lists of the library ask a played server, which answers after 250 ms. */
        /* A grid measures itself once more about 200 ms after it was made, and drops rows. A picture taken at that moment differs. The list of attachments comes after 120 ms, the people of the record picker after 30 ms, a folder after 100 ms, and a document is read first. */
        if (document.querySelector('.slick-container, .grid-demo, .lz-attach-drop, .lz-picker, .lz-fm, .lz-doc')) await new Promise(done => {
          let timer = setTimeout(done, 500);
          new MutationObserver(() => { clearTimeout(timer); timer = setTimeout(done, 500); }).observe(document.body, { childList: true, subtree: true });
        });
        /* A small picture far down is fetched only when it comes near, and the whole page is drawn at once. */
        await Promise.all([...document.querySelectorAll('.lz-fm img')].map(async image => { image.loading = 'eager'; await image.decode().catch(() => {}); }));
      });
      for (const theme of themes.filter(one => !scene.themes || scene.themes.includes(one))) {
        /* With reduced motion the framework still changes colors over 1 ms, and the old ones stay for some frames until that starts. The picture waits for the end. */
        await page.evaluate(async t => {
          document.documentElement.dataset.lzTheme = t;
          await document.fonts.ready;
          const frame = () => new Promise(requestAnimationFrame);
          /* A transition that has ended can still be listed. */
          const moving = () => document.getAnimations().some(a => a instanceof CSSTransition && a.playState !== 'finished');
          for (let still = 0, frames = 0; still < 2; frames++) {
            if (frames > 300) throw new Error('The page does not come to rest after a change of theme.');
            await frame();
            still = moving() ? 0 : still + 1;
          }
        }, theme);
        pictures.set(`${scene.name}/${theme}-${lang}-${size.name}`, await page.screenshot({ fullPage: true, animations: 'disabled' }));
      }
    }
    await page.close();
  }));
  server.close();
  return pictures;
}

const write = (file, data) => { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, data); };
let code = 0;
const now = await capture(ROOT);
if (process.argv.includes('--self-test')) {
  /* One more theme shows that the color stays where it was planted. */
  const planted = await capture(ROOT, '[data-lz-theme=haly] body *{color:#c00!important}', ['haly', 'haly-red']);
  const plain = new Map([...now].filter(([name]) => planted.has(name)));
  const [equal, changed] = [await comparePictures(browser, now, await capture(ROOT)), await comparePictures(browser, plain, planted)];
  const good = now.size > 0 && !equal.changed.length && changed.changed.length === scenes(ROOT).length * LANGUAGES.length * SIZES.length && changed.changed.every(c => c.name.includes('/haly-ar') || c.name.includes('/haly-en'));
  console.log(good ? `visual, self-test: ${now.size} pictures repeat exactly and the planted color was found` : `FAIL visual self-test: ${equal.changed.length} differ without a change, ${changed.changed.length} found`);
  /* The color is planted on every text in Haly Teal, so that a new scene cannot hide it and no other theme may change. */
  const hit = new Set(changed.changed.map(c => c.name));
  if (!good) for (const name of plain.keys()) if (/\/haly-(ar|en)-/.test(name) !== hit.has(name)) console.log(`- ${hit.has(name) ? 'changed, but should not' : 'planted color not found'}: ${name}`);
  if (!good) for (const c of equal.changed) {
    console.log(`- drawn differently: ${c.name}, ${c.where}`);
    for (const part of ['before', 'now', 'marked']) write(path.join(OUT, 'self-test', part, `${c.name}.png`), c[part]);
  }
  code = good ? 0 : 1;
}
if (!code) {
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const [name, picture] of now) write(path.join(OUT, 'now', `${name}.png`), picture);
  const base = process.argv.includes('--base') ? await capture(path.resolve(arg('--base'))) : new Map();
  const r = await comparePictures(browser, base, now);
  for (const c of r.changed) for (const part of ['before', 'marked']) write(path.join(OUT, part, `${c.name}.png`), c[part]);
  const accepted = process.env.DESIGN_CHANGE === 'true';
  const summary = [`Visual regression: ${now.size} pictures, ${r.same} the same, ${r.changed.length} changed, ${r.missing.length} missing, ${r.added.length} new.`, ...r.changed.map(c => `- changed: ${c.name}, ${c.where}`), ...r.missing.map(m => `- missing: ${m}`)].join('\n');
  write(path.join(OUT, 'report.md'), `${summary}\n`);
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
  console.log(summary);
  code = (r.changed.length || r.missing.length) && !accepted ? 1 : 0;
  if (accepted) console.log('The label "design-change" is set: the differences are reported and do not stop the change.');
}
await browser.close();
process.exit(code);
