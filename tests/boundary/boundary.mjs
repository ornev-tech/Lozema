/* The border of the public repository. Nothing private enters it, and it names only the repositories and hosts that the owner approved.
   Every private project is called Lozema.Enterprise.*, and every private source file carries the mark below in its first lines, so both are found here.
   node tests/boundary/boundary.mjs [--self-test] */
import { listFiles, readFile } from '../lib/source-files.mjs';

const HOSTS = new Set(['lozema.com', 'staging.lozema.com', 'console.lozema.com']);
/* The ends of names that could be registered. A module may well be called lozema.crm. */
const DOMAINS = new Set(['com', 'net', 'org', 'io', 'dev', 'app', 'cloud', 'sa', 'ae', 'uk']);
/* In the organization Lozema since 2026-12-24, and before in ornev-tech, whose addresses still lead there. */
const REPOSITORIES = new Set(['lozema', 'lozema-enterprise']);
const TEXT = /\.(cs|cshtml|csproj|slnx|props|targets|ts|tsx|js|mjs|css|html|json|md|sql|sh|yml|yaml|conf|service|timer|txt)$/;
/* This file has to write down what it looks for. */
const SELF = 'tests/boundary/boundary.mjs';

export const findPrivate = (file, text) => [
  ...(/(^|\/)Lozema\.Enterprise[./]/i.test(file) ? ['a private project'] : []),
  ...text.split('\n').flatMap((line, i) => {
    const found = [];
    if (/LicenseRef-Lozema-Enterprise/.test(line)) found.push('the mark of private source');
    if (/\bLozema\.Enterprise\.\w/.test(line)) found.push('a name of a private project');
    if (/\bLozema-(Premium|Console)\b/i.test(line)) found.push('a repository that does not exist');
    for (const [host] of line.matchAll(/(?<![\w@.-])(?:[a-z0-9-]+\.)*lozema\.[a-z]{2,}(?![\w-]|\.\w)/g)) if (DOMAINS.has(host.split('.').at(-1)) && !HOSTS.has(host)) found.push(`the host ${host}`);
    for (const [, name] of line.matchAll(/(?:\bornev-tech|\bgithub\.com[/:]lozema)\/([\w.-]*\w)/gi)) if (!REPOSITORIES.has(name.toLowerCase().replace(/\.git$/, ''))) found.push(`the repository ${name}`);
    return found.map(what => `${i + 1}: ${what}`);
  }),
];

if (process.argv.includes('--self-test')) {
  const planted = [
    ['src/Lozema.Enterprise.Licensing/Key.cs', ''], ['a.cs', '// SPDX-License-Identifier: LicenseRef-Lozema-Enterprise'], ['a.cs', 'using Lozema.Enterprise.Licensing;'],
    ['a.md', 'ornev-tech/Lozema-Premium'], ['a.json', '"https://license.lozema.com/api"'], ['a.md', 'https://github.com/ornev-tech/other'], ['a.md', 'https://github.com/Lozema/other'],
    ['a.md', 'git@github.com:Lozema/Lozema-Premium.git'], ['a.md', 'https://lozema.io/docs'],
  ];
  const allowed = [
    ['docs/a.md', 'https://lozema.com/api/v1/ and console.lozema.com, https://staging.lozema.com/orders'], ['a.md', 'https://github.com/Lozema/Lozema.git, https://github.com/Lozema/Lozema-Enterprise and the old ornev-tech/Lozema'],
    ['src/Lozema.Core/a.cs', 'using Lozema.Core;'],
  ];
  const good = planted.every(one => findPrivate(...one).length > 0) && allowed.every(one => findPrivate(...one).length === 0);
  console.log(good ? `boundary, self-test: ${planted.length} of ${planted.length} planted faults found` : 'FAIL boundary self-test');
  process.exit(good ? 0 : 1);
}
let failed = 0;
const all = listFiles().filter(f => f !== SELF);
for (const f of all) for (const hit of findPrivate(f, TEXT.test(f) ? readFile(f) : '')) { failed++; console.error(`FAIL ${f}: ${hit}`); }
console.log(`boundary: ${all.length} files, ${failed} failed`);
process.exit(failed ? 1 : 0);
