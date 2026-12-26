/* Every restored NuGet package must have a license that an MIT project may ship.
   node tests/licenses/nuget-licenses.mjs [--self-test]   Run "dotnet restore" first. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { listFiles, readFile } from '../lib/source-files.mjs';
import { licenseOf } from './nuspec.mjs';

const ALLOWED = new Set(['MIT', 'Apache-2.0', 'BSD-2-Clause', 'BSD-3-Clause', 'PostgreSQL', 'MS-PL']);
const isAllowed = license => license.replace(/[()]/g, '').split(/\s+OR\s+/).some(o => o.split(/\s+AND\s+/).every(l => ALLOWED.has(l)));

if (process.argv.includes('--self-test')) {
  const spec = l => `<license type="expression">${l}</license>`;
  const good = isAllowed(licenseOf('x', spec('MIT'))) && !isAllowed(licenseOf('x', spec('GPL-3.0-only'))) && !isAllowed(licenseOf('x', '<license type="file">a.txt</license>'));
  console.log(good ? 'NuGet licenses, self-test: the planted licenses were refused' : 'FAIL NuGet licenses self-test');
  process.exit(good ? 0 : 1);
}
const packages = new Map();
for (const file of listFiles().filter(f => f.endsWith('packages.lock.json')))
  for (const framework of Object.values(JSON.parse(readFile(file)).dependencies))
    for (const [name, p] of Object.entries(framework)) if (p.resolved) packages.set(`${name} ${p.resolved}`, [name, p.resolved]);

const folder = process.env.NUGET_PACKAGES ?? path.join(os.homedir(), '.nuget/packages');
let failed = 0;
for (const [id, [name, version]] of packages) {
  const nuspec = path.join(folder, name.toLowerCase(), version.toLowerCase(), `${name.toLowerCase()}.nuspec`);
  const license = fs.existsSync(nuspec) ? licenseOf(name, fs.readFileSync(nuspec, 'utf8')) : 'not restored';
  if (!isAllowed(license)) { failed++; console.error(`FAIL ${id}: ${license}`); }
}
console.log(`NuGet licenses: ${packages.size} packages, ${failed} failed`);
process.exit(failed || !packages.size ? 1 : 0);
