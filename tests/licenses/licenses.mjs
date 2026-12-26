/* Every installed npm package must have a license that an MIT project may ship or build with,
   and every package that ships to users must be named in THIRD-PARTY-NOTICES.md.
   node tests/licenses/licenses.mjs [--self-test] */
import { execFileSync } from 'node:child_process';
import { readFile, ROOT } from '../lib/source-files.mjs';

const ALLOWED = new Set(['MIT', 'MIT-0', 'ISC', 'BSD-2-Clause', 'BSD-3-Clause', '0BSD', 'Apache-2.0', 'BlueOak-1.0.0', 'CC0-1.0', 'Unlicense', 'Python-2.0', 'OFL-1.1']);
/* Tools that run during development only and are never part of a Lozema package. */
const DEVELOPMENT_ONLY = new Map([['axe-core', 'MPL-2.0'], ['lightningcss', 'MPL-2.0'], ['caniuse-lite', 'CC-BY-4.0']]);

const isAllowed = (name, license) => {
  const options = license.replace(/[()]/g, '').split(/\s+OR\s+/);
  if (options.some(o => o.split(/\s+AND\s+/).every(l => ALLOWED.has(l)))) return true;
  return [...DEVELOPMENT_ONLY].some(([n, l]) => l === license && (name === n || name.startsWith(`${n}-`)));
};
if (process.argv.includes('--self-test')) {
  const good = !isAllowed('x', 'GPL-3.0') && !isAllowed('x', 'MPL-2.0') && isAllowed('x', '(MIT OR GPL-3.0)');
  console.log(good ? 'licenses, self-test: the planted license was refused' : 'FAIL licenses self-test');
  process.exit(good ? 0 : 1);
}
const list = args => {
  const out = execFileSync('pnpm', ['licenses', 'list', '-r', '--json', ...args], { cwd: ROOT, maxBuffer: 1 << 26 }).toString();
  if (!out.trim().startsWith('{')) return [];
  return Object.entries(JSON.parse(out)).flatMap(([license, packages]) => packages.map(p => ({ license, name: p.name })));
};
const packages = list([]);
if (!packages.length) { console.error('FAIL no packages found. Run pnpm install first.'); process.exit(1); }
const notices = readFile('THIRD-PARTY-NOTICES.md');
const bad = [
  ...packages.filter(p => !isAllowed(p.name, p.license)).map(p => `${p.name}: license ${p.license} is not allowed`),
  ...list(['--prod']).filter(p => !p.name.startsWith('@lozema/') && !notices.includes(`\`${p.name}\``)).map(p => `${p.name} ships to users but is not in THIRD-PARTY-NOTICES.md`),
  ...list(['--prod']).filter(p => DEVELOPMENT_ONLY.has(p.name)).map(p => `${p.name} is allowed for development only`),
];
for (const b of bad) console.error(`FAIL ${b}`);
console.log(`licenses: ${packages.length} packages, ${bad.length} failed`);
process.exit(bad.length ? 1 : 0);
