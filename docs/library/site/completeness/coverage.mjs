/* Joins what the site contains with the inventory and with what the tests really use, and writes coverage.json. */
import fs from 'node:fs';
import path from 'node:path';
import { withoutCounterpart } from '../../../../study/v2/additions.mjs';
import { pageChecks } from '../../../../tests/lib/library-matrix.mjs';
import { PICTURED } from '../../../../tests/visual/scenes.mjs';
import { measure } from './measure.mjs';
import { noCounterpart } from './no-counterpart.mjs';
import { reasonFor } from './unseen.mjs';

const read = (root, file) => fs.readFileSync(path.join(root, file), 'utf8');

/** Whether a test opens the example of this very page: `open('Rating'`. A test that goes through a list of all pages does not count. */
const opens = (root, page) => page.tests.some(({ file }) => read(root, file).includes(`open('${page.name}'`));

/** Whether a test of its folder checks every page there in all themes. A page that fills the window is not drawn six times on its own page, so this counts for it. */
const inAllThemes = (root, page) => page.folder !== null && page.tests.some(({ file }) => {
  const text = read(root, file);
  return text.includes(`part.group.folder === '${page.folder}'`) && text.includes('allThemes');
});

/** Which components stand in the examples that the tests open, and in those that are photographed. */
const usedIn = root => {
  const folder = 'docs/library/examples';
  const files = fs.readdirSync(path.join(root, folder)).filter(name => name.endsWith('.tsx')).map(name => [name.slice(0, -4), read(root, `${folder}/${name}`)]);
  const has = list => name => list.some(([, text]) => new RegExp(`<${name}\\b|\\b${name}\\(`).test(text));
  return { tested: has(files), pictures: has(files.filter(([name]) => PICTURED.includes(name))) };
};

export function coverageOf(root, pages) {
  const used = usedIn(root);
  const known = pages.map(page => ({ ...page, tested: page.tests.length > 0 && (used.tested(page.name) || opens(root, page)), pictures: used.pictures(page.name), themed: inAllThemes(root, page) }));
  const isAdded = page => page.adds.length > 0;
  const both = known.find(page => isAdded(page) && page.covers.length);
  if (both) throw new Error(`${both.name} stands for an entry of both inventories. Give it \`adds\` or \`covers\``);
  const { measures, entries, unseen, notApplicable } = measure({ entries: JSON.parse(read(root, 'study/v2/comparison.json')), pages: known.filter(page => !isAdded(page)), checks: pageChecks, apart: noCounterpart });
  /* The second inventory is measured in the same way and never together with the first. */
  const second = measure({ entries: JSON.parse(read(root, 'study/v2/additions.json')), pages: known.filter(isAdded).map(page => ({ ...page, covers: page.adds })), checks: pageChecks, apart: withoutCounterpart });
  return { start: JSON.parse(read(root, 'docs/library/site/completeness/start.json')), measures, entries, notApplicable, additions: { measures: second.measures, entries: second.entries }, unseen: [...unseen, ...second.unseen].map(one => ({ ...one, why: reasonFor(one.page, one.property) })) };
}
