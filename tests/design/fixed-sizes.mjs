/* DS-10.1. Every size that a shared style sheet writes as a number, and why it is not a token.
   Without an option it writes docs/design-system/fixed-sizes.md; --check fails for a size without a reason or an old document. */
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from '../lib/source-files.mjs';

const FOLDERS = ['src/Lozema.Core/base', 'src/Lozema.Core/components', 'src/Lozema.Core/icons', 'src/Lozema.Core/print', 'src/Lozema.Bridge/theme'];
const DOCUMENT = path.join(ROOT, 'docs/design-system/fixed-sizes.md');
const px = value => (value.endsWith('px') ? Math.abs(Number.parseFloat(value)) : Number.NaN);
const rem = value => (value.endsWith('rem') ? Math.abs(Number.parseFloat(value)) : Number.NaN);

/* The first that fits counts. */
const classes = [
  { id: 'Width of the window or of a part', why: 'A media or container query cannot read a token. 768 and 767 pixels part phone and tablet, 992 and 1200 are the steps of the layout grid.',
    fits: d => d.name.startsWith('@') },
  { id: 'Paper', why: 'A printed page has centimetres and points, and no theme.', fits: (d, value, file) => file.includes('print') },
  { id: 'Hidden, but read out', why: 'One pixel is the known way to hide words from the eye and keep them for a screen reader.',
    fits: (d, value) => /^(inline|block)-size$/.test(d.name) && px(value) === 1 },
  { id: 'Line and mark', why: 'One to three pixels: a stripe at the edge, the sign inside a box, the distance of the focus ring, or the correction for a border. Usual borders use `--lozema-line`; these mean something, so a theme with wider borders must not change them.',
    fits: (d, value) => px(value) <= 3 },
  { id: 'Follows the letters', why: 'In em, so it grows with the text beside it.', fits: (d, value) => /[\d.]em$/.test(value) },
  { id: 'Arrow of a select', why: 'The arrow is drawn from two gradients of 4 pixels, and its place belongs to that drawing.', fits: (d, value, file) => file.endsWith('choice/combo.css') && (px(value) === 4 || rem(value) < 2) },
  { id: 'Size of an icon', why: 'The three sizes that `Icon` offers by number: 16, 20 and 24 pixels.', fits: (d, value, file) => file.endsWith('icons/icon.css') },
  { id: 'Height of one line in a field', why: 'Keeps the first line of a text area on the line of a text field. The height itself is `--lozema-control-height`.', fits: (d, value, file) => file.endsWith('text/field.css') && rem(value) < 0.5 },
  { id: 'Smallest height of a row to press', why: 'A row in a list of results, a legend or an accordion stays large enough in the compact density.', fits: (d, value) => d.name === 'min-block-size' && rem(value) <= 2.5 },
  { id: 'Measures of a drawing', why: 'The nodes of a diagram stand on lines that are worked out in the same pixels, `WIDTH` and `HEIGHT` in `diagram/layers.ts`. A token would part them from their lines.', fits: (d, value, file) => file.endsWith('diagram/diagram.css') && [168, 56].includes(px(value)) },
  { id: 'Room for content', why: 'From here on a column moves to the next line, a list scrolls, or a menu stops growing. It depends on what stands inside, not on the theme, and is in rem, so it grows with the letters.', fits: (d, value) => rem(value) >= 5 },
];

const clean = text => text.replace(/\/\*[\s\S]*?\*\//g, all => all.replace(/[^\n]/g, ' '));
/** Declarations and queries with a number and a unit. */
export const sizesOf = text => {
  const found = [];
  const source = clean(text);
  for (const match of source.matchAll(/(@(?:media|container)[^{]*)\{|([\w-]+)\s*:\s*([^;{}]+)[;}]/g)) {
    const [, query, name, value] = match;
    const piece = { name: query?.trim() ?? name, value: (query ?? value).trim().replace(/\s+/g, ' '), line: source.slice(0, match.index).split('\n').length };
    for (const [size] of piece.value.replace(/var\([^()]*\)/g, ' ').matchAll(/(?<![-\w.#])-?(?:\d*\.)?\d+(?:px|rem|em|cm|mm|pt)\b/g)) if (Number.parseFloat(size)) found.push({ ...piece, size });
  }
  return found;
};
const sort = (file, one) => classes.find(({ fits }) => fits(one, one.size, file));

const filesIn = folder => (fs.existsSync(folder) ? fs.readdirSync(folder, { withFileTypes: true, recursive: true }).filter(one => one.isFile() && one.name.endsWith('.css')).map(one => path.relative(ROOT, path.join(one.parentPath, one.name)).replaceAll('\\', '/')) : []);

if (process.argv.includes('--self-test')) {
  const seen = sizesOf('/* 5px */ .a { padding: 13px var(--x, 4px); border: 2px solid; } @media (min-width: 768px) { .b { margin: 0px } }');
  const faults = seen.filter(one => !sort('src/a.css', one)).map(one => one.size);
  if (seen.length !== 3 || faults.join() !== '13px') throw new Error(`fixed sizes, self-test: found ${JSON.stringify(seen)}`);
  console.log('fixed sizes, self-test: the planted size was refused');
} else {
  const files = FOLDERS.flatMap(folder => filesIn(path.join(ROOT, folder))).toSorted();
  const all = files.flatMap(file => sizesOf(fs.readFileSync(path.join(ROOT, file), 'utf8')).map(one => ({ ...one, file, group: sort(file, one) })));
  const open = all.filter(one => !one.group);
  for (const { file, line, name, value } of open) console.log(`FAIL ${file}:${line}: ${name}: ${value}\n     Take a token (docs/design-system/tokens.md), or give the reason in tests/design/fixed-sizes.mjs.`);
  const table = classes.map(group => {
    const own = all.filter(one => one.group === group);
    const places = Map.groupBy(own, one => one.file);
    const sizes = [...new Set(own.map(one => one.size))].toSorted((a, b) => Number.parseFloat(a) - Number.parseFloat(b));
    return own.length ? `## ${group.id}\n\n${group.why}\n\n${own.length} places. Sizes: ${sizes.join(', ')}.\n\n| Style sheet | What |\n| --- | --- |\n${[...places].map(([file, list]) => `| \`${file.replace('src/Lozema.', '')}\` | ${[...new Set(list.map(one => `\`${one.name.startsWith('@') ? one.value : `${one.name}: ${one.value}`}\``.replaceAll('|', '\\|')))].join('<br>')} |`).join('\n')}\n` : '';
  }).filter(Boolean).join('\n');
  const text = `# Sizes that are written as numbers\n\nMade by \`node tests/design/fixed-sizes.mjs\`. Do not edit it by hand.\n\nThe shared style sheets take their sizes from [tokens](tokens.md). ${all.length} sizes in ${new Set(all.map(one => one.file)).size} of ${files.length} style sheets are numbers on purpose, for the reasons below. \`pnpm check:design\` fails for a number without a reason.\n\n${table}`;
  if (process.argv.includes('--check')) {
    const isOld = !fs.existsSync(DOCUMENT) || fs.readFileSync(DOCUMENT, 'utf8') !== text;
    if (isOld) console.log('FAIL docs/design-system/fixed-sizes.md is old. Run: node tests/design/fixed-sizes.mjs');
    if (isOld || open.length) process.exitCode = 1;
  } else fs.writeFileSync(DOCUMENT, text);
  console.log(`fixed sizes: ${all.length} numbers in ${files.length} style sheets, ${open.length} without a reason`);
}
