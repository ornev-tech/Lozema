/* What a developer outside this repository does, with nothing but the packages: start a module, test it, make its package and sign it.
   Usage: LOZEMA_TEST_DATABASE=... node tests/modules/scaffold.mjs   (after a build with -c Release) */
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { MODULE_PACKAGES, makeModulePackages } from '../../build/packages.mjs';

const root = path.resolve(import.meta.dirname, '../..');
if (!process.env.LOZEMA_TEST_DATABASE) throw new Error('LOZEMA_TEST_DATABASE is missing, see docs/development/README.md');
const place = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-scaffold-'));
const packages = path.join(place, 'packages');
/* A package cache of its own, so an older package with the same version is never taken. Those of nuget.org come from the usual cache. */
const env = { ...process.env, NUGET_PACKAGES: path.join(place, 'cache') };
const run = (cwd, program, ...args) => {
  const r = spawnSync(program, args, { cwd, env, encoding: 'utf8', timeout: 240_000 });
  if (r.status !== 0) throw new Error(`${program} ${args.join(' ')}\n${r.stdout}\n${r.stderr}`);
  return r.stdout;
};
const expect = (text, part) => { if (!text.includes(part)) throw new Error(`"${part}" is missing in:\n${text}`); };

try {
  /* With the command that the guide names. A new project for modules that nobody packs fails here. */
  const there = fs.readdirSync(path.join(root, 'src')).filter(name => /^Lozema\.Modules(\.|$)/.test(name));
  const forgotten = there.filter(name => !MODULE_PACKAGES.includes(name));
  if (forgotten.length) throw new Error(`build/packages.mjs does not make a package of ${forgotten.join(', ')}`);
  const made = makeModulePackages(packages);
  if (made.length !== MODULE_PACKAGES.length) throw new Error(`Made ${made.length} of ${MODULE_PACKAGES.length} packages: ${made.join(', ')}`);
  run(place, 'dotnet', 'tool', 'install', 'Lozema.Modules.Cli', '--tool-path', path.join(place, 'tools'), '--add-source', packages, '--version', '0.1.0');
  const tool = path.join(place, 'tools', 'lozema-module');
  const work = path.join(place, 'work');
  fs.mkdirSync(work);
  run(work, tool, 'new', 'acme.tasks', '--name-ar', 'المهام', '--name-en', 'Tasks', '--packages', packages);
  /* .NET takes a file named .ar.md for a translation of the assembly and leaves it out, unless the project says otherwise. */
  if (!fs.existsSync(path.join(work, 'acme.tasks/CHANGELOG.ar.md'))) throw new Error('The new module has no CHANGELOG.ar.md');
  expect(run(work, 'dotnet', 'run', '--project', 'acme.tasks/tests'), 'Failed: 0');
  run(work, tool, 'keys', 'acme');
  expect(run(work, tool, 'pack', 'acme.tasks', '--key', 'acme.private.pem'), 'acme.tasks 0.1.0: Tasks, المهام');
  expect(run(work, tool, 'check', 'acme.tasks-0.1.0.lzmod', '--key', 'acme.public.pem'), 'signature   key');
  expect(run(work, tool, 'release', 'acme.tasks-0.1.0.lzmod', '--key', 'acme.private.pem'), 'acme.tasks 0.1.0, stable');
  console.log('scaffold: a new module was started, tested, packed, signed and released');
} finally {
  fs.rmSync(place, { recursive: true, force: true });
}
