/* Makes the packages as files, for a test, a module or an application outside this repository: node build/packages.mjs [folder] [--npm|--dotnet]
   The three npm packages and the packages for modules go to one folder, artifacts/packages when none is named. Nothing is published: every npm package keeps
   "private": true, and npm refuses to publish such a package.
   Inside the repository the types of a package are its sources. A packed one brings type files instead, so that an application never compiles Lozema itself. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const FOLDERS = ['Lozema.Core', 'Lozema.React', 'Lozema.Bridge'];
/** What somebody needs who writes a module: its interface, what installs it in a test, and the command `lozema-module`. */
export const MODULE_PACKAGES = ['Lozema.Modules', 'Lozema.Modules.Worker', 'Lozema.Modules.Hosting', 'Lozema.Modules.Testing', 'Lozema.Modules.Cli'];
const run = (program, args, cwd = ROOT) => execFileSync(program, args, { cwd, stdio: ['ignore', 'pipe', 'inherit'] }).toString();
const manifests = Object.fromEntries(FOLDERS.map(folder => [folder, JSON.parse(fs.readFileSync(path.join(ROOT, 'src', folder, 'package.json'), 'utf8'))]));
const versions = Object.fromEntries(Object.values(manifests).map(({ name, version }) => [name, version]));

/** `./actions/Button` becomes `./actions/Button.js`, because Node's own way of finding modules wants the whole name. */
function nameFiles(folder) {
  for (const name of fs.readdirSync(folder, { recursive: true }).filter(one => one.endsWith('.d.ts'))) {
    const file = path.join(folder, name);
    const whole = from => {
      const place = path.resolve(path.dirname(file), from.replace(/\.[jt]sx?$/, ''));
      const found = [['', '.js'], ['/index', '/index.js']].find(([end]) => fs.existsSync(`${place}${end}.d.ts`));
      if (!found) throw new Error(`${name} names ${from}, which has no type file`);
      return from.replace(/\.[jt]sx?$/, '') + found[1];
    };
    fs.writeFileSync(file, fs.readFileSync(file, 'utf8').replace(/((?:from|import)\s*\(?\s*)(['"])(\.\.?(?:\/[^'"]*)?)\2/g, (_, before, quote, from) => `${before}${quote}${whole(from)}${quote}`));
  }
}

/** Leaves only the type files that an application can reach. The others name packages that Lozema brings along inside its own files. */
function keepReached(folder, entries) {
  const reached = new Set(entries);
  for (const file of reached) for (const [, from] of fs.readFileSync(file, 'utf8').matchAll(/(?:from|import)\s*\(?\s*['"](\.[^'"]*)['"]/g)) reached.add(path.resolve(path.dirname(file), from.replace(/\.js$/, '.d.ts')));
  for (const name of fs.readdirSync(folder, { recursive: true }).filter(one => one.endsWith('.d.ts'))) if (!reached.has(path.join(folder, name))) fs.rmSync(path.join(folder, name));
}

/** Writes the type files of one package. */
function writeTypes(folder, entries, out) {
  const source = path.join(ROOT, 'src', folder);
  const settings = path.join(path.dirname(out), 'tsconfig.json');
  fs.writeFileSync(settings, JSON.stringify({
    extends: path.join(ROOT, 'tsconfig.json'),
    compilerOptions: { noEmit: false, declaration: true, emitDeclarationOnly: true, allowImportingTsExtensions: false, rewriteRelativeImportExtensions: true, rootDir: source, outDir: out, types: ['node'], typeRoots: [path.join(ROOT, 'node_modules/@types')] },
    include: [],
    files: entries.map(entry => path.join(source, entry)),
  }));
  try {
    run(process.execPath, [path.join(ROOT, 'node_modules/typescript/bin/tsc'), '-p', settings]);
  } catch (error) {
    throw new Error(`The types of ${folder} cannot be written:\n${error.stdout}`, { cause: error });
  }
  fs.rmSync(settings);
  nameFiles(out);
  keepReached(out, entries.map(entry => path.join(out, entry.replace(/\.tsx?$/, '.d.ts'))));
}

const typeFile = source => `./types/${source.slice(2).replace(/\.tsx?$/, '.d.ts')}`;
const withVersions = (list = {}) => Object.fromEntries(Object.entries(list).map(([name, wanted]) => [name, wanted.startsWith('workspace:') ? versions[name] : wanted]));

/** Makes the packages in `folder` and returns the files. The built files have to be there: `pnpm build --web`. */
export function makePackages(folder) {
  clear(folder, /^lozema-(?:core|react|bridge)-.*\.tgz$/);
  const files = FOLDERS.map(name => {
    const source = path.join(ROOT, 'src', name);
    const place = path.join(folder, 'work', name);
    if (!fs.existsSync(path.join(source, 'dist'))) throw new Error(`src/${name}/dist is missing. Run: pnpm build --web`);
    fs.mkdirSync(place, { recursive: true });
    fs.cpSync(path.join(source, 'dist'), path.join(place, 'dist'), { recursive: true });
    for (const file of ['LICENSE', 'THIRD-PARTY-NOTICES.md']) fs.copyFileSync(path.join(ROOT, file), path.join(place, file));
    fs.copyFileSync(path.join(source, 'README.md'), path.join(place, 'README.md'));
    const { exports, dependencies, peerDependencies, devDependencies: _, ...rest } = manifests[name];
    writeTypes(name, Object.values(exports).flatMap(one => (one.types ? [one.types] : [])), path.join(place, 'types'));
    fs.writeFileSync(path.join(place, 'package.json'), `${JSON.stringify({
      ...rest,
      files: ['dist', 'types', 'THIRD-PARTY-NOTICES.md'],
      exports: { ...Object.fromEntries(Object.entries(exports).map(([entry, one]) => [entry, one.types ? { types: typeFile(one.types), default: one.default } : one])), './package.json': './package.json' },
      ...(dependencies ? { dependencies: withVersions(dependencies) } : {}),
      ...(peerDependencies ? { peerDependencies: withVersions(peerDependencies) } : {}),
    }, null, 2)}\n`);
    run('pnpm', ['pack', '--pack-destination', folder], place);
    return path.join(folder, `${rest.name.slice(1).replace('/', '-')}-${rest.version}.tgz`);
  });
  fs.rmSync(path.join(folder, 'work'), { recursive: true });
  return files;
}

/** Makes the .NET packages for modules in `folder` and returns the files. */
export function makeModulePackages(folder) {
  clear(folder, /^Lozema\.Modules(?:\.[A-Z]\w*)?\.\d.*\.nupkg$/);
  for (const name of MODULE_PACKAGES) run('dotnet', ['pack', path.join('src', name), '-c', 'Release', '-o', folder, '--nologo', '-v', 'quiet']);
  return fs.readdirSync(folder).filter(file => file.endsWith('.nupkg')).map(file => path.join(folder, file));
}

/** The folder may be anywhere and hold other things, so only what an earlier run left there goes away. */
function clear(folder, names) {
  fs.mkdirSync(folder, { recursive: true });
  for (const file of fs.readdirSync(folder).filter(one => names.test(one))) fs.rmSync(path.join(folder, file));
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const given = process.argv.slice(2);
  const unknown = given.find(one => one.startsWith('-') && !['--npm', '--dotnet'].includes(one));
  if (unknown) throw new Error(`There is no ${unknown}. Usage: node build/packages.mjs [folder] [--npm|--dotnet]`);
  const folder = path.resolve(given.find(one => !one.startsWith('-')) ?? path.join(ROOT, 'artifacts/packages'));
  const files = [...(given.includes('--dotnet') ? [] : makePackages(folder)), ...(given.includes('--npm') ? [] : makeModulePackages(folder))];
  for (const file of files) console.log(`${path.basename(file)}  ${Math.round(fs.statSync(file).size / 1024)} KB`);
  console.log(`packages: made as files in ${folder}, nothing is published`);
}
