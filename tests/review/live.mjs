/* Puts the working library into the owner's review page: every component, the Playground, the theme editor and the data grid, in Arabic and English.
   The site has more than 1,500 files and an artifact takes few, so the text of the pages stands in packs and all scripts in one file. One small page of
   each folder, page.html?Button, puts the page together again. Nothing of the library is changed.
   node tests/review/live.mjs <folder>, after pnpm build --web */
import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import { ROOT } from '../lib/source-files.mjs';

const [, , folder] = process.argv;
if (!folder) throw new Error('Use: node tests/review/live.mjs <folder>');
const site = path.join(ROOT, 'docs/library/dist/site'), out = path.join(folder, 'live');
const PACKS = 10;
const packOf = name => [...name].reduce((sum, letter) => (sum * 31 + letter.charCodeAt(0)) % 9973, 7) % PACKS;
fs.rmSync(out, { recursive: true, force: true });

/* Runs in the page. It is written as text into page.html, so it takes nothing from here. */
const loader = `
const PACKS = ${PACKS}, packOf = ${packOf.toString()};
history.scrollRestoration = 'manual';
const name = decodeURIComponent(location.search.slice(1)) || 'index';
const pageAt = address => address.replace(/^((?:[.][.][/])*(?:[\\w-]+[/])*)([\\w-]+)[.]html(?=$|[?#])/, (whole, way, one) => (one === 'page' ? whole : way + 'page.html?' + one));
/* Links inside the library stay in it, all others open outside. */
document.addEventListener('click', event => {
  const link = event.target.closest?.('a[href]'), to = link?.getAttribute('href');
  if (!to || to.startsWith('#')) return;
  if (/^https?:/.test(to)) link.target = '_blank'; else link.setAttribute('href', pageAt(to));
}, true);
const script = attributes => new Promise(done => { const one = Object.assign(document.createElement('script'), attributes); one.onload = one.onerror = done; document.body.append(one); });
try {
  const pack = await (await fetch('pack-' + packOf(name) + '.json')).json();
  if (!pack[name]) throw new Error('There is no page ' + name);
  const page = new DOMParser().parseFromString(pack[name], 'text/html');
  for (const { name: key, value } of page.documentElement.attributes) document.documentElement.setAttribute(key, value);
  for (const { name: key, value } of page.body.attributes) document.body.setAttribute(key, value);
  document.title = page.title;
  const scripts = [...page.querySelectorAll('script[src]')].map(one => ({ src: one.getAttribute('src').split('?')[0], isModule: one.type === 'module' }));
  for (const one of page.querySelectorAll('script[src], link[rel=modulepreload], noscript')) one.remove();
  const sheets = [...page.head.querySelectorAll('link')].map(one => { const link = document.importNode(one, true); link.setAttribute('href', link.getAttribute('href').split('?')[0]); const ready = new Promise(done => { link.onload = link.onerror = done; }); document.head.append(link); return link.rel === 'stylesheet' && link.media !== 'print' ? ready : null; });
  await Promise.race([Promise.all(sheets), new Promise(done => setTimeout(done, 8000))]);
  document.body.replaceChildren(...[...page.body.childNodes].map(one => document.importNode(one, true)));
  for (const one of scripts.filter(one => !one.isModule)) await script({ src: one.src });
  const { start } = await import(WAY + 'assets/all.js');
  for (const one of scripts.filter(one => one.isModule)) {
    const file = one.src.split('/').at(-1);
    await (start[file] ? start[file]() : import(WAY + 'assets/' + file));
  }
  const place = /^#[\\w-]+$/.test(location.hash) && document.getElementById(location.hash.slice(1));
  if (place) place.scrollIntoView(); else scrollTo(0, 0);
} catch (error) {
  document.body.textContent = String(error);
}`;

const folders = ['ar', 'en', 'ar/stage', 'en/stage', 'ar/guides', 'en/guides'];
const scripts = new Set(), files = new Set(['pages.json', 'coverage.json', 'assets/search-ar.json', 'assets/search-en.json']);
let pages = 0;
for (const one of folders) {
  const packs = Array.from({ length: PACKS }, () => ({}));
  const way = '../'.repeat(one.split('/').length);
  for (const file of fs.readdirSync(path.join(site, one)).filter(name => name.endsWith('.html'))) {
    const name = path.basename(file, '.html');
    const text = fs.readFileSync(path.join(site, one, file), 'utf8').replace(/<link rel="modulepreload"[^>]*>\n?/g, '');
    for (const [, address] of text.matchAll(/<(?:link|script|img)\b[^>]*?(?:href|src)="([^"#?]+)/g)) {
      const at = path.posix.normalize(path.posix.join(one, address));
      if (/^https?:|\/$/.test(address) || !fs.existsSync(path.join(site, at))) continue;
      if (/^assets\/.*\.js$/.test(at) && !at.includes('everything-')) scripts.add(path.basename(at));
      else files.add(at);
    }
    packs[packOf(name)][name] = text;
    pages++;
  }
  fs.mkdirSync(path.join(out, one), { recursive: true });
  packs.forEach((pack, at) => fs.writeFileSync(path.join(out, one, `pack-${at}.json`), JSON.stringify(pack)));
  fs.writeFileSync(path.join(out, one, 'page.html'), `<!DOCTYPE html>
<html lang="ar" dir="rtl">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>Lozema</title></head>
<body><script type="module">const WAY = ${JSON.stringify(way)};${loader}</script></body>
</html>
`);
}

/* What the styles take: fonts and pictures. The framework and the pictures of the examples come whole. */
for (const file of files) {
  if (!file.endsWith('.css')) continue;
  for (const [, address] of fs.readFileSync(path.join(site, file), 'utf8').matchAll(/(?:url\(|@import (?!url))["']?([^"')]+)/g)) {
    const at = path.posix.join(path.posix.dirname(file), address.split(/[?#]/)[0]);
    if (!address.startsWith('data:') && fs.existsSync(path.join(site, at))) files.add(at);
  }
}
/* The page with every component is one large script of its own, and takes the core beside it. */
for (const one of fs.readdirSync(path.join(site, 'assets')).filter(name => /^lozema-core-\w+\.js$/.test(name))) files.add(`assets/${one}`);
for (const one of fs.readdirSync(path.join(site, 'assets/pictures'))) files.add(`assets/pictures/${one}`);

/* A frame finds its page behind the question mark. */
const toPage = text => text.replace(/`stage\/\$\{([\w.]+)\}\.html/g, (_, name) => `\`stage/page.html?\${${name}}`);
let frames = 0;
await build({
  stdin: { contents: `export const start = { ${[...scripts].map(name => `${JSON.stringify(name)}: () => import(${JSON.stringify(`./${name}`)})`).join(', ')} };`, resolveDir: path.join(site, 'assets'), loader: 'js' },
  outfile: path.join(out, 'assets/all.js'), bundle: true, format: 'esm', minify: true, charset: 'utf8', legalComments: 'none', target: 'es2022', logLevel: 'warning',
  plugins: [{ name: 'frames', setup: one => one.onLoad({ filter: /\.js$/ }, ({ path: file }) => { const text = fs.readFileSync(file, 'utf8'), changed = toPage(text); if (changed !== text) frames++; return { contents: changed, loader: 'js' }; }) }],
});
if (frames < 2) throw new Error('The frames of the Playground and of the theme editor were not found in the scripts');
for (const one of files) {
  fs.mkdirSync(path.dirname(path.join(out, one)), { recursive: true });
  fs.copyFileSync(path.join(site, one), path.join(out, one));
}
const all = fs.globSync('**/*.*', { cwd: out });
console.log(`${pages} pages in ${all.length} files, ${(all.reduce((sum, one) => sum + fs.statSync(path.join(out, one)).size, 0) / 1e6).toFixed(1)} MB, all.js ${(fs.statSync(path.join(out, 'assets/all.js')).size / 1e6).toFixed(1)} MB`);
