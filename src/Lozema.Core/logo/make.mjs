/* Writes shapes.css and film.ts from the owner's files in logo/. Nothing is redrawn: the title and the red tile are left out and the
   picture is cut to its edges. Run it after a change of those files: node src/Lozema.Core/logo/make.mjs
   With --check it writes nothing and fails when the two files are not what it would write. */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const owner = name => fs.readFileSync(path.join(HERE, '../../../logo', name), 'utf8');

/** The official red. It belongs to the logo alone and is not a color token. */
const RED = '#e52405';
for (const name of ['Lozema-Icon.svg', 'Lozema-Icon-Animated.svg', 'Lozema-Wordmark-Animated.svg'])
  if (!owner(name).toLowerCase().includes(`<rect width="${name.includes('Icon') ? 400 : 1800}" height="${name.includes('Icon') ? 400 : 500}" fill="${RED}"/>`)) throw new Error(`${name} has another red than ${RED}`);

/* The edges of the drawing in each file. The moving files place the same shapes at another origin. */
const CUT = {
  'Lozema-Wordmark-White.svg': '31 14 1555 252',
  'Lozema-Icon.svg': '71 82 258 235',
  'Lozema-Wordmark-Animated.svg': '131 124 1555 252',
  'Lozema-Icon-Animated.svg': '71 82 258 235',
};
const shapes = (name, open) =>
  owner(name)
    .replace(/<title>.*?<\/title>|<rect[^>]*\/>/g, '')
    .replace(/^<svg[^>]*>/, `<svg ${open} viewBox="${CUT[name]}">`)
    .replace(/\s+/g, ' ')
    .replaceAll('> <', '><')
    .trim();
const picture = name => {
  const svg = shapes(name, 'xmlns="http://www.w3.org/2000/svg"').replaceAll('"', "'");
  return `url("data:image/svg+xml,${encodeURIComponent(svg).replace(/%(20|3D|3A|2F|2C|3B)/g, code => decodeURIComponent(code))}")`;
};
/* When the last movement of a file ends, in milliseconds. */
const length = name => Math.round(1000 * Math.max(...[...owner(name).matchAll(/<animate[^>]*>/g)].map(([a]) => Number(/begin="([\d.]+)s"/.exec(a)?.[1] ?? 0) + Number(/dur="([\d.]+)s"/.exec(a)[1]))));
const film = name => `{ milliseconds: ${length(name)}, svg: '${shapes(name, 'aria-hidden="true" fill="currentColor"')}' }`;

const made = 'Made by make.mjs from the files in logo/. Do not edit.';
const files = {
  'shapes.css': `/* ${made} */\n.lz-logo {\n  --lz-logo-word: ${picture('Lozema-Wordmark-White.svg')};\n  --lz-logo-mark: ${picture('Lozema-Icon.svg')};\n}\n`,
  'film.ts': `/* ${made} */\nexport const wordFilm = ${film('Lozema-Wordmark-Animated.svg')};\nexport const markFilm = ${film('Lozema-Icon-Animated.svg')};\n`,
};
for (const [name, text] of Object.entries(files)) {
  const file = path.join(HERE, name);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, text);
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) {
    console.error(`FAIL ${name} is not made from the files in logo/. Run: node src/Lozema.Core/logo/make.mjs`);
    process.exitCode = 1;
  }
}
