// Makes the ten documents of this folder from data/. With --check it only compares, and fails for a wrong file. --self-test plants faults.
import fs from 'node:fs';
import path from 'node:path';
import { elements } from './data/elements.mjs';
import { deferred, releases, tasks } from './data/tasks.mjs';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../../..');
const KINDS = {
  V: ['Fully implemented and verified', 'Its documentation was read, and Lozema has it with tests.'],
  P: ['Partially implemented', 'A part that administrative work needs is missing.'],
  M: ['Missing', 'Nothing in Lozema does it.'],
  C: ['Available through composition', 'Two or three parts of Lozema give it, without code of its own.'],
  D: ['Duplicate', 'The same function as another row: a second technique, a kind, or a new name.'],
  B: ['Module-specific', 'Belongs into the module that needs it.'],
  O: ['Outside Core scope', 'No use in an administration was found.'],
  W: ['Deferred pending verification', 'Its documentation could not be opened. Nothing is built from this row before somebody read it.'],
};
const STATES = { planned: 'Planned', active: 'In progress', built: 'Built, not merged', merged: 'Merged into develop', verified: 'Verified', blocked: 'Blocked' };
const PRIORITIES = {
  P1: 'Other tasks or most modules wait for it', P2: 'Many modules use it, and there is a way around it today', P3: 'Useful, and nothing waits for it',
};
const ORDER = { 4.1: 'Record selection', 4.2: 'Dynamic date range', 4.3: 'Filter bar', 4.4: 'Tree view and tree grid', 4.5: 'Message center', 4.6: 'Status, flags, favorites', 4.7: 'Actionable notifications', 4.8: 'Icon library', 4.9: 'Dialog', '4.10': 'Rich text editor', 4.11: 'Charts', 4.12: 'Timeline', 4.13: 'Saved views', 4.14: 'Quick view', 4.15: 'Color picker' };
const NOTE = '<!-- Made by docs/roadmaps/component-expansion/make.mjs from data/. Change those files, then run: pnpm roadmap:docs -->';
const FIELDS = ['id', 'name', 'release', 'priority', 'order', 'files', 'have', 'missing', 'solution', 'accept', 'state'];

export function problems(data, exists = file => fs.existsSync(path.join(ROOT, file))) {
  const { elements: rows, tasks: work, deferred: later, releases: steps } = data;
  const wrong = [], ids = [...work, ...later].map(one => one.id), all = new Map(work.map(one => [one.id, one])), slugs = new Map(rows.map(one => [one.slug, one]));
  const rank = id => steps.findIndex(one => one.id === id);
  if (new Set(ids).size !== ids.length) wrong.push('An id is used twice');
  if (rows.length !== 198 || slugs.size !== 198) wrong.push(`The comparison has 198 elements, not ${slugs.size}`);
  for (const one of rows) {
    if (!KINDS[one.kind]) wrong.push(`${one.slug}: ${one.kind} is no class`);
    if (one.kind === 'D' && (!slugs.has(one.of) || slugs.get(one.of).kind === 'D')) wrong.push(`${one.slug}: repeats ${one.of}, which is no row of its own`);
    if ('PM'.includes(one.kind) && !one.tasks.length) wrong.push(`${one.slug}: something is missing and no task has it`);
    if ('VPC'.includes(one.kind) && !one.has.length) wrong.push(`${one.slug}: no component is named`);
    if (one.kind === 'V' && one.read === '-') wrong.push(`${one.slug}: verified without documentation`);
    for (const id of one.tasks) if (!ids.includes(id)) wrong.push(`${one.slug}: ${id} does not exist`);
  }
  for (const one of work) {
    for (const field of FIELDS) if (!one[field]?.length) wrong.push(`${one.id}: ${field} is missing`);
    if (rank(one.release) < 0) wrong.push(`${one.id}: ${one.release} is no release`);
    if (!PRIORITIES[one.priority]) wrong.push(`${one.id}: ${one.priority} is no priority`);
    if (!STATES[one.state]) wrong.push(`${one.id}: ${one.state} is no state`);
    if (one.state === 'blocked' && !one.blocked) wrong.push(`${one.id}: blocked by what?`);
    if (['built', 'merged', 'verified'].includes(one.state) && !one.evidence.length) wrong.push(`${one.id}: ${one.state} without evidence`);
    if (['merged', 'verified'].includes(one.state) && !one.pulls.length) wrong.push(`${one.id}: ${one.state} without a pull request`);
    for (const file of one.files) if (!exists(file)) wrong.push(`${one.id}: ${file} does not exist`);
    for (const id of one.depends) {
      const before = all.get(id);
      if (!before) wrong.push(`${one.id}: ${id} does not exist`);
      else if (rank(before.release) > rank(one.release)) wrong.push(`${one.id}: waits for ${id} of a later release`);
      else if (['merged', 'verified'].includes(one.state) && !['merged', 'verified'].includes(before.state)) wrong.push(`${one.id}: ${one.state} before ${id}`);
    }
  }
  for (const group of Object.keys(ORDER)) if (!work.some(one => one.order === group)) wrong.push(`${group} of the order has no task`);
  if (!wrong.length && waves(work).flat().length !== work.length) wrong.push('Tasks wait for each other in a circle');
  return wrong;
}

/** Tasks that can go on at the same time, wave after wave. */
function waves(all) {
  const done = new Set(), found = [];
  for (;;) {
    const wave = all.filter(one => !done.has(one.id) && one.depends.every(id => done.has(id) || !all.some(other => other.id === id)));
    if (!wave.length) return found;
    wave.forEach(one => done.add(one.id));
    found.push(wave);
  }
}

const cell = text => String(text).replaceAll('|', '\\|');
const table = (head, rows) => [`| ${head.join(' | ')} |`, `|${' --- |'.repeat(head.length)}`, ...rows.map(row => `| ${row.map(cell).join(' | ')} |`)];
const code = names => names.map(name => `\`${name}\``).join(', ') || '-';
const link = id => `[${id}](${id.startsWith('X') ? 'DEFERRED-COMPONENTS' : 'IMPLEMENTATION-TASKS'}.md#${id.toLowerCase()})`;
const heading = one => [`<a id="${one.id.toLowerCase()}"></a>`, '', `### ${one.id} ${one.name}`];
const count = (list, key, value) => list.filter(one => one[key] === value).length;
const page = (title, lines) => [`# ${title}`, '', NOTE, '', ...lines, ''].join('\n');
const read = one => {
  const [version, family] = one.read.split('/');
  if (one.read === '-') return 'Not read';
  if (one.read.startsWith('a:')) return `Class \`${one.read.slice(2)}\`, open packages 1.154`;
  if (one.read.startsWith('r:')) return `API reference, \`${one.read.slice(2)}\``;
  if (one.read.startsWith('x:')) return 'Older guideline page';
  return `Guideline page, version 1.${version}${family ? `, page of the family (${family})` : ''}`;
};

function documents() {
  const kinds = Object.keys(KINDS).map(kind => [kind, ...KINDS[kind], count(elements, 'kind', kind)]);
  const own = elements.filter(one => one.kind !== 'D').length, first = tasks.filter(one => one.release === '1.1');
  const unread = elements.filter(one => one.read === '-');
  return {
    'README.md': page('Component expansion', [
      'What Lozema still needs so that the author of a module does not have to build components of their own. Ordered by the owner on 2026-12-26. The measure is what a component can do, not how another product looks and not the number of components.', '',
      '**This is a plan apart from the core.** The [roadmap of the core](../../ROADMAP.md) comes first. Nothing here delays it, and no task of the core is repeated here.', '',
      ...table(['Document', 'Question that it answers'], [
        ['[Gap analysis](SAP-FIORI-GAP-ANALYSIS.md)', 'What did the check of the 198 elements find?'], ['[Master inventory](COMPONENT-MASTER-INVENTORY.md)', 'Where does each of the 198 stand?'],
        ['[Priorities](COMPONENT-PRIORITIES.md)', 'What comes first, and why?'], ['[Version roadmap](VERSION-ROADMAP.md)', 'Which release brings what?'],
        ['[Technical dependencies](TECHNICAL-DEPENDENCIES.md)', 'What waits for what, and which limits hold?'], ['[Acceptance criteria](ACCEPTANCE-CRITERIA.md)', 'When is a component finished?'],
        ['[Implementation tasks](IMPLEMENTATION-TASKS.md)', 'What exactly is to be built?'], ['[Progress](PROGRESS-TRACKER.md)', 'What is done, with which evidence?'], ['[Deferred](DEFERRED-COMPONENTS.md)', 'What is left out, and when would it come in?'],
      ]), '',
      '## State', '', ...table(['Release', 'Tasks', 'Merged'], releases.slice(1).map(one => [`${one.id} ${one.name}`, count(tasks, 'release', one.id), tasks.filter(task => task.release === one.id && ['merged', 'verified'].includes(task.state)).length])), '',
      '## How to change it', '', 'The documents are made from `data/elements.mjs` and `data/tasks.mjs`. Change those and run `pnpm roadmap:docs`. `pnpm check:roadmap` fails when a document differs, a gap has no task, a task waits for something later or in a circle, or something is called finished without evidence.', '',
      '## بالعربية', '', `خطة توسعة المكونات منفصلة عن خطة النواة، والنواة أولًا. راجعنا ${elements.length} عنصرًا: ${count(elements, 'kind', 'V')} مكتمل ومتحقق منه، و${count(elements, 'kind', 'P')} ينقصه جزء، و${count(elements, 'kind', 'M')} غير موجود، والباقي مكرر أو يتركب من مكونات موجودة أو خارج النواة. الأعمال كلها في [صفحة المهام](IMPLEMENTATION-TASKS.md).`,
    ]),
    'SAP-FIORI-GAP-ANALYSIS.md': page('Gap analysis', [
      'The owner named the reference system in the order; the documents of Lozema call it "the reference system". Its functions were compared, not its looks, and no code, text or picture of it was taken over.', '',
      '## Result', '', ...table(['Class', 'Elements', 'Meaning'], kinds.map(([, name, about, number]) => [name, number, about])), '',
      `${count(elements, 'kind', 'D')} of the ${elements.length} repeat another row, so ${own} functions remain. A second technique for the same element is never counted twice.`, '',
      '## Against the first count', '', 'The first comparison said 127 complete, 55 partial, 13 missing and 3 not needed. It rested on short descriptions. After reading the documentation and the code of Lozema:', '',
      '- Of the 127, 69 hold. 33 are duplicates, 13 come by composition, 8 lack something after all and 4 cannot be judged yet.',
      '- Of the 55, 40 hold. 11 are duplicates, 3 belong to a module and 1 is complete.',
      '- Of the 13, 10 hold. 2 are outside of the core and 1 belongs to a module.', '- The 3 stay outside of the core.', '',
      'It was also wrong in the other direction. Lozema already has shared views with rights, conditions that exclude, branches that load when they open, a direction for each paragraph, and a cleaner for formatted text on the server.', '',
      '## What was read, and what was not', '', 'Three sources: the published design guideline, the published API reference, and the open packages of version 1.154 (Apache License 2.0), of which only names, properties and descriptions were read.', '',
      '- The newest guideline could not be opened from the build environment. The pages read are older versions, mostly 1.136. The inventory names the version of each. Read the newest page again before a task begins.',
      `- ${unread.length} elements were not read: ${unread.map(one => one.name).join(', ')}. Those that Lozema may need are in the class "${KINDS.W[0]}"; the others are outside of the core, repeat a row, or are composed.`,
      '- "Verified" means that the documented functions were compared with the code and that the tests of the library cover the component. Nobody tried both side by side.', '',
      '## The largest gaps', '', ...table(['Group of the order', 'Missing', 'Tasks'], Object.entries(ORDER).toSorted(([a], [b]) => a.split('.')[1] - b.split('.')[1]).map(([group, name]) => {
        const mine = tasks.filter(one => one.order === group);
        return [`${group} ${name}`, mine.map(one => one.missing).join(' '), mine.map(one => link(one.id)).join(', ')];
      })), '',
      '## Earlier decisions that the order replaces', '', 'Decided in `study/v2/capabilities.md` before the order of 2026-12-26:', '',
      '- No second axis in a chart: now CX-15.', '- No moving or resizing of dialogs: now CX-12, as a component of its own.', '- No opacity for colors: now CX-22, only when a page asks for it.', '- Moving in trees was put off: now CX-07 and CX-08.', '',
      'Two stay: no underlined text, also not in the rich text editor, and no upload of a whole folder (X-08).',
    ]),
    'COMPONENT-MASTER-INVENTORY.md': page('Master inventory', [
      `All ${elements.length} elements of the reference system, version 1.154, each in one class.`, '',
      ...kinds.flatMap(([kind, name, about, number]) => [`## ${name} (${number})`, '', about, '', ...table(kind === 'D' ? ['Element', 'Repeats', 'In Lozema', 'Read', 'Note'] : ['Element', 'In Lozema', 'Read', 'Note', 'Task'],
        elements.filter(one => one.kind === kind).map(one => kind === 'D' ? [one.name, elements.find(other => other.slug === one.of).name, code(one.has), read(one), one.note || '-'] : [one.name, code(one.has), read(one), one.note || '-', one.tasks.map(link).join(', ') || '-'])), '']),
    ].slice(0, -1)),
    'COMPONENT-PRIORITIES.md': page('Priorities', [
      ...table(['Priority', 'Meaning', 'Tasks'], Object.entries(PRIORITIES).map(([id, about]) => [id, about, count(tasks, 'priority', id)])), '',
      'A task goes up when another task waits for it, when it touches how data is stored, or when most lists and forms use it. Looks alone never raise it.', '',
      ...releases.slice(1).flatMap(one => [`## ${one.id} ${one.name}`, '', ...table(['Priority', 'Task', 'Component', 'Missing'], tasks.filter(task => task.release === one.id).toSorted((a, b) => a.priority.localeCompare(b.priority)).map(task => [task.priority, link(task.id), task.name, task.missing])), '']),
    ].slice(0, -1)),
    'VERSION-ROADMAP.md': page('Version roadmap', [
      'Nothing of Lozema has been released yet. All packages carry 0.1.0, and milestone 8 on GitHub is "Release 0.1.0". That number stays. **1.0** is the name for the finished core after the review of the owner and the Design Freeze; 1.1 to 1.5 follow as the owner named them. No existing release gets another number.', '',
      'New components and optional properties are a minor release. A change that breaks something is not planned in any of them.', '',
      ...releases.flatMap(one => {
        const mine = tasks.filter(task => task.release === one.id);
        return [`## ${one.id} ${one.name}`, '', one.about, '', ...(mine.length ? mine.map(task => `- ${link(task.id)} ${task.name}`) : ['- [Milestones of the core](https://github.com/Lozema/Lozema/milestones?state=open)', '- [Roadmap of the core](../../ROADMAP.md)']), ''];
      }),
      '## Gates that stay', '', 'Pull requests go to `develop`. The branch `main`, a public release, the Design Freeze and production need the explicit words of the owner. A release ends with one check of everything, such as CX-27; single tasks run the tests of what they touch.',
    ]),
    'TECHNICAL-DEPENDENCIES.md': page('Technical dependencies', [
      '## Order of 1.1', '', 'Tasks of one step do not wait for each other.', '', ...waves(first).map((wave, at) => `${at + 1}. ${wave.map(one => `${link(one.id)} ${one.name}`).join(', ')}`), '',
      '## Later releases', '', ...table(['Task', 'Component', 'Waits for'], tasks.filter(one => one.release !== '1.1').map(one => [link(one.id), one.name, one.depends.map(link).join(', ') || 'nothing'])), '',
      '## Limits that hold', '', '- `lozema-core.css`, `lozema-react.js` and the module kit are almost at their limits (`tests/budgets/`). A new part gets an entry and a style file of its own. Limits are not raised for it.',
      '- Changes to public properties are optional ones. The meaning of an existing one stays.', '- No new package without need. CX-01 takes drawings and not a package. CX-13 uses the editor that is there. Charts stay own SVG.',
      '- Licenses: only MIT, ISC, BSD and Apache 2.0, each named in `THIRD-PARTY-NOTICES.md`.', '- What a component hides is no protection. Rights, checks and states are decided by the server each time.',
      '- Rules that the page and the server both apply (dates, conditions, formatted text, plans) share one file of cases, as the formula does in `tests/formula/cases.json`.', '- CX-05 and CX-10 add tables. They only add, and going back leaves the old version working.',
    ]),
    'ACCEPTANCE-CRITERIA.md': page('Acceptance criteria', [
      'A component is finished when the general list and its own list hold.', '', '## For every component', '',
      ...['Built from the tokens of Lozema, without a color or size of its own, in all six themes and in high contrast', 'Arabic from right to left and English from left to right, with Latin digits where the settings say so', 'Works from 320 pixels to a wide screen, by touch too', 'Works with the keyboard alone, with visible focus, names and announcements; the automatic accessibility check finds nothing', 'No underlined text',
        'Loading, empty, faulty, disabled, read-only and "not allowed" where they can occur', 'Types for TypeScript with a sentence for each property; an example for ASP.NET Core where the server takes part', 'Old uses compile and behave as before', 'No name, drawing or code of the reference system', 'Size limits and licenses are checked'].map(one => `- ${one}`), '',
      '## Its page in the library', '', 'Name and id, purpose, live example with controls, variants and states, properties and events, when to use it and when not, both languages, themes, narrow screens, accessibility, code for TypeScript and ASP.NET Core, what it depends on, and its limits.', '',
      '## Tests', '', 'Each task runs the tests of its component, the checks of the library for it, types, lint, sizes and the security tests of a service that it adds. The whole suite runs in the pull request and at the end of a release. A test is never loosened to pass.', '',
      ...releases.slice(1).flatMap(one => [`## ${one.id} ${one.name}`, '', ...tasks.filter(task => task.release === one.id).flatMap(task => [`**${task.id} ${task.name}**`, '', ...task.accept.map(line => `- ${line}`), '']) ]),
    ].slice(0, -1)),
    'IMPLEMENTATION-TASKS.md': page('Implementation tasks', [
      `${tasks.length} tasks. Paths name what stands today. Their criteria come on top of the [general ones](ACCEPTANCE-CRITERIA.md).`, '',
      ...releases.slice(1).flatMap(one => [`## ${one.id} ${one.name}`, '', ...tasks.filter(task => task.release === one.id).flatMap(task => {
        const rows = elements.filter(element => element.tasks.includes(task.id));
        return [...heading(task), '',
          `- **Status today:** ${task.have}`, `- **Missing:** ${task.missing}`, `- **Solution:** ${task.solution}`, `- **Release:** ${task.release}. **Priority:** ${task.priority}`, `- **Depends on:** ${task.depends.map(link).join(', ') || 'nothing'}`,
          `- **Where:** ${code(task.files)}`, ...(rows.length ? [`- **Elements:** ${rows.map(row => row.name).join(', ')}`] : []), '- **Accepted when:**', ...task.accept.map(line => `  - ${line}`),
          `- **State:** ${STATES[task.state]}${task.blocked ? `: ${task.blocked}` : ''}`, `- **Evidence:** ${[...task.pulls.map(id => `[pull request ${id}](https://github.com/Lozema/Lozema/pull/${id})`), ...task.evidence].join('; ') || 'none yet'}`, ''];
      })]),
    ].slice(0, -1)),
    'PROGRESS-TRACKER.md': page('Progress', [
      'A task is merged only with a pull request, and nothing is finished without evidence. Both are checked.', '', ...table(['State', 'Tasks'], Object.entries(STATES).map(([id, name]) => [name, count(tasks, 'state', id)])), '',
      ...releases.slice(1).flatMap(one => [`## ${one.id} ${one.name}`, '', ...table(['Task', 'Component', 'State', 'Pull request', 'Evidence'], tasks.filter(task => task.release === one.id).map(task => [link(task.id), task.name, STATES[task.state] + (task.blocked ? `: ${task.blocked}` : ''), task.pulls.map(id => `[${id}](https://github.com/Lozema/Lozema/pull/${id})`).join(', ') || '-', task.evidence.join('; ') || '-'])), '']),
    ].slice(0, -1)),
    'DEFERRED-COMPONENTS.md': page('Deferred', [
      'In no release. Nobody works on these until the condition in the last line is met.', '',
      ...deferred.flatMap(one => [...heading(one), '', `- **Kind:** ${one.kind}`, `- **Why not now:** ${one.why}.`, `- **Elements:** ${elements.filter(row => row.tasks.includes(one.id)).map(row => row.name).join(', ') || '-'}`, `- **Comes in when:** ${one.enters}.`, '']),
      '## Waits for its documentation', '', ...elements.filter(one => one.kind === 'W').map(one => `- **${one.name}**: ${one.note}. Lozema has ${code(one.has)}`),
    ]),
  };
}

function selfTest() {
  const data = { elements, tasks, deferred, releases }, change = (list, at, more) => list.map((one, i) => i === at ? { ...one, ...more } : one);
  const partial = elements.findIndex(one => one.kind === 'P'), twice = elements.findIndex(one => one.kind === 'D');
  const planted = [
    { ...data, elements: elements.slice(1) }, { ...data, elements: change(elements, partial, { tasks: [] }) }, { ...data, elements: change(elements, twice, { of: elements[twice].slug }) },
    { ...data, tasks: change(tasks, 0, { state: 'built', evidence: [] }) }, { ...data, tasks: change(tasks, 0, { state: 'merged', evidence: ['x'], pulls: [] }) }, { ...data, tasks: change(tasks, 0, { depends: ['CX-60'] }) },
    { ...data, tasks: change(change(tasks, 0, { depends: [tasks[1].id] }), 1, { depends: [tasks[0].id] }) }, { ...data, tasks: change(tasks, 0, { files: ['no/such/file'] }) }, { ...data, tasks: change(tasks, 0, { accept: [] }) },
    { ...data, tasks: [...tasks, tasks[0]] },
  ];
  const missed = problems(data).length ? -2 : planted.findIndex(one => !problems(one).length);
  if (missed === -2) console.error('FAIL roadmap self-test: the data has faults of its own, so a planted one proves nothing');
  else console.log(missed < 0 ? `roadmap, self-test: all ${planted.length} planted faults were found` : `FAIL roadmap self-test: fault ${missed + 1} was not found`);
  return missed === -1;
}

if (process.argv.includes('--self-test')) process.exit(selfTest() ? 0 : 1);
const wrong = problems({ elements, tasks, deferred, releases });
if (!wrong.length) for (const [name, text] of Object.entries(documents())) {
  const file = path.join(HERE, name);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, text);
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8') !== text) wrong.push(`${name} differs from data/. Run: pnpm roadmap:docs`);
}
for (const line of wrong) console.error(`FAIL ${line}`);
console.log(`roadmap: ${elements.length} elements, ${tasks.length} tasks, ${wrong.length} problems`);
process.exit(wrong.length ? 1 : 0);
