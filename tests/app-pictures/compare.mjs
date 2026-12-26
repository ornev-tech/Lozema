/* Compares the pictures of two versions of the application, drawn by "pnpm check:pages" into artifacts/pages/before and now.
   node tests/app-pictures/compare.mjs [--self-test]
   Marked pictures and a report go to artifacts/pages/. A wanted change is accepted by the label "design-change", as in tests/visual/. */
import fs from 'node:fs';
import path from 'node:path';
import { chromium } from 'playwright';
import { comparePictures } from '../lib/compare-pictures.mjs';
import { ROOT } from '../lib/source-files.mjs';

const OUT = path.join(ROOT, 'artifacts/pages');
const read = folder => new Map(fs.globSync('*/*.png', { cwd: path.join(OUT, folder) }).toSorted().map(file => [file.replaceAll(path.sep, '/').replace(/\.png$/, ''), fs.readFileSync(path.join(OUT, folder, file))]));
const browser = await chromium.launch();

if (process.argv.includes('--self-test')) {
  const page = await browser.newPage({ viewport: { width: 200, height: 100 } });
  const draw = async color => { await page.setContent(`<p style="color:${color}">Lozema</p>`); return page.screenshot(); };
  const [plain, planted] = [await draw('#000'), await draw('#c00')];
  const r = await comparePictures(browser, new Map([['same', plain], ['other', plain], ['gone', plain]]), new Map([['same', plain], ['other', planted], ['new', plain]]));
  const good = r.same === 1 && r.changed.length === 1 && r.changed[0].name === 'other' && r.missing[0] === 'gone' && r.added[0] === 'new';
  console.log(good ? 'pages, self-test: the planted color, a missing and a new picture were found' : 'FAIL pages self-test');
  await browser.close();
  process.exit(good ? 0 : 1);
}

const [before, now] = [read('before'), read('now')];
if (!now.size) throw new Error('There are no pictures in artifacts/pages/now. Run: pnpm check:pages');
const r = await comparePictures(browser, before, now);
await browser.close();
for (const c of r.changed) {
  const file = path.join(OUT, 'marked', `${c.name}.png`);
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, c.marked);
}
const accepted = process.env.DESIGN_CHANGE === 'true';
const summary = [`Pages of the application: ${now.size} pictures, ${r.same} the same, ${r.changed.length} changed, ${r.missing.length} missing, ${r.added.length} new.`, ...r.changed.map(c => `- changed: ${c.name}, ${c.where}`), ...r.missing.map(m => `- missing: ${m}`)].join('\n');
fs.writeFileSync(path.join(OUT, 'report.md'), `${summary}\n`);
if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, `${summary}\n`);
console.log(summary);
if (accepted) console.log('The label "design-change" is set: the differences are reported and do not stop the change.');
process.exit((r.changed.length || r.missing.length) && !accepted ? 1 : 0);
