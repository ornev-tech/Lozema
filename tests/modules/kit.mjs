/* What docs/modules/react.md says about the folder kit is what the application has: the versions, the names, and the way with TypeScript, which is built here from the text of the page.
   node tests/modules/kit.mjs   after `pnpm build --web` */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { codeOf } from '../../docs/library/site/guides/guides.mjs';
import { ROOT } from '../lib/source-files.mjs';

const PAGE = 'docs/modules/react.md';
const text = fs.readFileSync(path.join(ROOT, PAGE), 'utf8');
const kit = JSON.parse(fs.readFileSync(path.join(ROOT, 'examples/Lozema.Admin/wwwroot/host/kit/kit.json'), 'utf8'));
const wrong = [];

const said = name => new RegExp(`^\\| ${name}[^|]*\\| ([\\d.]+) \\|`, 'm').exec(text)?.[1];
for (const [name, version] of [['React and React DOM', kit.versions.react], ['`@lozema/core`', kit.versions.lozema], ['SleekGrid', kit.versions.sleekgrid]])
  if (said(name) !== version) wrong.push(`${PAGE} says ${name} ${said(name)}, and the kit has ${version}`);

const packages = ['Core', 'React', 'Bridge'].map(name => JSON.parse(fs.readFileSync(path.join(ROOT, `src/Lozema.${name}/package.json`), 'utf8')));
for (const { name, version } of packages) if (version !== kit.versions.lozema) wrong.push(`${name} is ${version}, and the kit says ${kit.versions.lozema}`);

/* Every name that the page or the example writes out. */
const example = fs.readFileSync(path.join(ROOT, 'examples/modules/Announcements/src/web/search.js'), 'utf8') + fs.readFileSync(path.join(ROOT, 'examples/modules/Announcements/src/AnnouncementsModule.cs'), 'utf8');
const named = new Set([...`${text}${example}`.matchAll(/kit\/([@\w/.-]+\.(?:js|css))/g)].map(([, name]) => name));
for (const [, name] of text.matchAll(/`((?:react|@lozema|@serenity-is)[\w/@.-]*\.js)`/g)) named.add(name);
if (named.size < 10) wrong.push(`Only ${named.size} names were found in ${PAGE}, so this check reads it wrongly`);
for (const name of named) if (!kit.files[name]) wrong.push(`There is no ./kit/${name}`);

/* The way with TypeScript. The folder lies in the repository, where the packages are found as after `npm install`. */
const place = path.join(ROOT, 'artifacts/kit-guide');
fs.rmSync(place, { recursive: true, force: true });
fs.mkdirSync(path.join(place, 'pages'), { recursive: true });
const blocks = codeOf(text);
const script = blocks.find(({ lang, text: code }) => lang === 'js' && code.includes("from 'esbuild'"));
const source = blocks.find(({ lang }) => lang === 'tsx');
fs.writeFileSync(path.join(place, 'build.mjs'), script.text);
fs.writeFileSync(path.join(place, 'pages/tasks.tsx'), source.text);
execFileSync(process.execPath, ['build.mjs'], { cwd: place, stdio: 'inherit' });
const built = fs.readFileSync(path.join(place, 'src/web/tasks.js'), 'utf8');
const imports = [...built.matchAll(/from\s*"([^"]+)"/g)].map(([, from]) => from);
if (imports.length < 4) wrong.push(`The example with TypeScript imports only ${imports.join(', ')}`);
for (const from of imports) if (!from.startsWith('./kit/') || !kit.files[from.slice(6)]) wrong.push(`The example with TypeScript imports ${from}, which the kit does not have`);
if (built.length > 5000) wrong.push(`The example with TypeScript has ${built.length} bytes, so a component was built into it`);
fs.rmSync(place, { recursive: true });

if (wrong.length) {
  console.error(wrong.join('\n'));
  process.exit(1);
}
console.log(`kit: ${named.size} names, the versions and the example with TypeScript fit ${Object.keys(kit.files).length} files`);
