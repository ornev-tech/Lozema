/* Size budgets of what a browser downloads. node tests/budgets/size.mjs [--self-test]   Build first. */
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { readFile, ROOT } from '../lib/source-files.mjs';

const measure = (file, how) => {
  if (fs.statSync(file).isDirectory()) return fs.readdirSync(file).reduce((sum, f) => sum + measure(path.join(file, f), how), 0);
  const bytes = fs.readFileSync(file);
  return how === 'gzip' ? zlib.gzipSync(bytes, { level: 9 }).length : bytes.length;
};
/* What the browser loads for one page: its script and every script that one imports at once. Parts loaded later do not count,
   but the words of the components do: Arabic, the longer ones. */
const loaded = (file, seen = new Set()) => {
  if (seen.has(file)) return seen;
  seen.add(file);
  for (const [, now, words] of fs.readFileSync(file, 'utf8').matchAll(/\b(?:from|import)\s*"(\.[^"]+)"|import\("(\.[^"]*words\/ar\.js)"\)/g)) loaded(path.resolve(path.dirname(file), now ?? words), seen);
  return seen;
};
const heaviestPage = folder => {
  const pages = fs.readdirSync(folder, { recursive: true }).filter(f => f.endsWith('Page.js')).map(f => [f, [...loaded(path.join(folder, f))].reduce((sum, x) => sum + measure(x, 'gzip'), 0)]);
  return pages.toSorted((a, b) => b[1] - a[1])[0] ?? ['no page', Infinity];
};
const over = (size, limit) => size > limit;

if (process.argv.includes('--self-test')) {
  const good = over(101, 100) && !over(100, 100);
  console.log(good ? 'size, self-test: a planted overrun was found' : 'FAIL size self-test');
  process.exit(good ? 0 : 1);
}
let failed = 0;
for (const [file, limits] of Object.entries(JSON.parse(readFile('tests/budgets/budgets.json'))).filter(([f]) => f !== 'about')) {
  for (const [how, limit] of Object.entries(limits)) {
    const [page, size] = how === 'gzipPerPage' ? heaviestPage(path.join(ROOT, file)) : ['', measure(path.join(ROOT, file), how)];
    if (over(size, limit)) failed++;
    console.log(`${over(size, limit) ? 'FAIL' : 'ok  '} ${file}: ${size} bytes ${how}, limit ${limit}${page && `, heaviest: ${page}`}`);
  }
}
process.exit(failed ? 1 : 0);
