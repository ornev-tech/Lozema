/* What a developer outside this repository does: installs the packages in an empty folder, checks the types, builds and opens the application.
   node tests/packages/install.mjs [--keep]   after `pnpm build --web`. --keep leaves the folder and prints its place.
   Nothing here may find Lozema in another way than through the packages, so the folder lies outside the repository. */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import * as esbuild from 'esbuild';
import { ROOT } from '../lib/source-files.mjs';
import { makePackages } from '../../build/packages.mjs';
import { ORDER, codeOf, readMarkdown } from '../../docs/library/site/guides/guides.mjs';
import { checkMetadata } from './metadata.mjs';
import { measureShaking } from './shaking.mjs';
import { tryApplication } from './application.mjs';

const start = Date.now();
const place = fs.mkdtempSync(path.join(os.tmpdir(), 'lozema-outside-'));
const call = promisify(execFile);
const run = async (program, ...args) => {
  try {
    return (await call(program, args, { cwd: place, maxBuffer: 1 << 26, timeout: 240_000 })).stdout;
  } catch (error) {
    throw new Error(`${program} ${args.join(' ')}\n${error.stdout}\n${error.stderr}`, { cause: error });
  }
};
const say = text => console.log(`packages: ${text}`);

try {
  fs.cpSync(path.join(ROOT, 'examples/react-app'), place, { recursive: true, filter: file => !/[\\/](node_modules|dist|packages|package-lock\.json)$/.test(file) });
  const files = makePackages(path.join(place, 'packages'));
  say(`${files.length} made`);
  await run('npm', 'install', '--no-audit', '--no-fund', '--loglevel=error');
  say(checkMetadata(place));

  /* Both ways of finding modules that TypeScript has. The second one is that of Node and accepts no shortened file names. Errors inside the type files of Lozema count too. */
  fs.writeFileSync(path.join(place, 'src/every.ts'), everyImport());
  fs.writeFileSync(path.join(place, 'tsconfig.node.json'), JSON.stringify({ extends: './tsconfig.json', compilerOptions: { module: 'NodeNext', moduleResolution: 'NodeNext' }, include: [], files: ['src/every.ts'] }));
  const examples = writeExamples();
  await Promise.all([run('npx', 'tsc', '--noEmit'), run('npx', 'tsc', '-p', 'tsconfig.node.json')]);
  say('the types are complete, for bundlers and for Node');
  fs.rmSync(path.join(place, 'src/every.ts'));
  await esbuild.build({ entryPoints: examples, outdir: path.join(place, 'out'), bundle: true, write: false, jsx: 'automatic', format: 'esm', loader: { '.woff2': 'empty' }, logLevel: 'silent' });
  fs.rmSync(path.join(place, 'src/guides'), { recursive: true });
  say(`${examples.length} examples of the guides compile`);

  fs.writeFileSync(path.join(place, 'server.mjs'), `import { createElement as h } from 'react';
import { renderToString } from 'react-dom/server';
import { Button, Field, LozemaProvider, TextInput } from '@lozema/react';
console.log(renderToString(h(LozemaProvider, { language: 'ar' }, h(Field, { label: 'الاسم', required: true }, h(TextInput, { value: 'سارة', onChange() {} })), h(Button, { variant: 'main' }, 'حفظ'))));`);
  const drawn = await run('node', 'server.mjs');
  for (const part of ['lz-btn-main', 'حفظ', 'سارة', 'aria-required="true"']) if (!drawn.includes(part)) throw new Error(`The server drew no ${part}:\n${drawn}`);
  say('components are drawn on a server without a browser');

  await run('npx', 'vite', 'build', '--logLevel', 'error');
  for (const line of await measureShaking(place)) say(line);
  for (const line of await tryApplication(place)) say(line);
  say(`done in ${Math.round((Date.now() - start) / 1000)} s, nothing was published`);
} finally {
  if (process.argv.includes('--keep')) say(`kept in ${pathToFileURL(place).href}`);
  else fs.rmSync(place, { recursive: true, force: true });
}

/** One line for each entry with types, so that no type file is left unread. */
function everyImport() {
  const lines = ['core', 'react', 'bridge'].flatMap(name => {
    const { exports } = JSON.parse(fs.readFileSync(path.join(place, 'node_modules/@lozema', name, 'package.json'), 'utf8'));
    return Object.entries(exports).filter(([, one]) => one.types && !one.types.includes('list-grid')).map(([entry]) => `@lozema/${name}${entry.slice(1)}`);
  });
  return `${lines.map((name, i) => `import * as all${i} from '${name}';`).join('\n')}\nexport default [${lines.map((_, i) => `all${i}`).join(', ')}];\n`;
}

/** Every example of the guides, and of the page about React in modules, as a file of the application. The Arabic guides have the same ones, see tests/guides. */
function writeExamples() {
  const folder = path.join(place, 'src/guides');
  fs.mkdirSync(folder);
  /* The style sheet that an example of the guide about themes loads. */
  fs.writeFileSync(path.join(folder, 'my-theme.css'), '');
  const pages = [...ORDER.map(name => [name, readMarkdown('en', name)]), ['modules-react', fs.readFileSync(path.join(ROOT, 'docs/modules/react.md'), 'utf8')]];
  return pages.flatMap(([name, markdown]) => codeOf(markdown).flatMap(({ lang, text }, i) => {
    if (!['ts', 'tsx', 'css'].includes(lang)) return [];
    const file = path.join(folder, `${name}-${i}.${lang}`);
    fs.writeFileSync(file, `${text}\n`);
    return [file];
  }));
}
