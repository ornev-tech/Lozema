/* The list of parts (SBOM) that comes with a release, in the form CycloneDX 1.6: every npm package inside the built files (build/build.mjs
   refuses one that is not in the table of THIRD-PARTY-NOTICES.md, so the names are read there) or installed with them,
   every NuGet package of the libraries and of the admin application, and the two fonts. Two runs give the same file.
   Run "pnpm install" and "dotnet restore" first.
   node tests/licenses/sbom.mjs [--self-test] */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listFiles, readFile, ROOT } from '../lib/source-files.mjs';
import { licenseOf } from './nuspec.mjs';

const OUT = path.join(ROOT, 'artifacts/lozema.cdx.json');
const FONTS = ['Poppins', 'IBM Plex Sans Arabic'];
/** Examples of modules and tests are not part of a release. */
const isShipped = file => /^(src\/|examples\/Lozema\.Admin\/)/.test(file);
/* One name is an id, two with a word between them are an expression. */
const licensed = license => /\s/.test(license) ? [{ expression: license }] : [{ license: { id: license } }];

/** The names in the table of npm packages that ship. */
const shippedNames = notices => new Set([...notices.split('\n## npm packages that ship')[1].split('\n## ')[0].matchAll(/^\| (`.*?) \|/gm)].flatMap(([, cell]) => [...cell.matchAll(/`([^`]+)`/g)].map(([, name]) => name)));

function npmParts(licenses, lock, shipped) {
  const parts = Object.entries(licenses).flatMap(([license, packages]) => packages.flatMap(({ name, versions }) => versions.filter(() => shipped.has(name)).map(version => {
    const purl = `pkg:npm/${name.replace('@', '%40')}@${version}`, at = lock.indexOf(`\n  '${name}@${version}':\n`) >= 0 ? `\n  '${name}@${version}':\n` : `\n  ${name}@${version}:\n`;
    const integrity = lock.includes(at) ? lock.slice(lock.indexOf(at)).match(/integrity: sha512-([\w+/=]+)/)?.[1] : undefined;
    if (!integrity) throw new Error(`${name} ${version} has no checksum in pnpm-lock.yaml`);
    return { type: 'library', 'bom-ref': purl, name, version, hashes: [{ alg: 'SHA-512', content: Buffer.from(integrity, 'base64').toString('hex') }], licenses: licensed(license), purl };
  })));
  for (const name of shipped) if (!parts.some(part => part.name === name)) throw new Error(`${name} is in THIRD-PARTY-NOTICES.md but not installed`);
  return parts;
}

function nugetParts(locks, readLicense) {
  const parts = new Map();
  for (const lock of locks) for (const framework of Object.values(lock.dependencies)) for (const [name, { resolved: version }] of Object.entries(framework)) if (version) {
    const purl = `pkg:nuget/${name}@${version}`;
    parts.set(purl, { type: 'library', 'bom-ref': purl, name, version, licenses: licensed(readLicense(name, version)), purl });
  }
  return [...parts.values()];
}

const listOf = (version, parts) => ({
  $schema: 'http://cyclonedx.org/schema/bom-1.6.schema.json', bomFormat: 'CycloneDX', specVersion: '1.6', version: 1,
  metadata: { component: { type: 'framework', 'bom-ref': 'lozema', name: 'Lozema', version, licenses: licensed('MIT') } },
  components: parts.toSorted((a, b) => a['bom-ref'] < b['bom-ref'] ? -1 : 1),
});

if (process.argv.includes('--self-test')) {
  const lock = "\n  '@a/b@1.0.0':\n    resolution: {integrity: sha512-AAEC}\n\n  c@2.0.0:\n    resolution: {integrity: sha512-AwQF}\n";
  const one = name => ({ MIT: [{ name, versions: name === 'c' ? ['2.0.0'] : ['1.0.0'] }] });
  const names = shippedNames('## Fonts\n| `Font` | x |\n## npm packages that ship to users\n\n| Name | License |\n| --- | --- |\n| `@a/b`, `c` 2.0.0 | MIT, not `d` |\n\n## NuGet\n| `X` | MIT |');
  const isRefused = (name, shipped) => { try { npmParts(one(name), lock, new Set([shipped])); return false; } catch { return true; } };
  const [scoped] = npmParts(one('@a/b'), lock, new Set(['@a/b'])), [plain] = npmParts(one('c'), lock, new Set(['c']));
  const nuget = nugetParts([{ dependencies: { net: { X: { resolved: '1.0.0' }, 'lozema.core': { type: 'Project' } } } }, { dependencies: { net: { X: { resolved: '1.0.0' } } } }], () => 'MIT OR Apache-2.0');
  const good = [...names].join() === '@a/b,c' && isRefused('missing', 'missing') && isRefused('c', 'gone') && scoped.purl === 'pkg:npm/%40a/b@1.0.0' && scoped.hashes[0].content === '000102' && plain.hashes[0].content === '030405' && !npmParts(one('c'), lock, new Set()).length
    && nuget.length === 1 && nuget[0].licenses[0].expression === 'MIT OR Apache-2.0' && isShipped('src/Lozema.Bridge/packages.lock.json') && !isShipped('tests/dotnet/x/packages.lock.json');
  console.log(good ? 'list of parts, self-test: a part without a checksum and one that is not installed were refused, and nothing is listed twice' : 'FAIL list of parts self-test');
  process.exit(good ? 0 : 1);
}

const packages = process.env.NUGET_PACKAGES ?? path.join(os.homedir(), '.nuget/packages');
const npm = npmParts(JSON.parse(execFileSync('pnpm', ['licenses', 'list', '-r', '--json'], { cwd: ROOT, maxBuffer: 1 << 26 }).toString()), readFile('pnpm-lock.yaml'), shippedNames(readFile('THIRD-PARTY-NOTICES.md')));
const nuget = nugetParts(listFiles().filter(file => file.endsWith('packages.lock.json') && isShipped(file)).map(file => JSON.parse(readFile(file))),
  (name, version) => licenseOf(name, fs.readFileSync(path.join(packages, name.toLowerCase(), version.toLowerCase(), `${name.toLowerCase()}.nuspec`), 'utf8')));
const fonts = FONTS.map(name => ({ type: 'file', 'bom-ref': `font:${name}`, name, licenses: licensed('OFL-1.1') }));
const unknown = nuget.filter(part => part.licenses[0].license?.id === 'unknown');
if (!npm.length || !nuget.length || unknown.length) { console.error(`FAIL ${unknown.map(part => part.name).join(', ') || 'no packages found'}: no license`); process.exit(1); }
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, `${JSON.stringify(listOf(JSON.parse(readFile('src/Lozema.Core/package.json')).version, [...npm, ...nuget, ...fonts]), null, 2)}\n`);
console.log(`list of parts: ${npm.length} npm packages, ${nuget.length} NuGet packages, ${fonts.length} fonts, written to artifacts/lozema.cdx.json`);
