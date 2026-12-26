/* Puts the pictures of make.mjs, the open visual decisions, the records for F-002 and the steps for real devices on one page.
   node tests/review/page.mjs <folder of make.mjs> [folder of audit examples]   writes index.html and pictures-*.js into <folder>/page
   The page has to work by itself, so pictures travel as text in one script for each section, which the page loads when a person comes near it. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/source-files.mjs';
import { DECISIONS, SECTIONS, STAGING, STEPS } from './words.mjs';

const [, , from, audit] = process.argv;
if (!from) throw new Error('Name the folder that make.mjs wrote');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const said = read('docs/PENDING-OWNER-VISUAL-REVIEW.md').split(/^## Decided/m)[0].split(/^## Open/m)[1];
const open = [...said.matchAll(/^### (\d+)\. [\s\S]*?(?=^### |$(?![\s\S]))/gm)].map(([text, number]) => ({ number, pictures: [...text.matchAll(/\]\((review\/[^)]+)\)/g)].map(([, file]) => file), where: /https:\/\/staging\.lozema\.com\/\S*?(?=[,\s]|$)/.exec(text)?.[0] }));
const missing = open.filter(({ number }) => number !== '1' && !DECISIONS[number]).map(({ number }) => number);
const over = Object.keys(DECISIONS).filter(number => !open.some(one => one.number === number));
if (missing.length || over.length) throw new Error(`words.mjs does not follow the open decisions. Missing: ${missing.join(' ') || 'none'}. Not open: ${over.join(' ') || 'none'}`);
const steps = read('docs/design-system/device-checklist.md').match(/^\| \d+ \|/gm).length;
if (steps !== STEPS.flatMap(([, list]) => list).length) throw new Error(`The device checklist has ${steps} steps, words.mjs has others`);

const out = path.join(from, 'page');
fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });
const coded = file => `data:image/${path.extname(file).slice(1).replace('jpg', 'jpeg')};base64,${fs.readFileSync(file, 'base64')}`;
/* At most 3 MB in one script, so that a phone has something to show soon. */
const packs = [];
let pack = {}, size = 0;
const close = () => { if (size) { fs.writeFileSync(path.join(out, `pictures-${packs.length}.js`), `take(${JSON.stringify(pack)})`); packs.push(Object.keys(pack)); } pack = {}; size = 0; };
const add = (id, file) => {
  const picture = coded(file);
  if (size + picture.length > 3e6) close();
  pack[id] = picture;
  size += picture.length;
};

const components = JSON.parse(fs.readFileSync(path.join(from, 'components.json'), 'utf8'));
const place = one => { const at = SECTIONS.findIndex(([, groups]) => groups.test(one.group)); return at < 0 ? SECTIONS.length : at; };
const pictures = new Set(fs.readdirSync(path.join(from, 'pictures')).map(file => file.slice(0, -4)));
const shown = components.map(one => ({ name: one.name, ar: one.title.ar, en: one.title.en, section: place(one), kind: one.adds.length ? 'new' : one.group === 'patterns' ? 'page' : one.ids.length ? 'old' : 'more', codes: [...one.ids, ...one.adds], pictures: [...pictures].filter(id => id === `${one.name}-ar` || id === `${one.name}-en` || id.startsWith(`${one.name}-ar-`)) }))
  .toSorted((a, b) => a.section - b.section);
for (const one of shown) for (const id of one.pictures) add(id, path.join(from, 'pictures', `${id}.jpg`));
close();
const changes = fs.existsSync(path.join(from, 'before')) ? fs.readdirSync(path.join(from, 'before')).filter(file => file.endsWith('-before.jpg')).map(file => file.slice(0, -'-before.jpg'.length)) : [];
for (const name of changes) for (const side of ['before', 'after']) add(`${name}-${side}`, path.join(from, 'before', `${name}-${side}.jpg`));
close();
const small = path.join(from, 'decisions');
for (const { pictures: files } of open) for (const file of files) { const name = path.basename(file, '.png'); add(name, fs.existsSync(path.join(small, `${name}.jpg`)) ? path.join(small, `${name}.jpg`) : path.join(ROOT, 'docs', file)); }
close();
/* A change shows an old and a new value, so changes come first. */
const records = audit ? fs.readdirSync(audit).filter(file => file.endsWith('.json')).toSorted((a, b) => Number(!a.includes('update')) - Number(!b.includes('update')) || a.localeCompare(b)).map(file => file.slice(0, -5)) : [];
for (const name of records) add(`record-${name}`, path.join(audit, `${name}.png`));
close();

const data = {
  staging: STAGING, sections: [...SECTIONS.map(([title]) => title), 'مكونات أخرى'], components: shown, packs, changes, steps: STEPS,
  decisions: open.filter(({ number }) => number !== '1').map(({ number, pictures: files, where }) => ({ number, where, words: DECISIONS[number], pictures: files.map(file => path.basename(file, '.png')) })).toSorted((a, b) => Number(Boolean(a.words[4])) - Number(Boolean(b.words[4]))),
  records: records.map(name => ({ name, entry: JSON.parse(fs.readFileSync(path.join(audit, `${name}.json`), 'utf8')) })),
};
/* "<" would end the script early. */
fs.writeFileSync(path.join(out, 'index.html'), read('tests/review/page.html').replace('"DATA"', () => JSON.stringify(data).replaceAll('<', String.raw`\u003c`)));
console.log(`${shown.length} components (${shown.filter(one => one.kind === 'new').length} new), ${changes.length} changes, ${data.decisions.length} decisions, ${records.length} records, ${steps} steps, ${packs.length} scripts`);
