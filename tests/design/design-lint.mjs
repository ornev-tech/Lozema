/* Design rules, checked on the source without a browser.
   node tests/design/design-lint.mjs               check src/ and examples/
   node tests/design/design-lint.mjs --self-test   plant one fault for each rule and expect it to be found
   Known exceptions are counts in allowance.json. A count may go down, never up. */
import fs from 'node:fs';
import { listFiles, readFile, ROOT } from '../lib/source-files.mjs';
import { RULES } from './rules.mjs';

const TOKEN_FILES = /^src\/Lozema\.Core\/(tokens|themes|fonts)\//;
const CHECKED = /^(src|examples|docs\/library|docs\/theme-editor)\/.*\.(css|ts|tsx|js|jsx|mjs|cshtml|cs)$/;
const PAGES = /^(examples|docs\/library|docs\/theme-editor)\//;

/* C# writes a little HTML, such as the letters. Only the rules for every file apply to it. */
const isCode = f => !/\.(css|cs)$/.test(f);
const kind = f => ({ css: f.endsWith('.css'), code: isCode(f), pages: PAGES.test(f) && isCode(f), any: true });
const appliesTo = (rule, file) => kind(file)[rule.on];

if (process.argv.includes('--self-test')) {
  const missed = RULES.filter(r => r.find(r.plant, new Set(['--lozema-link'])).length !== 1);
  for (const r of missed) console.error(`FAIL ${r.id}: the planted fault was not found`);
  console.log(`design rules, self-test: ${RULES.length - missed.length} of ${RULES.length} planted faults found`);
  process.exit(missed.length ? 1 : 0);
}

const files = listFiles();
const tokens = new Set(
  files.filter(f => TOKEN_FILES.test(f) && f.endsWith('.css')).flatMap(f => readFile(f).match(/--lozema-[\w-]+(?=\s*:)/g) ?? []),
);
const allowance = JSON.parse(fs.readFileSync(`${ROOT}/tests/design/allowance.json`, 'utf8'));
const checked = files.filter(f => CHECKED.test(f) && !TOKEN_FILES.test(f));
let failed = 0;
for (const file of checked) {
  const text = readFile(file);
  for (const rule of RULES.filter(r => appliesTo(r, file))) {
    const found = rule.find(text, tokens);
    const allowed = allowance[`${rule.id}|${file}`] ?? 0;
    if (found.length > allowed) {
      failed++;
      console.error(`FAIL ${file}: ${rule.id} (${rule.why}), ${found.length} found, ${allowed} allowed`);
      for (const f of found.slice(0, 10)) console.error(`     ${f.slice(0, 160)}`);
    } else if (found.length < allowed) {
      failed++;
      console.error(`FAIL ${file}: ${rule.id} needs only ${found.length}. Lower the allowance from ${allowed}.`);
    }
  }
}
console.log(`design rules: ${RULES.length} rules, ${checked.length} files, ${failed} failed`);
process.exit(failed ? 1 : 0);
