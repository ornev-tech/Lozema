/* Writes approved-tokens.json from the approved preview. Run it only when the owner approves a new revision:
   node tests/tokens/freeze.ts <tokens.css of the approved build> <revision> */
import fs from 'node:fs';
import { chromium } from 'playwright';
import { LANGUAGES, MODES, readTokens } from './read-tokens.ts';

const [, , file, revision] = process.argv;
if (!file || !revision) throw new Error('Use: node tests/tokens/freeze.ts <tokens.css> <revision>');
const css = fs.readFileSync(file, 'utf8');
const names = [...new Set(css.match(/--lozema-[a-z0-9-]+(?=\s*:)/g))].toSorted();
const browser = await chromium.launch();
const page = await browser.newPage();
await page.setContent(`<style>${css}</style>`);
const values = await readTokens(page, names);
await browser.close();
const perMode = Object.fromEntries(MODES.map(m => [m, Object.fromEntries(LANGUAGES.map(l => [l, Object.fromEntries(names.map(n => [n, values[`${m}|${l}|${n}`]]))]))]));
fs.writeFileSync(new URL('approved-tokens.json', import.meta.url), `${JSON.stringify({ about: 'Values of the approved preview. Never edit by hand.', revision, tokens: names.length, values: Object.keys(values).length, modes: perMode }, null, 1)}\n`);
console.log(`${names.length} tokens, ${Object.keys(values).length} values`);
