import fs from 'node:fs';
import path from 'node:path';

/* Writes src/Lozema.Core/icons/library from icons.txt and the package @tabler/icons, which is not installed: `npm pack @tabler/icons`, unpack it, and name the folder here.
   What it writes is kept in the repository, so nobody needs the package to build. */
const ROOT = path.resolve(import.meta.dirname, '..');
const from = process.argv[2];
if (!from) throw new Error('Name the folder of the package @tabler/icons.');
const { version } = JSON.parse(fs.readFileSync(path.join(from, 'package.json'), 'utf8'));
const out = path.join(ROOT, 'src/Lozema.Core/icons/library');
const about = `/* Written by build/icons.mjs from icons.txt. The drawings are from Tabler Icons ${version}, MIT, Copyright Paweł Kuna, see THIRD-PARTY-NOTICES.md. */`;

const quote = text => `'${text.replaceAll('\\', '\\\\').replaceAll("'", "\\'")}'`;
const drawingOf = file => {
  const svg = fs.readFileSync(path.join(from, 'icons/outline', `${file}.svg`), 'utf8');
  if (/<(circle|rect|line|poly|ellipse|g)\b/.test(svg)) throw new Error(`${file} is drawn with more than paths.`);
  return [...svg.matchAll(/ d="([^"]+)"/g)].map(([, d]) => d).filter(d => d !== 'M0 0h24v24H0z').join('');
};

const groups = [];
for (const line of fs.readFileSync(path.join(out, 'icons.txt'), 'utf8').split('\n')) {
  if (!line || line.startsWith('#')) continue;
  const parts = line.replace(/^= /, '').split('|');
  if (line.startsWith('= ')) groups.push({ id: parts[0], title: parts.slice(1), icons: [] });
  else groups.at(-1).icons.push({ name: parts[0], path: drawingOf(parts[1]), words: [parts[2], parts[3]], turns: parts[4] === 'turn' });
}
for (const old of fs.readdirSync(out)) if (old.endsWith('.ts') && !old.endsWith('.test.ts')) fs.rmSync(path.join(out, old));
const write = (name, lines) => fs.writeFileSync(path.join(out, `${name}.ts`), `${[about, ...lines].join('\n')}\n`);
for (const { id, icons } of groups) write(id, [
  "import type { IconDrawing } from '../paths';", '',
  ...icons.map(({ name, path: d, turns }) => `export const ${name}: IconDrawing<${quote(name)}> = { name: ${quote(name)}, path: ${quote(d)}${turns ? ', turns: true' : ''} };`),
]);
write('icons', groups.map(({ id }) => `export * from './${id}';`));
write('all', [
  "import type { IconDrawing } from '../paths';", "import * as drawings from './icons';", '',
  '/** An icon with the words people look for, Arabic first. Behind a comma stands another word. */',
  "export interface LibraryIcon extends IconDrawing<keyof typeof drawings> { readonly words: readonly [ar: string, en: string] }",
  'export interface IconGroup { readonly id: string; readonly title: readonly [ar: string, en: string]; readonly icons: readonly LibraryIcon[] }', '',
  '/** Every further icon in its group, for a page or a field where people look for one. A page that only shows some takes them from `@lozema/core/icons`. */',
  'export const iconGroups: readonly IconGroup[] = [',
  ...groups.flatMap(({ id, title, icons }) => [
    `  { id: ${quote(id)}, title: [${title.map(quote).join(', ')}], icons: [`,
    ...icons.map(({ name, words }) => `    { ...drawings.${name}, words: [${words.map(quote).join(', ')}] },`),
    '  ] },',
  ]),
  '];',
]);
console.log(`icons: ${groups.reduce((sum, { icons }) => sum + icons.length, 0)} in ${groups.length} groups, from Tabler Icons ${version}`);
