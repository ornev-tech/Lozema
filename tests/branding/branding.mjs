/* No third-party product name may appear as our own branding in the product.
   Allowed: package references, "using" lines, namespaces of the dependency, and the notices file.
   node tests/branding/branding.mjs [--self-test] */
import { listFiles, readFile } from '../lib/source-files.mjs';

const NAMES = /\b(Serenity|Serene|StartSharp|Amazon|Shopify|Polaris|Carbon|Fiori|SAP|IBM(?! Plex))\b|serenity\.is|HALY UI|سيرينتي|سيرينيتي|أمازون|شوبيفاي/;
const CHECKED = /^(README\.md$|(src|examples|docs)\/.*\.(cs|cshtml|razor|ts|tsx|js|mjs|css|html|json|md|svg|resx|csproj)$)/;
/* A dependency is named by its technical name: Serenity.Data, @serenity-is/corelib, a PackageReference and so on. */
const TECHNICAL = [/\busing\s+(static\s+)?Serenity[\w.]*;/g, /\bSerenity\.[A-Z][\w.]*/g, /@serenity-is\/[\w./-]+/g, /<Package(Reference|Version)[^>]*>/g, /\bnamespace\s+Serenity[\w.]*/g];
/* The owner gave this file its name (order of 2026-12-26). Only the whole name is taken out, so any other mention, also in the same line or the file itself, is still found. */
const FILE_BY_ORDER = /(?<![\w-])SAP-FIORI-GAP-ANALYSIS\.md(?![\w-])/g;
/* A sentence in the documentation that explains a dependency carries this mark in the same line. */
const NOTE = /dependency-note/;

export const findBranding = text =>
  text.split('\n').flatMap((line, i) => {
    if (NOTE.test(line)) return [];
    const rest = [...TECHNICAL, FILE_BY_ORDER].reduce((s, r) => s.replace(r, ''), line);
    return NAMES.test(rest) ? [`${i + 1}: ${line.trim().slice(0, 140)}`] : [];
  });

if (process.argv.includes('--self-test')) {
  const named = ['<h1>Welcome to Serenity</h1>', 'See https://serenity.is/docs', '<p>مثل أمازون</p>', 'HALY UI 1.1', 'Like SAP, see SAP-FIORI-GAP-ANALYSIS.md', 'SAP-FIORI-GAP-ANALYSIS', 'SAP-FIORI-COLORS.md'];
  const allowed = ['using Serenity.Data;', "font-family: 'IBM Plex Sans Arabic'", '[Gap analysis](SAP-FIORI-GAP-ANALYSIS.md)'];
  const good = named.every(text => findBranding(text).length === 1) && allowed.every(text => findBranding(text).length === 0);
  console.log(good ? 'branding, self-test: the planted names were found' : 'FAIL branding self-test');
  process.exit(good ? 0 : 1);
}
let failed = 0;
const checked = listFiles().filter(f => CHECKED.test(f));
for (const f of checked) for (const hit of findBranding(readFile(f))) { failed++; console.error(`FAIL ${f}:${hit}`); }
console.log(`branding: ${checked.length} files, ${failed} failed`);
process.exit(failed ? 1 : 0);
