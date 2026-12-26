/* What a page of the component library may load when it opens. node tests/budgets/library.mjs [--self-test]   Build first.
   The limits stand in library.json with the reason for each. Sizes are compressed bytes, as the staging server sends them. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { readFile, ROOT } from '../lib/source-files.mjs';

const SITE = path.join(ROOT, 'docs/library/dist/site');
const sizes = new Map();
const sizeOf = file => {
  if (!sizes.has(file)) sizes.set(file, zlib.gzipSync(fs.readFileSync(file), { level: 9 }).length);
  return sizes.get(file);
};
/** The files that the head and the end of a page name. */
export const namedIn = html => [...html.matchAll(/<(?:script|link)\b[^>]*?\b(?:src|href)="([^"?#]+\.(?:js|css))(?:\?[^"]*)?"[^>]*>/g)].map(([tag, file]) => ({ file, isPrint: tag.includes('media="print"') }));
/** A script and all that it imports at once. What it names and the page does not is found too. */
const withImports = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, from] of fs.readFileSync(file, 'utf8').matchAll(/\b(?:from|import)\s*"(\.[^"]+)"/g)) withImports(path.resolve(path.dirname(file), from), seen);
  return seen;
};
const loadedBy = page => {
  const named = namedIn(fs.readFileSync(page, 'utf8')).filter(({ isPrint }) => !isPrint).map(({ file }) => path.resolve(path.dirname(page), file));
  return new Set(named.flatMap(file => (file.includes(`${path.sep}assets${path.sep}`) && file.endsWith('.js') ? [...withImports(file)] : [file])));
};
/** The page and its frame together: they share their files. */
const weigh = pages => {
  const files = [...new Set(pages.flatMap(page => [...loadedBy(page)]))];
  const isOfFramework = file => file.includes(`${path.sep}framework${path.sep}`);
  const sum = (end, which) => files.filter(file => file.endsWith(end) && which(file)).reduce((all, file) => all + sizeOf(file), 0);
  return { files, scripts: sum('.js', file => !isOfFramework(file)), styles: sum('.css', file => !isOfFramework(file)), framework: sum('', isOfFramework) };
};
const over = (weight, limit) => Object.entries(limit).filter(([kind, most]) => typeof most === 'number' && weight[kind] > most).map(([kind, most]) => `${kind} ${weight[kind]} of at most ${most}`);

if (process.argv.includes('--self-test')) {
  const planted = [
    over({ scripts: 11, styles: 1 }, { scripts: 10, styles: 1 }).length === 1 && !over({ scripts: 10, styles: 1 }, { scripts: 10, styles: 1, why: '' }).length,
    namedIn('<link rel="modulepreload" href="../assets/a.js"><link rel="stylesheet" href="../assets/b.css?v=1"><script type="module" src="c.js"></script>').length === 3,
  ];
  console.log(planted.every(Boolean) ? 'library budgets, self-test: a planted overrun was found' : 'FAIL library budgets self-test');
  process.exit(planted.every(Boolean) ? 0 : 1);
}
const { kinds, pages: own, heavy } = JSON.parse(readFile('tests/budgets/library.json'));
const { pages: parts } = JSON.parse(fs.readFileSync(path.join(SITE, 'pages.json'), 'utf8'));
let failed = 0;
const heaviest = new Map();
for (const lang of ['ar', 'en']) {
  const at = name => path.join(SITE, lang, `${name}.html`);
  const all = [
    ...fs.readdirSync(path.join(SITE, lang)).filter(file => file.endsWith('.html')).map(file => file.slice(0, -5)).filter(name => !parts.some(part => part.name === name)).map(name => ({ name, kind: own[name] ?? 'text', files: [at(name)] })),
    ...fs.readdirSync(path.join(SITE, lang, 'guides')).map(file => ({ name: `guides/${file.slice(0, -5)}`, kind: 'guide', files: [at(`guides/${file.slice(0, -5)}`)] })),
    { name: 'stage/all-components', kind: own['stage/all-components'], files: [at('stage/all-components')] },
    ...parts.map(({ name, group, framework }) => ({ name, kind: own[name] ?? (framework ? 'framework' : group === 'patterns' ? 'pattern' : 'component'), files: [at(name), at(`stage/${name}`)] })),
  ];
  for (const { name, kind, files } of all) {
    const weight = weigh(files);
    const problems = over(weight, kinds[kind]);
    /* Heavy parts stand only on the pages that show them. */
    if (name === 'Button') for (const [what, sign] of Object.entries(heavy)) if (weight.files.some(file => file.endsWith('.js') && fs.readFileSync(file, 'utf8').includes(sign))) problems.push(`it loads ${what}`);
    if (problems.length) { failed++; console.log(`FAIL ${lang}/${name} (${kind}): ${problems.join(', ')}`); }
    if (weight.scripts > (heaviest.get(kind)?.scripts ?? -1)) heaviest.set(kind, { name: `${lang}/${name}`, ...weight });
  }
}
for (const [kind, { name, scripts, styles, framework }] of heaviest) console.log(`${over({ scripts, styles, framework }, kinds[kind]).length ? 'FAIL' : 'ok  '} ${kind}: heaviest is ${name}, scripts ${scripts} of ${kinds[kind].scripts}, styles ${styles} of ${kinds[kind].styles}${framework ? `, framework ${framework} of ${kinds[kind].framework}` : ''}`);
process.exit(failed ? 1 : 0);
