/* Builds everything with one command: node build/build.mjs [--web|--dotnet]
   Output goes to dist/ in each package. It is never committed. */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';
import { makeSite } from '../docs/library/site/make.mjs';
import { bridgeFolders } from '../tests/lib/framework.mjs';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const only = process.argv[2];
const banner = { js: '/* Lozema, MIT License */', css: '/* Lozema, MIT License. Fonts: SIL Open Font License 1.1 */' };

/* The oldest browsers Lozema supports. Menus and dialogs need the popover function, in Firefox since 125; 128 is the long-term version after it. */
const shared = { bundle: true, metafile: true, absWorkingDir: ROOT, target: ['chrome120', 'firefox128', 'safari17'], banner, logLevel: 'warning' };

/* Leaves an import as the address of another file of the same folder. */
const apart = (filter, file) => ({ name: 'apart', setup: build => build.onResolve({ filter }, ({ kind }) => (kind === 'entry-point' ? null : { path: file, external: true })) });

/* esbuild leaves the values of custom properties as they are written: " 0.250rem" becomes ".25rem" here. Then the raw colors: those of the palette, --lozema-blue-139
   for example, and those that a theme names for itself, --lozema-b-primary for example. Only roles may point at them, so the built file writes the color into the role,
   and the raw names stay in the source. The theme editor measures a few of them by name (`halyRedPairs`), so those are sent as well. */
const MEASURED_COLORS = new Set(['h-white', 'hr-white-16', 'hr-white-20', 'hr-brown-900', 'hr-green-600'].map(name => `--lozema-${name}`));
const RAW_COLOR = /(--lozema-(?:(?:b|h|hr)-[\w-]+|(?:blue|cyan|gray|green|neutral|purple|red|white)-\d+)):([^;}]*);?/g;
function shortenTokens(file) {
  let css = fs.readFileSync(file, 'utf8').replaceAll(/(--[\w-]+:) +/g, '$1').replaceAll(/(--lozema-[\w-]+:)0?(\.\d*[1-9])0*(?=\D)/g, '$1$2').replaceAll(/(--lozema-[\w-]+:\d+)(\.\d*[1-9])0+(?=\D)/g, '$1$2');
  const raw = new Map();
  css = css.replaceAll(RAW_COLOR, (whole, name, value) => {
    if (raw.has(name)) throw new Error(`${name} has two values, so it is a role and not a raw color`);
    raw.set(name, value);
    return MEASURED_COLORS.has(name) ? whole : '';
  });
  while ([...raw.keys()].some(name => css.includes(`var(${name})`))) css = css.replaceAll(/var\((--lozema-[\w-]+)\)/g, (whole, name) => raw.get(name) ?? whole);
  fs.writeFileSync(file, css.replaceAll(':root{}', ''));
}

/* The license of every npm package whose code is inside the built files, in full, beside them. Read from what the builder really took in, so the list cannot be forgotten.
   `copied` are files that are copied and not built. */
function writeLicenses(out, results, copied = []) {
  const files = [...results.flatMap(({ metafile }) => Object.values(metafile.outputs).flatMap(({ inputs }) => Object.keys(inputs).filter(name => inputs[name].bytesInOutput > 0))), ...copied];
  const folders = new Set(files.map(file => /^(?:.*\/)?node_modules\/(?:@[^/]+\/)?[^/]+/.exec(path.relative(ROOT, path.resolve(ROOT, file)))?.[0]).filter(Boolean));
  const packages = [...folders].map(folder => ({ folder: path.join(ROOT, folder), ...JSON.parse(fs.readFileSync(path.join(ROOT, folder, 'package.json'), 'utf8')) })).toSorted((a, b) => (a.name < b.name ? -1 : 1));
  if (!packages.length) return;
  const notices = fs.readFileSync(path.join(ROOT, 'THIRD-PARTY-NOTICES.md'), 'utf8');
  const parts = packages.map(({ folder, name, version, license, author }) => {
    if (!notices.includes(`\`${name}\``)) throw new Error(`${name} is inside ${path.relative(ROOT, out)} but not in THIRD-PARTY-NOTICES.md`);
    const file = fs.readdirSync(folder).find(one => /^licen[cs]e(\.|$)/i.test(one));
    const words = file ? fs.readFileSync(path.join(folder, file), 'utf8').trim() : `License: ${license}. The package holds no license file.${author ? ` Author: ${author.name ?? author}` : ''}`;
    return `${name} ${version}\n\n${words}\n`;
  });
  fs.writeFileSync(path.join(out, 'THIRD-PARTY-LICENSES.txt'), `Parts of the files in this folder come from these packages.\n\n${parts.join(`\n${'-'.repeat(80)}\n\n`)}`);
}

async function buildCore() {
  const dir = path.join(ROOT, 'src/Lozema.Core');
  const out = path.join(dir, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-core': path.join(dir, 'index.css') }, minify: true, loader: { '.woff2': 'file' }, assetNames: 'fonts/[name]' });
  shortenTokens(path.join(out, 'lozema-core.css'));
  /* Only pages with charts or with advanced fields load their styles. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-charts': path.join(dir, 'components/charts/charts.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-advanced-forms': path.join(dir, 'components/advanced-forms/advanced-forms.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-rich-text': path.join(dir, 'components/rich-text/rich-text.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-event-calendar': path.join(dir, 'components/event-calendar/event-calendar.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-grid-panels': path.join(dir, 'components/grid-panels/grid-panels.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-simple-table': path.join(dir, 'components/simple-table/simple-table.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-kanban': path.join(dir, 'components/kanban/kanban.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-extras': path.join(dir, 'components/extras/extras.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-attachments': path.join(dir, 'components/attachments/attachments.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-reading': path.join(dir, 'components/reading/reading.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-combined-fields': path.join(dir, 'components/combined-fields/combined-fields.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-rules': path.join(dir, 'components/rules/rules.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-heatmap': path.join(dir, 'components/heatmap/heatmap.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-comparison': path.join(dir, 'components/comparison/comparison.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-arrange': path.join(dir, 'components/arrange/arrange.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-planning': path.join(dir, 'components/planning/planning.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-special-charts': path.join(dir, 'components/special-charts/special-charts.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-diagram': path.join(dir, 'components/diagram/diagram.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-filter-set': path.join(dir, 'components/filter-set/filter-set.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-messages': path.join(dir, 'components/messages/messages.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-work-dialog': path.join(dir, 'components/work-dialog/work-dialog.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-record-marks': path.join(dir, 'components/record-marks/record-marks.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-business-charts': path.join(dir, 'components/business-charts/business-charts.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-tour': path.join(dir, 'components/tour/tour.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-formula': path.join(dir, 'components/formula/formula.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-file-manager': path.join(dir, 'components/file-manager/file-manager.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-document-viewer': path.join(dir, 'components/document-viewer/document-viewer.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-qr-code': path.join(dir, 'components/qr-code/qr-code.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-advanced-data': path.join(dir, 'components/advanced-data/advanced-data.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-layout': path.join(dir, 'components/layout/layout.css') }, minify: true });
  /* For paper. Loaded with media="print", so it does not hold up the page. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-print': path.join(dir, 'print/print.css') }, minify: true });
  /* The further icons, one by one for a bundler, and all of them with their words. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-icons': path.join(dir, 'icons/library/icons.ts') }, format: 'esm', minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-icon-library': path.join(dir, 'icons/library/all.ts') }, format: 'esm', minify: true, charset: 'utf8', plugins: [apart(/\/icons$/, './lozema-icons.js')] });
  /* Quick search is a file of its own, loaded when somebody opens it. The two files name each other, so what they share exists once. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-search': path.join(dir, 'components/search/search.ts') }, format: 'esm', minify: true, plugins: [apart(/(index|\/icon)$/, './lozema-core.js')] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-core': path.join(dir, 'index.ts') }, format: 'esm', minify: true, plugins: [apart(/search\/search$/, './lozema-search.js')] });
  for (const license of fs.readdirSync(path.join(dir, 'fonts')).filter(name => name.endsWith('-OFL.txt'))) fs.copyFileSync(path.join(dir, 'fonts', license), path.join(out, 'fonts', license));
  /* The same icons for Razor pages, see LozemaIcons.cs. */
  const { outputFiles } = await esbuild.build({ ...shared, stdin: { contents: "export { iconNames, iconMarkup } from './icon'; export * as library from './library/icons';", resolveDir: path.join(dir, 'icons') }, format: 'esm', write: false });
  const { iconNames, iconMarkup, library } = await import(`data:text/javascript;base64,${Buffer.from(outputFiles[0].contents).toString('base64')}`);
  fs.writeFileSync(path.join(ROOT, 'src/Lozema.AspNetCore/icons/icons.json'), JSON.stringify(Object.fromEntries([...iconNames.map(name => [name, iconMarkup(name)]), ...Object.values(library).map(icon => [icon.name, iconMarkup(icon)])])));
  const web = path.join(ROOT, 'src/Lozema.AspNetCore/wwwroot');
  fs.rmSync(web, { recursive: true, force: true });
  fs.cpSync(out, web, { recursive: true });
}

/* React and the core stay outside: the application brings one copy of each. */
async function buildReact() {
  const dir = path.join(ROOT, 'src/Lozema.React');
  const out = path.join(dir, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  /* Arabic as it is and not as escapes: with its many words this file is lighter that way. A module is always read as UTF-8. */
  const main = await esbuild.build({ ...shared, entryPoints: { 'lozema-react': path.join(dir, 'index.ts') }, outdir: out, format: 'esm', minify: true, charset: 'utf8', jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime', '@lozema/core'] });
  /* Parts that only some pages need are files of their own. They take the shared settings from the main file: a second copy would not know the language of the page. */
  const once = { name: 'once', setup: build => build.onResolve({ filter: /shared\/(reader|texts)$/ }, ({ importer }) => ({ errors: [{ text: `${path.relative(ROOT, importer)} must import this from ../index` }] })) };
  const group = { ...shared, outdir: out, format: 'esm', minify: true, jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime', '@lozema/core'], plugins: [apart(/^(\.\.\/)+index$/, './lozema-react.js'), apart(/^\.\.\/content\/content$/, './lozema-react-content.js'), apart(/^\.\.\/advanced-choices\/advanced-choices$/, './lozema-react-advanced-choices.js'), apart(/^\.\.\/conditions\/conditions$/, './lozema-react-conditions.js'), apart(/^\.\.\/filter-set\/filter-set$/, './lozema-react-filter-set.js'), apart(/^\.\/pickerParts$/, './lozema-react-record-picker-parts.js'), apart(/^\.\/AllViews$/, './lozema-react-all-views.js'), apart(/^\.\/ChooseFilters$/, './lozema-react-choose-filters.js'), once] };
  const groups = await esbuild.build({ ...group, entryPoints: { 'lozema-react-content': path.join(dir, 'content/content.ts'), 'lozema-react-extras': path.join(dir, 'extras/extras.ts'), 'lozema-react-layout': path.join(dir, 'layout/layout.ts'), 'lozema-react-reading': path.join(dir, 'reading/reading.ts'), 'lozema-react-combined-fields': path.join(dir, 'combined-fields/combined-fields.ts'), 'lozema-react-rules': path.join(dir, 'rules/rules.ts'), 'lozema-react-heatmap': path.join(dir, 'heatmap/heatmap.ts'), 'lozema-react-comparison': path.join(dir, 'comparison/comparison.ts'), 'lozema-react-arrange': path.join(dir, 'arrange/arrange.ts'), 'lozema-react-planning': path.join(dir, 'planning/planning.ts'), 'lozema-react-special-charts': path.join(dir, 'special-charts/special-charts.ts'), 'lozema-react-diagram': path.join(dir, 'diagram/diagram.ts'), 'lozema-react-tour': path.join(dir, 'tour/tour.ts'), 'lozema-react-view-content': path.join(dir, 'view-content/view-content.ts'), 'lozema-react-all-views': path.join(dir, 'grid-tools/AllViews.tsx'), 'lozema-react-conditions': path.join(dir, 'conditions/conditions.ts'), 'lozema-react-choose-filters': path.join(dir, 'filter-set/ChooseFilters.tsx'), 'lozema-react-filter-set': path.join(dir, 'filter-set/filter-set.ts'), 'lozema-react-messages': path.join(dir, 'messages/messages.ts'), 'lozema-react-work-dialog': path.join(dir, 'work-dialog/work-dialog.ts'), 'lozema-react-record-marks': path.join(dir, 'record-marks/record-marks.ts'), 'lozema-react-business-charts': path.join(dir, 'business-charts/business-charts.ts'), 'lozema-react-dynamic-dates': path.join(dir, 'dynamic-dates/dynamic-dates.ts'), 'lozema-react-formula': path.join(dir, 'formula/formula.ts'), 'lozema-react-file-manager': path.join(dir, 'file-manager/file-manager.ts'), 'lozema-react-document-viewer': path.join(dir, 'document-viewer/document-viewer.ts'), 'lozema-react-qr-code': path.join(dir, 'qr-code/qr-code.ts'), 'lozema-react-attachments': path.join(dir, 'attachments/attachments.ts'), 'lozema-react-charts': path.join(dir, 'charts/charts.ts'), 'lozema-react-advanced-forms': path.join(dir, 'advanced-forms/advanced-forms.ts'), 'lozema-react-advanced-choices': path.join(dir, 'advanced-choices/advanced-choices.ts'), 'lozema-react-grid-import': path.join(dir, 'grid-import/grid-import.ts'), 'lozema-react-pivot-table': path.join(dir, 'pivot-table/pivot-table.ts'), 'lozema-react-record-picker-parts': path.join(dir, 'record-picker/pickerParts.tsx'), 'lozema-react-record-picker': path.join(dir, 'record-picker/record-picker.ts'), 'lozema-react-grid-tools': path.join(dir, 'grid-tools/grid-tools.ts'), 'lozema-react-image-manager': path.join(dir, 'image-manager/image-manager.ts'), 'lozema-react-advanced-records': path.join(dir, 'advanced-data/advanced-records.ts'), 'lozema-react-advanced-charts': path.join(dir, 'advanced-data/advanced-charts.ts'), 'lozema-react-event-calendar': path.join(dir, 'event-calendar/event-calendar.ts'), 'lozema-react-grid-panels': path.join(dir, 'grid-tools/grid-panels.ts'), 'lozema-react-simple-table': path.join(dir, 'simple-table/simple-table.ts'), 'lozema-react-kanban': path.join(dir, 'kanban/board.ts'), 'lozema-react-shell': path.join(dir, 'shell/shell.ts') } });
  const richText = await esbuild.build({ ...group, entryPoints: { 'lozema-react-rich-text': path.join(dir, 'rich-text/rich-text.ts') }, banner: { js: '/* Lozema, MIT License. Contains Tiptap, ProseMirror and linkifyjs, MIT License: see THIRD-PARTY-LICENSES.txt */' } });
  writeLicenses(out, [main, groups, richText]);
}

/* The live examples of the component library, with React inside. They are not part of any package. */
async function buildExamples() {
  const dir = path.join(ROOT, 'docs/library');
  const out = path.join(dir, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  /* The lists on the grid of the framework take it from their page. */
  const framework = { name: 'framework', setup: build => {
    build.onResolve({ filter: /^@serenity-is\/(corelib|sleekgrid)$/ }, () => ({ path: 'framework', namespace: 'on-page' }));
    build.onLoad({ filter: /.*/, namespace: 'on-page' }, () => ({ contents: 'module.exports = globalThis.Serenity;' })); // dependency-note: the global name of the framework
  } };
  await esbuild.build({ ...shared, entryPoints: { examples: path.join(dir, 'examples/main.tsx') }, outdir: out, format: 'esm', minify: true, jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [framework] });
  /* The site has a copy of its own beside its scripts. */
  fs.cpSync(path.join(dir, 'site/pictures'), path.join(out, 'pictures'), { recursive: true });
  await makeSite({ root: ROOT, bundle: options => esbuild.build({ ...shared, ...options }), framework: () => bridgeFolders(ROOT) });
}

/* The theme for the free widgets of the admin framework. The two framework-*.css files name style sheets of the application by address, so they are copied as they are. */
async function buildBridge() {
  const dir = path.join(ROOT, 'src/Lozema.Bridge');
  const out = path.join(dir, 'dist');
  fs.rmSync(out, { recursive: true, force: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge': path.join(dir, 'index.css') }, minify: true });
  const dates = await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-dates': path.join(dir, 'dates.css') }, minify: true, banner: { css: '/* Lozema, MIT License. Contains flatpickr, MIT License */' } });
  /* For an application with the grid alone. The structure of the grid comes from its own package. */
  const grid = await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-grid': path.join(dir, 'grid.css') }, minify: true, banner: { css: '/* Lozema, MIT License. Contains SleekGrid, MIT License: see THIRD-PARTY-LICENSES.txt */' }, plugins: [{ name: 'grid-styles', setup: build => build.onResolve({ filter: /^@serenity-is\/sleekgrid\/css\// }, ({ path: name }) => ({ path: path.join(dir, 'node_modules', name) })) }] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-print': path.join(dir, 'theme/print.css') }, minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge': path.join(dir, 'index.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-lists': path.join(dir, 'lists.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  /* Editing, trees and endless lists, for the pages that have them. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-list-grid': path.join(dir, 'list-grid.ts') }, format: 'esm', minify: true, external: ['@serenity-is/corelib', '@serenity-is/sleekgrid'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-list-keys': path.join(dir, 'list-keys.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-list-summaries': path.join(dir, 'list-summaries.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-list-local': path.join(dir, 'list-local.ts') }, format: 'esm', minify: true, external: ['@lozema/core', '@serenity-is/corelib'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-pager-digits': path.join(dir, 'pager-digits.ts') }, format: 'esm', minify: true });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-list-parts': path.join(dir, 'list-parts.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-rows': path.join(dir, 'rows.ts') }, format: 'esm', minify: true, external: ['@lozema/core'] });
  /* From the source of the core, so that only what is used comes along. */
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge.global': path.join(dir, 'global.ts') }, format: 'iife', minify: true, alias: { '@lozema/core': path.join(ROOT, 'src/Lozema.Core/index.ts') } });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-react': path.join(dir, 'react/index.ts') }, format: 'esm', minify: true, jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime', '@lozema/core', '@lozema/react'] });
  await esbuild.build({ ...shared, outdir: out, entryPoints: { 'lozema-bridge-record-grid': path.join(dir, 'record-grid.ts') }, format: 'esm', minify: true, jsx: 'automatic', external: ['react', 'react-dom', 'react/jsx-runtime', '@lozema/core', '@lozema/react', '@serenity-is/sleekgrid'] });
  for (const file of ['framework-rtl.css', 'framework-ltr.css']) fs.copyFileSync(path.join(dir, file), path.join(out, file));
  /* The calendar of the date editors, loaded before the widgets. Its license stands in the first line. */
  fs.copyFileSync(path.join(dir, 'node_modules/flatpickr/dist/flatpickr.min.js'), path.join(out, 'flatpickr.min.js'));
  writeLicenses(out, [dates, grid], [path.join(dir, 'node_modules/flatpickr/dist/flatpickr.min.js')]);
  const files = path.join(dir, 'wwwroot');
  fs.rmSync(files, { recursive: true, force: true });
  fs.cpSync(out, files, { recursive: true });
}

/* The scripts of the admin screens: each Modules/<name>/<Name>Page.ts or .tsx becomes wwwroot/pages/<name>/<Name>Page.js.
   The framework stands on the page already, so its packages are read from there and only their types come from npm. */
async function buildAdmin() {
  const dir = path.join(ROOT, 'examples/Lozema.Admin');
  const out = path.join(dir, 'wwwroot/pages');
  fs.rmSync(out, { recursive: true, force: true });
  const pages = fs.readdirSync(path.join(dir, 'Modules'), { recursive: true }).filter(file => /Page\.tsx?$/.test(file));
  if (!pages.length) return;
  const fromPage = {
    name: 'framework-from-page',
    setup(build) {
      build.onResolve({ filter: /^@serenity-is\/(corelib|sleekgrid)$/ }, ({ path: name }) => ({ path: name, namespace: 'page' }));
      build.onLoad({ filter: /.*/, namespace: 'page' }, () => ({ contents: 'module.exports = globalThis.Serenity;' }));
    },
  };
  /* What a package offers to one page would be loaded by all of them, because a built package is one file. So the scripts take the React package from its
     sources, and a part that few folders of pages use straight from its own file. The common parts stay together: many small files load slower. Four folders gave the lightest pages when the draft of an order came.
     A part that is loaded later takes Shared/page.tsx along, which every page has. Without it the builder cuts the common file in two, and every page grows by 1 KB. */
  const react = path.join(ROOT, 'src/Lozema.React');
  const { exports: parts } = JSON.parse(fs.readFileSync(path.join(react, 'package.json'), 'utf8'));
  const homes = new Map();
  for (const [, names, file] of fs.readFileSync(path.join(react, 'index.ts'), 'utf8').matchAll(/^export \{([^}]*)\} from '([^']+)'/gm))
    for (const name of names.split(',')) homes.set(name.trim().split(' as ').at(-1), { file, own: name.trim().split(' as ')[0] });
  const TAKEN = /^import \{([^}]*)\} from '(?:@lozema\/react|\.\.\/index)';/gm;
  const namesIn = list => list.split(',').map(name => name.trim()).filter(name => name && !name.startsWith('type '));
  const modules = path.join(dir, 'Modules');
  const users = new Map();
  const late = new Set([modules, react].flatMap(folder => fs.readdirSync(folder, { recursive: true }).filter(one => /\.tsx?$/.test(one) && !one.startsWith('node_modules')).flatMap(file =>
    [...fs.readFileSync(path.join(folder, file), 'utf8').matchAll(/import\('(\.[^']+)'\)/g)].map(([, from]) => path.resolve(folder, path.dirname(file), from).replace(/\.tsx?$/, '')))));
  const homeOf = name => homes.get(name.split(' as ')[0]);
  /* The tasks have a folder for each part of the work, so counting them would move parts into the file of all pages that only tasks and few others use. */
  for (const file of fs.readdirSync(modules, { recursive: true }).filter(one => /\.tsx?$/.test(one) && !one.startsWith(`Tasks${path.sep}`)))
    for (const [, list] of fs.readFileSync(path.join(modules, file), 'utf8').matchAll(TAKEN))
      for (const name of namesIn(list)) users.set(homeOf(name).file, (users.get(homeOf(name).file) ?? new Set()).add(path.dirname(file)));
  const MOST_RARE = 4;
  /* Every list has the first one and no other page does. Lists have no form, so they do not load the second one, which sums up its errors. */
  const APART = ['./filters/FilterBar', './forms/ErrorSummary'];
  /* So small that a file of its own costs more than the part itself, and every list with a record beside it has it. */
  const TOGETHER = ['./overlays/useAddress'];
  const isRareFile = file => { const by = users.get(file) ?? new Set(); return !TOGETHER.includes(file) && (APART.includes(file) || (by.size <= MOST_RARE && !by.has('Shared'))); };
  const isRare = name => isRareFile(homeOf(name).file);
  /* Most dates are typed, so the pages load the calendar when it is first opened. */
  const calendar = path.join(react, 'dates/CalendarPanel.tsx');
  late.add(calendar.replace(/\.tsx$/, ''));
  const calendarLater = `import { useEffect, useState } from 'react'; import { jsx } from 'react/jsx-runtime';
    let Loaded;
    export function CalendarPanel(props) {
      const [Panel, setPanel] = useState(() => Loaded);
      useEffect(() => { if (!Loaded) import(${JSON.stringify(calendar)}).then(part => { Loaded = part.CalendarPanel; setPanel(() => Loaded); }); }, []);
      return Panel ? jsx(Panel, props) : null;
    }`;
  const isLate = file => late.has(file.replace(/\.tsx?$/, ''));
  /* The same file by file for the parts that are packages of their own: a key figure must not bring the charts along, nor a list that loads while scrolling the cell editors. */
  const GROUP = /^import \{([^}]*)\} from '@lozema\/(react\/[\w-]+|bridge\/(?:rows|list-parts|list-keys|list-local|list-summaries))';/gm;
  const takeFromGroup = (_, list, group) => {
    const source = group.startsWith('bridge/') ? path.join(ROOT, `src/Lozema.Bridge/${group.slice('bridge/'.length)}.ts`) : path.join(react, parts[group.replace('react', '.')].types);
    const own = new Map([...fs.readFileSync(source, 'utf8').matchAll(/^export \{([^}]*)\} from '([^']+)'/gm)].flatMap(([, names, file]) => names.split(',').map(name => [name.trim(), file])));
    /* What such a part does not pass on from another file is written in its own. */
    return namesIn(list).map(name => `import { ${name} } from ${JSON.stringify(path.join(path.dirname(source), own.get(name.split(' as ')[0]) ?? path.basename(source)))};`).join(' ');
  };
  /* A page is in one language, so it loads the words of the components in that language only. The page frame announces the file, see _Document.cshtml. */
  const words = path.join(react, 'shared/texts.ts');
  const { outputFiles: [read] } = await esbuild.build({ ...shared, entryPoints: [words], format: 'esm', write: false });
  const { texts } = await import(`data:text/javascript;base64,${Buffer.from(read.contents).toString('base64')}`);
  const oneLanguage = {
    name: 'words-of-one-language',
    setup(build) {
      build.onResolve({ filter: /^words:/ }, ({ path: name }) => ({ path: name.slice('words:'.length), namespace: 'words' }));
      build.onLoad({ filter: /.*/, namespace: 'words' }, ({ path: language }) => ({ contents: `export default ${JSON.stringify(texts[language])}` }));
      build.onLoad({ filter: /Lozema\.React.shared.texts\.ts$/ }, () => ({ contents: `
        const { default: own } = await (document.documentElement.lang === 'en' ? import('words:en') : import('words:ar'));
        export const texts = { ar: own, en: own };` }));
    },
  };
  const fromSource = {
    name: 'react-package-from-source',
    setup(build) {
      build.onResolve({ filter: /^@lozema\/react(\/|$)/ }, ({ path: name }) => ({ path: path.join(react, parts[name.replace('@lozema/react', '.')].types), sideEffects: false }));
      build.onResolve({ filter: /^\.\/CalendarPanel$/ }, () => ({ path: 'calendar', namespace: 'later' }));
      build.onLoad({ filter: /.*/, namespace: 'later' }, () => ({ contents: calendarLater, resolveDir: react }));
      build.onLoad({ filter: /Lozema\.React.index\.ts$/ }, ({ path: file }) => ({ loader: 'ts', contents: fs.readFileSync(file, 'utf8').replace(/^export .* from '([^']+)';$/gm, (line, from) => (isRareFile(from) ? '' : line)) }));
      build.onLoad({ filter: /(Modules|Lozema\.React).*\.tsx?$/ }, ({ path: file }) => ({
        loader: file.endsWith('x') ? 'tsx' : 'ts',
        contents: (isLate(file) ? `import ${JSON.stringify(path.join(modules, 'Shared/page.tsx'))}; ` : '') + fs.readFileSync(file, 'utf8').replace(GROUP, takeFromGroup).replace(TAKEN, (_, list) => {
          const names = namesIn(list);
          const common = names.filter(name => !isRare(name));
          return [...(common.length ? [`import { ${common.join(', ')} } from '@lozema/react';`] : []), ...names.filter(isRare).map(name => `import { ${homeOf(name).own} as ${name.split(' as ').at(-1)} } from ${JSON.stringify(path.join(react, homeOf(name).file))};`)].join(' ');
        }),
      }));
    },
  };
  /* The form for a new task opens over every page, see shell.js. It is built together with them, because it shares their files. */
  /* Scripts of the type module are always read as UTF-8, so Arabic needs no escapes. */
  await esbuild.build({ ...shared, entryPoints: [{ in: path.join(dir, 'Modules/Tasks/Quick/quickTask.tsx'), out: 'quick/quickTask' }, ...pages.map(file => ({ in: path.join(dir, 'Modules', file), out: file.replace(/\.tsx?$/, '') })), ...Object.keys(texts).map(language => ({ in: `words:${language}`, out: `words/${language}` }))], outbase: path.join(dir, 'Modules'), outdir: out, format: 'esm', splitting: true, chunkNames: 'shared/[name]-[hash]', minify: true, charset: 'utf8', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [fromPage, oneLanguage, fromSource] });
  /* Alone, because it opens on every page, also on those without the framework and without React. It loads only when a session is about to end. */
  await esbuild.build({ ...shared, entryPoints: [path.join(dir, 'Modules/Administration/Account/sessionNotice.tsx')], outdir: path.join(out, 'session'), format: 'esm', minify: true, charset: 'utf8', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [fromSource] });
}

/* What the scripts of a module take from the application: `import { Button } from './kit/@lozema/react.js'`, see docs/modules/react.md and ModuleKit.cs.
   One build of the finished packages, so all of them share one React and one copy of each part. Each file has the hash of its content in its name, and kit.json says which is which. */
async function buildKit() {
  const dir = path.join(ROOT, 'examples/Lozema.Admin');
  const out = path.join(dir, 'wwwroot/host/kit');
  fs.rmSync(out, { recursive: true, force: true });
  const about = folder => JSON.parse(fs.readFileSync(path.join(ROOT, 'src', folder, 'package.json'), 'utf8'));
  const entriesOf = (folder, wanted) => Object.entries(about(folder).exports).flatMap(([entry, one]) => {
    const file = typeof one === 'string' ? one : one.default;
    return wanted(entry) ? [{ name: `${about(folder).name}${entry.slice(1)}${file.endsWith('.css') ? '' : '.js'}`, file: path.join(ROOT, 'src', folder, file) }] : [];
  });
  /* The folder has a limit (tests/budgets/budgets.json), and few modules need these. One that does brings them from the package. */
  const isLarge = /^\.\/(diagram|tour|icons|icon-library|document-viewer|file-manager|formula|special-charts|business-charts)(\.css)?$/;
  const files = [
    /* The look of every page is there already, and that of paper too. */
    ...entriesOf('Lozema.Core', entry => !/(styles|print)\.css$/.test(entry) && !isLarge.test(entry)),
    ...entriesOf('Lozema.React', entry => !isLarge.test(entry)),
    /* The other parts of this package need the framework, which stands on the lists of the application only. */
    ...entriesOf('Lozema.Bridge', entry => ['.', './record-grid', './grid.css'].includes(entry)),
  ];
  /* React is written for another kind of modules, so its names are listed here one by one. */
  const require = createRequire(path.join(ROOT, 'package.json'));
  const react = Object.fromEntries(['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'].map(name => [name, Object.keys(require(name)).filter(one => /^[A-Za-z]\w*$/.test(one) && one !== 'default')]));
  const kit = {
    name: 'kit',
    setup(build) {
      build.onResolve({ filter: /^kit:/ }, ({ path: name }) => ({ path: name.slice('kit:'.length), namespace: 'kit' }));
      build.onLoad({ filter: /.*/, namespace: 'kit' }, ({ path: name }) => ({ resolveDir: ROOT, contents: `import all from ${JSON.stringify(name)}; export default all; export const { ${react[name].join(', ')} } = all;` }));
    },
  };
  const scripts = [...Object.keys(react).map(name => ({ name: `${name}.js`, in: `kit:${name}` })), ...files.filter(({ file }) => file.endsWith('.js')).map(({ name, file }) => ({ name, in: file })), { name: '@serenity-is/sleekgrid.js', in: fs.realpathSync(path.join(dir, 'node_modules/@serenity-is/sleekgrid/dist/index.js')) }];
  const flat = name => name.replace(/\.\w+$/, '').replace('@', '').replaceAll('/', '-');
  const options = { ...shared, outdir: out, minify: true, entryNames: '[name]-[hash]' };
  const built = [
    await esbuild.build({ ...options, entryPoints: scripts.map(one => ({ in: one.in, out: flat(one.name) })), format: 'esm', splitting: true, chunkNames: 'shared-[hash]', charset: 'utf8', define: { 'process.env.NODE_ENV': '"production"' }, plugins: [kit] }),
    await esbuild.build({ ...options, entryPoints: files.filter(({ file }) => file.endsWith('.css')).map(({ name, file }) => ({ in: file, out: flat(name) })) }),
  ];
  const made = new Map(built.flatMap(({ metafile }) => Object.entries(metafile.outputs).filter(([, { entryPoint }]) => entryPoint).map(([file, { entryPoint }]) => [entryPoint.startsWith('kit:') ? entryPoint : path.resolve(ROOT, entryPoint), path.basename(file)])));
  const list = [...scripts.map(one => [one.name, one.in]), ...files.filter(({ file }) => file.endsWith('.css')).map(({ name, file }) => [name, file])];
  const { version } = about('Lozema.React');
  fs.writeFileSync(path.join(out, 'kit.json'), `${JSON.stringify({
    versions: { lozema: version, react: require('react').version, sleekgrid: JSON.parse(fs.readFileSync(path.join(dir, 'node_modules/@serenity-is/sleekgrid/package.json'), 'utf8')).version },
    files: Object.fromEntries(list.map(([name, from]) => [name, { file: made.get(from), ...(from.startsWith('kit:') ? { hasDefault: true } : {}) }])),
  }, null, 2)}\n`);
  const lost = list.filter(([, from]) => !made.has(from));
  if (lost.length) throw new Error(`The kit for modules lacks ${lost.map(([name]) => name).join(', ')}`);
}

/* The library shows widgets of the admin framework too, so it comes after the bridge. */
const web = [[buildCore, 'src/Lozema.Core/index.css'], [buildReact, 'src/Lozema.React/index.ts'], [buildBridge, 'src/Lozema.Bridge/index.css'], [buildExamples, 'docs/library/examples/main.tsx'], [buildAdmin, 'examples/Lozema.Admin/package.json'], [buildKit, 'examples/Lozema.Admin/package.json']];
if (only !== '--dotnet') for (const [build, file] of web) if (fs.existsSync(path.join(ROOT, file))) await build();
if (only !== '--web' && fs.existsSync(path.join(ROOT, 'Lozema.slnx'))) execFileSync('dotnet', ['build', 'Lozema.slnx', '-c', 'Release', '--nologo'], { cwd: ROOT, stdio: 'inherit' });
console.log('build: done');
