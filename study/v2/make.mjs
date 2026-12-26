/* Makes comparison.json, comparison/, additions.json, additions.md, capabilities.md, recommended.md, grid.md, startsharp.md, storybook.md and dimensions.md from the files beside it, and docs/design-system/backlog.md from its folder backlog/.
   It stands in study/ because it names other systems, which src/, examples/ and docs/ never do.
   With --check it only compares, and fails for a wrong or an old file. What the library shows is measured at its build, not here. */
import fs from 'node:fs';
import path from 'node:path';
import { additions, withoutCounterpart } from './additions.mjs';
import { capabilities, questions } from './capabilities.mjs';
import { entries } from './entries.mjs';
import { STATES as POINTS, dimensions, external, judged, measured } from './external.mjs';
import { gridFeatures } from './grid.mjs';
import { link } from './links.mjs';
import { outside } from './outside.mjs';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8').replaceAll('\r', '');
const REPOSITORY = 'https://github.com/Lozema/Lozema';
export const buildStates = { whole: 'Built', part: 'Partly built', none: 'Not built', other: 'Different on purpose' };
const SEVERITIES = { high: 'High', medium: 'Medium', low: 'Low', owner: 'Waits for the owner' };
const CLASSES = { exists: 'Lozema has it', core: 'Essential for the core', recommended: 'Recommended reusable part', large: 'Large, ordered on 2026-12-26', business: 'Belongs to a business module', out: 'Out of scope' };
const VERDICTS = { done: 'Added since the comparison', add: 'Will be added', later: 'Useful, not needed yet', no: 'Left out on purpose' };
const FEATURES = { page: 'On a real page', code: 'Built, on no page', part: 'Partly built', none: 'Not built' };
const STEPS = { implemented: 'Implemented', tested: 'Tested', merged: 'Merged', deployed: 'On staging', verified: 'Verified on staging' };
const MARKS = { done: '✓', open: '·', none: '–' };
const PLAN = 'docs/design-system', SECOND_PART = 'DS-23';
const NOTE = '<!-- Made by study/v2/make.mjs. Change the files that it reads, then run: pnpm design-system:docs -->';

const fileOf = code => (code.startsWith('app:') ? `examples/Lozema.Admin/${code.slice(4)}` : `src/${code}`);
const refsOf = text => text.split(' ').filter(Boolean).flatMap(part => { const [system, names] = part.split(':'); return names.split(',').filter(Boolean).map(name => ({ system, name })); });

/** What is wrong with the files that people write. */
export function problems({ abilities, added = [], beside = {}, inventory, entries: own, outside: further, features, references, phases, exists }) {
  const wrong = [], ids = new Set(inventory.map(one => one.id)), works = new Set(phases.map(phase => phase.id));
  const known = (owner, refs) => { for (const { system, name } of refsOf(refs)) if (!references[system]?.compared.includes(name)) wrong.push(`${owner}: ${system}:${name} is not in references.json`); };
  if (own.map(one => one.id).join() !== inventory.map(one => one.id).join()) wrong.push('entries.mjs has other entries, or another order, than the inventory');
  for (const { id, ar, code, state, refs, gaps } of own) {
    if (!ar) wrong.push(`${id}: the Arabic name is missing`);
    if (!buildStates[state]) wrong.push(`${id}: "${state}" is no state`);
    if (state === 'whole' && (!code.length || gaps.some(gap => gap.severity === 'high'))) wrong.push(`${id}: whole, but without code or with a serious gap`);
    if (state !== 'whole' && !gaps.length) wrong.push(`${id}: ${state} without a reason`);
    if (state === 'none' && code.length) wrong.push(`${id}: not built, but has code`);
    for (const file of code.map(fileOf)) if (!exists(file)) wrong.push(`${id}: ${file} does not exist`);
    for (const gap of gaps) {
      if (!SEVERITIES[gap.severity] || !gap.text || !gap.ar) wrong.push(`${id}: a gap without severity or words`);
      if (gap.severity !== 'owner' && !works.has(gap.work)) wrong.push(`${id}: ${gap.work} is no phase`);
    }
    known(id, refs);
  }
  for (const one of further) {
    if (!CLASSES[one.class] || !one.why || !one.ar) wrong.push(`${one.name}: class, reason or Arabic name is missing`);
    if (one.class === 'exists' && !one.ids.length) wrong.push(`${one.name}: exists, but no entry is named`);
    for (const id of one.ids) if (!ids.has(id)) wrong.push(`${one.name}: ${id} is not in the inventory`);
    known(one.name, one.seen);
  }
  for (const one of added) {
    const { id, code, gaps, name, shows, state } = one;
    if (ids.has(id) || added.filter(other => other.id === id).length > 1) wrong.push(`${id}: the id is used twice`);
    if (!further.some(other => other.name === name && ['core', 'recommended', 'large'].includes(other.class))) wrong.push(`${id}: ${name} is not in outside.mjs as core, recommended or large`);
    if (!['whole', 'part', 'none'].includes(state) || !shows.length || !one.does) wrong.push(`${id}: state, states to show or purpose is missing`);
    if ((state === 'none') === Boolean(code.length)) wrong.push(`${id}: ${state}, and ${code.length ? 'has' : 'has no'} code`);
    if (withoutCounterpart[id]?.filter(Boolean).length === 1) wrong.push(`${id}: the reason why the framework has no counterpart is missing in one language`);
    if (state === 'part' && !gaps.length) wrong.push(`${id}: part without a reason`);
    for (const file of code.map(fileOf)) if (!exists(file)) wrong.push(`${id}: ${file} does not exist`);
    for (const gap of gaps) if (!SEVERITIES[gap.severity] || !gap.text || !gap.ar || !works.has(gap.work)) wrong.push(`${id}: a gap without severity, phase or words`);
  }
  for (const one of features) {
    if (!FEATURES[one.state]) wrong.push(`${one.name}: "${one.state}" is no state`);
    if (one.state !== 'none' && !exists(one.where)) wrong.push(`${one.name}: ${one.where || 'no file'} does not exist`);
    for (const id of one.ids) if (!ids.has(id)) wrong.push(`${one.name}: ${id} is not in the inventory`);
  }
  for (const one of abilities) {
    if (!ids.has(one.id)) wrong.push(`${one.name}: ${one.id} is not in the inventory`);
    if (one.weighed && one.weighed.split(' ').length !== questions.length) wrong.push(`${one.id} ${one.name}: not every question has an answer`);
    if (!VERDICTS[one.verdict] || !one.ar || !one.why || !one.whyAr) wrong.push(`${one.id} ${one.name}: verdict, reason or Arabic words are missing`);
    known(`${one.id} ${one.name}`, one.seen.replaceAll(/\.\S+/g, ''));
  }
  for (const { title, areas } of Object.values(beside)) for (const { name, points } of areas) for (const one of points) {
    const at = `${title}, ${name}, ${one.name}`;
    if (!POINTS[one.state] || !one.ar || !one.theirs) wrong.push(`${at}: state, Arabic name or source is missing`);
    if (['both', 'other', 'ours'].includes(one.state) && !one.ours) wrong.push(`${at}: no file shows ours`);
    if (one.ours && !exists(one.ours)) wrong.push(`${at}: ${one.ours} does not exist`);
    if (['other', 'part', 'none'].includes(one.state) && !one.why) wrong.push(`${at}: the reason is missing`);
  }
  for (const phase of phases) {
    for (const other of phase.depends) if (!works.has(other)) wrong.push(`${phase.id}: ${other} is no phase`);
    for (const task of phase.tasks) {
      const { state } = task;
      for (const step of Object.keys(STEPS)) if (!MARKS[state[step]]) wrong.push(`${task.id}: ${step} is done, open or none`);
      if (!task.done?.length) wrong.push(`${task.id}: nothing says when it is done`);
      if (state.merged === 'done' && !task.pull_requests.length) wrong.push(`${task.id}: merged without a pull request`);
      if (state.deployed === 'done' && state.merged !== 'done') wrong.push(`${task.id}: on staging without being merged`);
      if (state.verified === 'done' && (state.deployed !== 'done' || !task.evidence.length)) wrong.push(`${task.id}: verified without staging or evidence`);
    }
  }
  return wrong;
}

/** Which pages of the first reference show an entry: the research mapped each of its pages. */
function demoPages(map, routes) {
  const addresses = new Map([...routes.matchAll(/^\| (R\d+) \| ([^|]+?) \| `([^`]+)`/gm)].map(([, id, name, address]) => [id, { name, href: `https://demo.serenity.is${address}` }]));
  const pages = {};
  for (const [, id, rest] of map.matchAll(/^\| (R\d+) [^|]*\| (.+) \|$/gm)) for (const [entry] of rest.matchAll(/LZ-[A-Z]{3}-\d\d/g)) if (addresses.has(id)) (pages[entry] ??= []).push(addresses.get(id));
  return pages;
}

const cell = text => String(text).replaceAll('|', '\\|');
const source = code => `[${code.split('/').at(-1)}](${REPOSITORY}/tree/develop/${code})`;
const slug = text => text.toLowerCase().replaceAll(' ', '-');
/** The states of a specification as words that a page can prove with data-shows="read-only". */
const wordsOf = states => [...new Set(states.split(/[,;] /).map(one => one.toLowerCase().replaceAll(/[^a-z0-9]+/g, '-')))];

function comparison(inventory, specs, pages, references) {
  return entries.map((own, index) => {
    const { id, name, category, priority, decision, purpose, anatomy, states, accessibility, rtl, responsive } = inventory[index];
    const spec = specs.get(id)?.spec;
    return {
      id, en: name, ar: own.ar, category, priority, decision,
      required: { purpose, anatomy, states, shows: wordsOf(states), properties: spec?.props ?? null, events: spec?.events ?? null, keyboard: spec?.keys ?? null, accessibility: spec?.a11y ?? accessibility, rtl: spec?.rtl ?? rtl, responsive, tokens: spec?.tokens ?? null, test: spec?.test ?? inventory[index].acceptance },
      specification: `study/v1/results/component-specs/${slug(category)}.md`,
      build: own.state, code: own.code.map(fileOf),
      references: refsOf(own.refs).map(({ system, name: part }) => ({ system: references[system].name, name: part, ...link(system, part) })),
      demo: pages[id] ?? [], gaps: own.gaps, wanted: capabilities.filter(one => one.id === id && one.verdict === 'add').map(one => ({ en: one.name, ar: one.ar })),
    };
  });
}

/** The second inventory in the form of the first, so that the library measures both in the same way. */
function second(references) {
  return additions.map(own => {
    const { ar, class: kind, why, seen } = outside.find(one => one.name === own.name);
    return { id: own.id, en: own.name, ar, category: 'Beyond the 172', priority: { core: 'Essential', recommended: 'Recommended', large: 'Large' }[kind], why, required: { purpose: own.does, shows: own.shows }, near: own.near, build: own.state, code: own.code.map(fileOf), references: refsOf(seen).map(({ system, name: part }) => ({ system: references[system].name, name: part, ...link(system, part) })), gaps: own.gaps, wanted: [] };
  });
}

function secondPage(all) {
  const built = all.filter(one => one.build === 'whole').length;
  return ['# The second inventory: components beyond the 172', '', NOTE, '', 'Ordered by the owner on 2026-12-24 and, from LZ-ADD-19 on, on 2026-12-26, after the first 172. The first inventory is a record of the start and stays as it is. The library measures both with the same eighteen measures, each apart.', '',
    '| Inventory | Entries | Built or different on purpose |', '| --- | --- | --- |', `| First | ${entries.length} | ${entries.filter(one => ['whole', 'other'].includes(one.state)).length} |`, `| Second | ${all.length} | ${built} |`, `| Together, none counted twice | ${entries.length + all.length} | ${entries.filter(one => ['whole', 'other'].includes(one.state)).length + built} |`, '',
    '| Entry | Class | State | What it does | Closest entry of the 172 | Code | In other systems |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...all.map(one => `| **${one.id}** ${one.en}<br>${one.ar} | ${one.priority} | ${buildStates[one.build]} | ${cell(one.required.purpose)} | ${one.near || '–'} | ${one.code.map(source).join('<br>') || '–'} | ${one.references.map(ref => `[${ref.system}: ${ref.name}](${ref.href})`).join('<br>') || '–'} |`), '',
    '## What is missing', '', ...(all.some(one => one.gaps.length) ? all.flatMap(one => one.gaps.map(gap => `- **${one.id} ${one.en}** (${SEVERITIES[gap.severity].toLowerCase()}, ${gap.work}): ${gap.text}.`)) : [built === all.length ? 'Nothing in the code.' : 'What the table calls "Not built".'])].join('\n') + '\n';
}

function categoryPage(category, list) {
  const systems = [...new Set(list.flatMap(one => one.references.map(ref => ref.system)))];
  const lines = [`# ${category}: Lozema and the reference systems`, '', NOTE, '', `${list.length} entries. What each one must do stands in [the specification](../../../${list[0].specification}). Names lead to the public page of the component, or to the overview of the system where it has none of its own.`, '',
    `| Entry | State | Code | ${systems.join(' | ')} | Pages of the StartSharp demo |`, `| --- | --- | --- |${' --- |'.repeat(systems.length + 1)}`];
  for (const one of list) lines.push(`| **${one.id}** ${one.en}<br>${one.ar} | ${buildStates[one.build]} | ${one.code.map(source).join('<br>') || '–'} | ${systems.map(system => one.references.filter(ref => ref.system === system).map(ref => `[${ref.name}](${ref.href})`).join('<br>') || '–').join(' | ')} | ${one.demo.slice(0, 3).map(page => `[${cell(page.name)}](${page.href})`).join('<br>') || '–'} |`);
  const open = list.filter(one => one.gaps.length);
  lines.push('', '## What is missing or different', '');
  if (!open.length) lines.push('Nothing in the code. What the library shows of it is measured at each build.');
  for (const one of open) for (const gap of one.gaps) lines.push(`- **${one.id} ${one.en}** (${SEVERITIES[gap.severity].toLowerCase()}, ${gap.work}): ${gap.text}.`);
  return lines.join('\n') + '\n';
}

function overviewPage(all, categories, references) {
  const count = (list, state) => list.filter(one => one.build === state).length;
  const row = (name, list) => `| ${name} | ${list.length} | ${Object.keys(buildStates).map(state => count(list, state)).join(' | ')} |`;
  const gaps = all.flatMap(one => one.gaps.map(gap => ({ ...gap, one })));
  return ['# Lozema beside the reference systems', '', NOTE, '', 'All 172 entries of the original inventory, each with its place in the code, its counterparts and its gaps. The same as data: [comparison.json](../comparison.json). This is about the code. How much of it the library shows, documents and tests is measured apart, at each build.', '',
    `| Category | Entries | ${Object.values(buildStates).join(' | ')} |`, `| --- | --- |${' --- |'.repeat(4)}`,
    ...categories.map(name => row(`[${name}](${slug(name)}.md)`, all.filter(one => one.category === name))), row('**Together**', all), '',
    `Of the ${count(all, 'whole')} built ones ${all.filter(one => one.build === 'whole' && one.gaps.some(gap => gap.severity === 'owner')).length} still waits for a word of the owner (LZ-LST-08, finding F-002). So ${all.filter(one => one.build === 'whole' && !one.gaps.some(gap => gap.severity === 'owner')).length} are built with nothing open, 1 is built and waits, ${count(all, 'other')} differ on purpose.`, '', '## What was read', '', '| System | Package | Version | License | Parts compared |', '| --- | --- | --- | --- | --- |',
    ...Object.values(references).map(one => `| [${one.name}](${one.site}) | ${one.package ?? one.packages?.join(', ')} | ${one.version} | ${one.license} | ${one.compared.length} |`), '',
    'Read on 2026-12-24. Only public names, addresses and documentation were used. No code, picture or style of these systems is in Lozema, and none of them is needed to run it.', '',
    `## The ${gaps.length} gaps in the code`, '', '| Severity | Entry | Closed by | What is missing |', '| --- | --- | --- | --- |',
    ...Object.keys(SEVERITIES).flatMap(level => gaps.filter(gap => gap.severity === level).map(gap => `| ${SEVERITIES[level]} | ${gap.one.id} ${gap.one.en} | ${gap.work} | ${cell(gap.text)} |`))].join('\n') + '\n';
}

function recommendedPage(references) {
  const lines = ['# Components beyond the 172', '', NOTE, '', 'What the owner asked to look at on 2026-12-24, and what the reference systems have. This is a list of its own: nothing here is counted in the 172. The essential and the recommended ones were ordered later the same day, the large ones on 2026-12-26. They have an inventory of their own: [additions.md](additions.md).', '', '| Class | Number |', '| --- | --- |', ...Object.entries(CLASSES).map(([kind, name]) => `| ${name} | ${outside.filter(one => one.class === kind).length} |`), ''];
  for (const [kind, name] of Object.entries(CLASSES)) lines.push(`## ${name}`, '', '| Component | Why | In other systems |', '| --- | --- | --- |',
    ...outside.filter(one => one.class === kind).map(one => `| **${one.name}**<br>${one.ar}${one.ids.length ? `<br>${one.ids.join(', ')}` : ''} | ${cell(one.why)} | ${refsOf(one.seen).map(({ system, name: part }) => `[${references[system].name}: ${part}](${link(system, part).href})`).join('<br>') || '–'} |`), '');
  return lines.join('\n').trimEnd() + '\n';
}

function capabilitiesPage(references) {
  const lines = ['# What the reference components can do and ours cannot', '', NOTE, '', 'Read property by property and event by event from the public types of all five systems. Things that Lozema does under another name are not listed. The options of the DevExtreme grid are compared in grid.md.', '', '| Verdict | Number |', '| --- | --- |', ...Object.entries(VERDICTS).map(([verdict, name]) => `| ${name} | ${capabilities.filter(one => one.verdict === verdict).length} |`), ''];
  for (const [verdict, name] of Object.entries(VERDICTS)) lines.push(`## ${name}`, '', '| Entry | Capability | Why | Seen in |', '| --- | --- | --- | --- |', ...capabilities.filter(one => one.verdict === verdict).map(one => `| ${one.id} | **${one.name}**<br>${one.ar} | ${cell(one.why)}<br>${one.whyAr} | ${one.seen.split(' ').map(part => `${references[part[0]].name}: \`${part.slice(2)}\``).join('<br>')} |`), '');
  const again = capabilities.filter(one => one.weighed);
  lines.push(`## The ${again.length} that were put off, weighed again`, '', 'On 2026-12-24, each by eight questions. `new` under the interface means that no component has a place for it yet.', '', `| Entry | Capability | ${questions.join(' | ')} | Verdict |`, `| --- | --- |${' --- |'.repeat(questions.length + 1)}`, ...again.map(one => `| ${one.id} | ${one.name} | ${one.weighed.split(' ').join(' | ')} | ${VERDICTS[one.verdict]} |`), '');
  return lines.join('\n').trimEnd() + '\n';
}

function gridPage() {
  return ['# The data grid, feature by feature', '', NOTE, '', 'Every feature that the owner named on 2026-12-24. "On a real page" means that a person can use it in the application, not only a test.', '', '| State | Number |', '| --- | --- |', ...Object.entries(FEATURES).map(([state, name]) => `| ${name} | ${gridFeatures.filter(one => one.state === state).length} |`), `| Together | ${gridFeatures.length} |`, '',
    '| Feature | Entry | State | Where | DevExtreme option | Ant Design option | To know |', '| --- | --- | --- | --- | --- | --- | --- |',
    ...gridFeatures.map(one => `| ${one.name}<br>${one.ar} | ${one.ids.join(', ')} | ${FEATURES[one.state]} | ${one.where ? source(one.where) : '–'} | ${one.dx || '–'} | ${one.ant || '–'} | ${cell(one.note) || '–'} |`), '',
    'The findings F-002, F-004, F-036 and F-038 are not closed by this table. They stay open until their own conditions are met.'].join('\n') + '\n';
}

const pointsOf = system => system.areas.flatMap(area => area.points);
const tally = points => Object.fromEntries(Object.keys(POINTS).map(state => [state, points.filter(one => one.state === state).length]));

function besidePage(system, extra) {
  const row = (name, points) => `| ${name} | ${points.length} | ${Object.values(tally(points)).join(' | ')} |`;
  const lines = [`# Lozema beside ${system.title}`, '', NOTE, '', system.read, '', 'Each line is something that can be looked at. The points were chosen for this study, so their number says what was looked at. It is no measure of the whole.', '', `| Area | Points | ${Object.values(POINTS).join(' | ')} |`, `| --- |${' --- |'.repeat(6)}`,
    ...system.areas.map(area => row(`${area.name}<br>${area.ar}`, area.points)), row('**Together**', pointsOf(system)), '', ...extra];
  for (const area of system.areas) lines.push(`## ${area.name}`, '', '| Point | State | Seen there | Ours | To know |', '| --- | --- | --- | --- | --- |', ...area.points.map(one => `| ${one.name}<br>${one.ar} | ${POINTS[one.state]} | ${cell(one.theirs)} | ${one.ours ? source(one.ours) : '–'} | ${cell(one.why) || '–'} |`), '');
  return lines.join('\n').trimEnd() + '\n';
}

const kilobytes = bytes => `${Math.round(bytes / 1000)} KB`;
const demoFaults = () => ['## Accessibility of the demo, measured', '', `${measured.startsharp.pages} pages of the public demo with axe-core and the rules of WCAG 2.2 A and AA: ${measured.startsharp.clean} without a fault. Every page of the application of Lozema passes the same rules at each change (tests/app/every-page.test.ts). The demo loads libraries from hosts that this computer could not reach, so a few parts of it may have been missing.`, '', '| Rule | Pages with a fault |', '| --- | --- |', ...Object.entries(measured.startsharp.faults).map(([rule, pages]) => `| ${rule} | ${pages} |`), ''];
const workshop = () => ['## The page of one component, measured', '', `The workshop with a single button loads ${kilobytes(measured.storybook.js)} of JavaScript after compression, the page of Button in the library of Lozema ${kilobytes(measured.storybook.ours)} before the work of DS-25. axe-core finds no fault in either. The interface of the workshop is in English and runs from left to right, ours is in both languages.`, ''];

/** Seven dimensions for each system, side by side and never added up. */
function dimensionsPage(references) {
  const others = Object.entries(references).map(([key, one]) => ({ key, name: one.name, compared: one.compared }));
  const namesIn = list => new Set(list.flatMap(refsOf).map(one => `${one.system}:${one.name}`));
  const here = namesIn([...entries.map(one => one.refs), ...outside.filter(one => one.class === 'exists').map(one => one.seen), ...additions.filter(one => one.state === 'whole').map(one => outside.find(other => other.name === one.name).seen)]);
  const counted = {};
  for (const { key, name, compared } of others) {
    const found = compared.filter(part => here.has(`${key}:${part}`)).length, missed = capabilities.filter(one => one.seen.split(' ').some(part => part.startsWith(`${key}:`)));
    const of = verdict => missed.filter(one => one.verdict === verdict).length, page = measured.page[name];
    counted[name] = { existence: `${found} of its ${compared.length} components have a counterpart that is built`, coverage: `${missed.length} abilities were missing here: ${of('done')} added since, ${of('add')} coming, ${of('later')} put off, ${of('no')} left out with a reason`,
      ...(page && { accessibility: `Same small page in Arabic: ${page.faults.length ? page.faults.join('; ') : 'no fault'}. Ours: no fault`, development: `Same small page: ${kilobytes(page.js)} of JavaScript and ${page.css ? kilobytes(page.css) : 'no'} CSS. Ours: ${kilobytes(measured.page.Lozema.js)} and ${kilobytes(measured.page.Lozema.css)}. Writing code with it was not judged` }) };
  }
  for (const system of Object.values(external)) {
    const count = tally(pointsOf(system)), all = pointsOf(system).length, theirs = all - count.ours;
    counted[system.title] = { behavior: `Of ${theirs} things seen there: ${count.both} here too, ${count.other} in another way, ${count.part} in a smaller form, ${count.none} not here. ${count.ours} only here` };
  }
  const areaOf = (system, name) => { const count = tally(external[system].areas.find(one => one.name === name).points); return `${count.both} points in both, ${count.ours} only here, ${count.part} smaller here, ${count.none} not here`; };
  Object.assign(counted.StartSharp, { existence: 'Its components were the source of the 172 entries. What is missing of its features stands in startsharp.md', coverage: 'Not measured: its source is commercial and was not read', accessibility: `${measured.startsharp.clean} of ${measured.startsharp.pages} pages of its demo without a fault. Of ours, all`, development: 'Not measured: it needs a license' });
  Object.assign(counted.Storybook, { documentation: `Structure: ${areaOf('storybook', 'Documentation structure')}. Property tables: ${areaOf('storybook', 'Property tables')}`, accessibility: `Tools: ${areaOf('storybook', 'Accessibility tools')}. No fault in its interface, none in ours`, development: areaOf('storybook', 'Developer experience') });
  const names = [...others.map(one => one.name), ...Object.values(external).map(one => one.title)];
  const lines = ['# Lozema beside eight systems, in seven dimensions', '', NOTE, '', 'There is no total and no percentage of likeness, because the dimensions do not measure the same thing. A component that exists here may still do less than the one there. The number 148 of 151, which the library shows, says only that so many entries of the inventory with a counterpart are built without a known gap.', '',
    'The small page holds a text field, a checkbox, a choice, tabs, a date field, a table, a button and a window. It was built with each free system in the same way (`measure-others.mjs`). Lozema and Fluent use the date field or the list of the browser in it, which saves them weight. An automatic check finds only a part of all faults, so "no fault" is no proof of accessibility.', ''];
  for (const name of names) lines.push(`## ${name}`, '', '| Dimension | Result |', '| --- | --- |', ...Object.entries(dimensions).map(([key, [title, ar]]) => `| ${title}<br>${ar} | ${cell(judged[name]?.[key] ?? counted[name][key])} |`), '');
  return lines.join('\n').trimEnd() + '\n';
}

function backlogPage(phases) {
  const all = phases.flatMap(phase => phase.tasks);
  const lines = ['# Backlog of the design system', '', NOTE, '', `Ordered by the owner on 2026-12-24. ${all.length} tasks in ${phases.length} phases, apart from the 54 build tasks and from the task management, and counted with neither. One file for each phase in \`backlog/\`.`, '',
    '✓ done, · not yet, – does not apply. No step stands for another: merged is not on staging, and on staging is not verified.', '', '| Step | Done | Of |', '| --- | --- | --- |', ...Object.entries(STEPS).map(([step, name]) => `| ${name} | ${all.filter(task => task.state[step] === 'done').length} | ${all.filter(task => task.state[step] !== 'none').length} |`), ''];
  for (const [at, phase] of phases.entries()) {
    if (at === 0) lines.push('# First part: the 172', '');
    if (phase.id === SECOND_PART) lines.push('# Second part: ordered on 2026-12-24, 23:13 UTC', '', 'New components, the rest of the grid, speed, capabilities, the comparison with eight systems and the final review.', '');
    lines.push(`## ${phase.id} ${phase.title}`, '', `Stream: ${phase.stream}. Waits for: ${phase.depends.join(', ') || 'nothing'}.`, '', `| Task | Done when | ${Object.values(STEPS).join(' | ')} | Pull request |`, `| --- | --- |${' --- |'.repeat(6)}`,
      ...phase.tasks.map(task => `| **${task.id}** ${task.title} | ${task.done.map(cell).join('<br>')} | ${Object.keys(STEPS).map(step => MARKS[task.state[step]]).join(' | ')} | ${task.pull_requests.map(number => `[#${number}](${REPOSITORY}/pull/${number})`).join(', ') || '–'} |`), '');
    for (const task of phase.tasks) for (const left of task.left) lines.push(`- ${task.id}: ${left}.`);
    if (phase.tasks.some(task => task.left.length)) lines.push('');
  }
  return lines.join('\n').trimEnd() + '\n';
}

function selfTest() {
  const good = { abilities: [], inventory: [{ id: 'A' }], entries: [{ id: 'A', ar: 'أ', code: ['a'], state: 'whole', refs: 'C:Button', gaps: [] }], outside: [], features: [], references: { C: { compared: ['Button'] } }, phases: [{ id: 'P', depends: [], tasks: [{ id: 'P.1', done: ['a'], pull_requests: [], evidence: [], state: { implemented: 'open', tested: 'open', merged: 'open', deployed: 'open', verified: 'open' } }] }], exists: () => true };
  const entry = change => ({ ...good, entries: [{ ...good.entries[0], ...change }] });
  const task = change => ({ ...good, phases: [{ ...good.phases[0], tasks: [{ ...good.phases[0].tasks[0], ...change, state: { ...good.phases[0].tasks[0].state, ...change.state } }] }] });
  const gap = { severity: 'high', work: 'P', text: 'a', ar: 'أ' };
  const cases = [[good, 0], [{ ...good, inventory: [{ id: 'A' }, { id: 'B' }] }, 1], [entry({ refs: 'C:Butto' }), 1], [entry({ state: 'part' }), 1], [entry({ gaps: [gap] }), 1], [entry({ state: 'part', gaps: [{ ...gap, work: 'X' }] }), 1], [entry({ state: 'none', gaps: [gap] }), 1],
    [{ ...good, exists: () => false }, 1], [task({ state: { merged: 'done' } }), 1], [task({ state: { deployed: 'done' } }), 1], [{ ...good, outside: [{ name: 'a', ar: 'أ', class: 'exists', why: 'a', seen: '', ids: [] }] }, 1], [{ ...good, features: [{ name: 'a', ids: ['Z'], state: 'none', where: '' }] }, 1],
    [{ ...good, abilities: [{ id: 'A', name: 'a', ar: 'أ', seen: 'C:Button.gone C:Butto.on:x', verdict: 'add', why: 'a', whyAr: 'أ' }] }, 1],
    [{ ...good, added: [{ id: 'A', name: 'a', code: ['a'], state: 'whole', shows: ['x'], does: 'a', gaps: [] }], outside: [{ name: 'a', ar: 'أ', class: 'core', why: 'a', seen: '', ids: [] }] }, 1], [{ ...good, added: [{ id: 'N', name: 'b', code: [], state: 'whole', shows: ['x'], does: 'a', gaps: [] }] }, 2]];
  cases.push([{ ...good, beside: { a: { title: 'a', areas: [{ name: 'a', points: [{ name: 'a', ar: 'أ', theirs: 'a', ours: '', state: 'both', why: '' }, { name: 'b', ar: 'أ', theirs: 'a', ours: '', state: 'none', why: '' }] }] } } }, 2]);
  cases.forEach(([given, count], index) => { const found = problems(given); if (found.length !== count) throw new Error(`Self test ${index}: ${found.join('; ') || 'nothing found'}`); });
}

selfTest();
const results = 'study/v1/results';
const inventory = Object.values(JSON.parse(read(`${results}/component-inventory.json`)));
const specs = new Map(JSON.parse(read(`${results}/component-specs/specs.json`)).components.map(one => [one.id, one]));
const references = JSON.parse(read('study/v2/references.json')).systems;
const phases = fs.readdirSync(path.join(ROOT, PLAN, 'backlog')).toSorted().map(name => JSON.parse(read(`${PLAN}/backlog/${name}`)));
const wrong = problems({ abilities: capabilities, added: additions, beside: external, inventory, entries, outside, features: gridFeatures, references, phases, exists: file => fs.existsSync(path.join(ROOT, file)) });
if (!wrong.length) {
  const all = comparison(inventory, specs, demoPages(read(`${results}/gap-map.md`), read(`${results}/route-inventory.md`)), references);
  const categories = [...new Set(all.map(one => one.category))];
  const files = { 'comparison.json': JSON.stringify(all, null, 1) + '\n', 'additions.json': JSON.stringify(second(references), null, 1) + '\n', 'additions.md': secondPage(second(references)), 'comparison/README.md': overviewPage(all, categories, references), ...Object.fromEntries(categories.map(name => [`comparison/${slug(name)}.md`, categoryPage(name, all.filter(one => one.category === name))])), 'capabilities.md': capabilitiesPage(references), 'recommended.md': recommendedPage(references), 'grid.md': gridPage(), 'startsharp.md': besidePage(external.startsharp, demoFaults()), 'storybook.md': besidePage(external.storybook, workshop()), 'dimensions.md': dimensionsPage(references), [`../../${PLAN}/backlog.md`]: backlogPage(phases) };
  for (const [name, text] of Object.entries(files)) {
    const file = path.join(HERE, name);
    if (!process.argv.includes('--check')) { fs.mkdirSync(path.dirname(file), { recursive: true }); fs.writeFileSync(file, text); }
    else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replaceAll('\r', '') !== text) wrong.push(`${name} is older than the files it is made from. Run: pnpm design-system:docs`);
  }
}
for (const line of wrong) console.error(line);
if (wrong.length) process.exit(1);
console.log(`${entries.length} entries, ${additions.length} added ones, ${outside.length} further components, ${gridFeatures.length} features of the grid, ${phases.flatMap(phase => phase.tasks).length} tasks, no fault`);
