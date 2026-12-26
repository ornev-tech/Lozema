/* The guides and the documents of the project say what is there: both languages carry the same code and the same parts, and no link, command or token is made up.
   node tests/guides/guides.mjs [--self-test]
   That the code compiles is checked by `pnpm check:packages`. */
import fs from 'node:fs';
import path from 'node:path';
import { GUIDES, ORDER, codeOf, headingsOf, readGuides, readMarkdown } from '../../docs/library/site/guides/guides.mjs';
import { ROOT } from '../lib/source-files.mjs';

const DOCUMENTS = ['README.md', 'README.ar.md', 'CONTRIBUTING.md', 'CHANGELOG.md', 'CHANGELOG.ar.md', 'SECURITY.md', 'examples/react-app/README.md', 'src/Lozema.Core/README.md', 'src/Lozema.React/README.md', 'src/Lozema.Bridge/README.md', 'docs/development/packages.md', ...['README', 'guide', 'react', 'reference', 'testing', 'operating', 'isolation', 'features', 'updates'].map(name => `docs/modules/${name}.md`), 'examples/modules/Announcements/README.md', 'docs/OWNER-BLOCKERS.md'];
/** What pnpm itself understands. Every other word after it has to be a script of package.json. */
const PNPM = new Set(['install', 'exec', 'add']);
const ONLINE = 'https://github.com/Lozema/Lozema/blob/develop/';
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const { scripts } = JSON.parse(read('package.json'));
const cssFiles = folder => fs.readdirSync(path.join(ROOT, folder), { recursive: true }).filter(file => file.endsWith('.css') && !file.startsWith('dist')).map(file => read(path.join(folder, file))).join('\n');
const tokens = new Set(`${cssFiles('src/Lozema.Core')}${cssFiles('src/Lozema.Bridge')}`.match(/--[\w-]+(?=\s*:)/g));

/** Faults that one document can have. `file` is its place from the root of the repository. */
function inDocument(file, text) {
  const wrong = [];
  for (const [, href] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
    const target = href.startsWith(ONLINE) ? path.join(ROOT, href.slice(ONLINE.length).split('#')[0]) : /^(https?:|#)/.test(href) ? null : path.resolve(ROOT, path.dirname(file), href.split('#')[0]);
    if (target && !fs.existsSync(target)) wrong.push(`${file}: the link ${href} leads nowhere`);
  }
  for (const [, word] of text.matchAll(/(?:^|`)pnpm ([a-z][\w:-]*)/gm)) if (!PNPM.has(word) && !scripts[word]) wrong.push(`${file}: there is no "pnpm ${word}"`);
  for (const [token] of text.matchAll(/--(?:lozema|lz)-[\w-]+/g)) if (!token.endsWith('-') && !tokens.has(token)) wrong.push(`${file}: there is no token ${token}`);
  return wrong;
}

/** Differences between the Arabic and the English text of a guide. */
function betweenLanguages(name, ar, en) {
  const wrong = [];
  if (JSON.stringify(codeOf(ar)) !== JSON.stringify(codeOf(en))) wrong.push(`${name}: the code differs between Arabic and English`);
  const levels = text => headingsOf(text).map(one => one.level).join();
  if (levels(ar) !== levels(en)) wrong.push(`${name}: the headings differ between Arabic and English`);
  return wrong;
}

if (process.argv.includes('--self-test')) {
  const planted = [
    inDocument('README.md', '[a](docs/none.md)'),
    inDocument('README.md', `[a](${ONLINE}docs/none.md)`),
    inDocument('README.md', '`pnpm nothing`'),
    inDocument('README.md', 'var(--lozema-nothing)'),
    betweenLanguages('a', '# a\n```ts\n1\n```', '# a\n```ts\n2\n```'),
    betweenLanguages('a', '# a\n## b', '# a\n### b'),
  ];
  if (planted.some(found => found.length !== 1)) throw new Error(`guides: a planted fault was not found: ${JSON.stringify(planted)}`);
  if (inDocument('README.md', '[a](LICENSE) `pnpm build` var(--lozema-space-2)').length) throw new Error('guides: a right document counts as wrong');
  console.log('guides: finds all six planted faults');
} else {
  const wrong = DOCUMENTS.flatMap(file => inDocument(file, read(file)));
  for (const language of ['ar', 'en']) {
    const there = fs.readdirSync(path.join(GUIDES, language)).map(file => file.replace(/\.md$/, ''));
    for (const name of [...there, ...ORDER]) if (!there.includes(name) || !ORDER.includes(name)) wrong.push(`docs/guides/${language}/${name}.md is missing, or guides.mjs does not name it`);
    for (const name of ORDER) wrong.push(...inDocument(`docs/guides/${language}/${name}.md`, readMarkdown(language, name)));
  }
  for (const name of ORDER) wrong.push(...betweenLanguages(name, readMarkdown('ar', name), readMarkdown('en', name)));
  for (const { name, html, headings } of readGuides()) {
    for (const language of ['ar', 'en']) {
      if (html[language].includes('<!--') && !html[language].includes('&lt;!--')) wrong.push(`${name}: a comment stays in the page`);
      if (new Set(headings[language].map(one => one.id)).size !== headings[language].length) wrong.push(`${name}: two headings have one id`);
    }
  }
  if (wrong.length) {
    console.error([...new Set(wrong)].join('\n'));
    process.exit(1);
  }
  console.log(`guides: ${ORDER.length} guides in two languages and ${DOCUMENTS.length} documents, every link, command and token exists`);
}
