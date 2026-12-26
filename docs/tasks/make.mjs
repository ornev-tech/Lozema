// Makes backlog.md and matrix.md from the files in backlog/, one for each phase. With --check it only compares, and fails for a wrong file.
import fs from 'node:fs';
import path from 'node:path';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..');
const STATES = { designed: 'Designed', frontend: 'Frontend implemented', backend: 'Backend implemented', database: 'Database integrated', tests: 'Automated tests passed', merged: 'Merged into develop', staging: 'Deployed to staging', verified: 'Verified on staging', review: 'Human review pending' };
const BUILT = ['frontend', 'backend', 'database'];
const FIELDS = ['id', 'title', 'size', 'description', 'depends', 'acceptance', 'source', 'required_tests', 'states', 'pull_requests', 'evidence', 'limitations'];
const SIZES = { S: 1, M: 2, L: 4 };
const MARKS = { done: '✓', open: '·', none: '–' };

export function problems(phases, exists = file => fs.existsSync(path.join(ROOT, file))) {
  const all = new Map(phases.flatMap(phase => phase.tasks.map(task => [task.id, task]))), wrong = [];
  if (all.size !== phases.flatMap(phase => phase.tasks).length) wrong.push('An id is used twice');
  for (const [id, task] of all) {
    for (const field of FIELDS) if (task[field] === undefined || task[field] === '' || (['acceptance', 'source', 'required_tests'].includes(field) && !task[field].length)) wrong.push(`${id}: ${field} is missing`);
    for (const other of task.depends ?? []) if (!all.has(other)) wrong.push(`${id}: ${other} does not exist`);
    if (!SIZES[task.size]) wrong.push(`${id}: size is S, M or L`);
    const states = task.states ?? {};
    for (const state of Object.keys(STATES)) if (state !== 'review' && !(states[state] in MARKS)) wrong.push(`${id}: ${state} is done, open or none`);
    if (states.verified === 'done' && states.staging !== 'done') wrong.push(`${id}: verified without being on staging`);
    if (states.staging === 'done' && states.merged !== 'done') wrong.push(`${id}: on staging without being merged`);
    if (states.merged === 'done' && !task.pull_requests?.length) wrong.push(`${id}: merged without a pull request`);
    if (states.verified === 'done' && !task.evidence?.length) wrong.push(`${id}: verified without evidence`);
    // Before the work begins a path is a plan. Afterwards it has to be there.
    if (BUILT.every(state => states[state] !== 'open')) for (const file of task.source ?? []) if (!exists(file)) wrong.push(`${id}: ${file} does not exist`);
  }
  if (!wrong.length) try { criticalPath(phases); } catch (error) { wrong.push(error.message); }
  return wrong;
}

export function criticalPath(phases) {
  const all = new Map(phases.flatMap(phase => phase.tasks.map(task => [task.id, task]))), known = new Map();
  const longest = (id, above) => {
    if (above.includes(id)) throw new Error(`Circle: ${[...above, id].join(', ')}`);
    if (!known.has(id)) {
      const before = all.get(id).depends.map(other => longest(other, [...above, id])).toSorted((a, b) => b.length - a.length)[0] ?? { length: 0, ids: [] };
      known.set(id, { length: before.length + SIZES[all.get(id).size], ids: [...before.ids, id] });
    }
    return known.get(id);
  };
  return [...all.keys()].map(id => longest(id, [])).toSorted((a, b) => b.length - a.length)[0];
}

const needsReview = task => task.states.frontend === 'done' && !task.reviewed;
const status = ({ states }) => states.verified === 'done' ? 'Verified on staging' : states.staging === 'done' ? 'On staging, not verified' : states.merged === 'done' ? 'Merged'
  : [...BUILT, 'tests'].every(state => states[state] !== 'open') ? 'Built, not merged' : BUILT.some(state => states[state] === 'done') ? 'In progress' : 'Planned';
const NOTE = '<!-- Made by docs/tasks/make.mjs from docs/tasks/backlog/. Change those files, then run: pnpm tasks:docs -->';

function backlog(phases) {
  const chain = criticalPath(phases), all = phases.flatMap(phase => phase.tasks);
  const lines = ['# Backlog of the task management', '', NOTE, '',
    `Ordered by the owner on 2026-12-24. ${all.length} tasks in ${phases.length} phases, apart from the 54 build tasks and not counted among them. Their states, one by one: [matrix.md](matrix.md).`, '',
    '## Critical path', '', `The longest chain of tasks that wait for each other. Size S counts 1, M 2 and L 4; it is an order of work, not a number of days. Together ${chain.length}.`, '',
    ...chain.ids.map(id => `1. **${id}** ${all.find(task => task.id === id).title}`), ''];
  for (const phase of phases) {
    lines.push(`## ${phase.id} ${phase.title}`, '', `Workstream ${phase.stream}.`, '');
    for (const task of phase.tasks) lines.push(`### ${task.id} ${task.title}`, '', task.description, '',
      `- **State:** ${status(task)}. **Size:** ${task.size}`, `- **Depends on:** ${task.depends.join(', ') || 'nothing'}`, '- **Done when:**', ...task.acceptance.map(one => `  - ${one}`),
      `- **Source:** ${task.source.map(one => `\`${one}\``).join(', ')}`, `- **Tests:** ${task.required_tests.map(one => one.startsWith('none') ? one : `\`${one}\``).join(', ')}`,
      `- **Pull request:** ${task.pull_requests.map(number => `[#${number}](https://github.com/ornev-tech/Lozema/pull/${number})`).join(', ') || 'none yet'}`,
      `- **Evidence:** ${task.evidence.join('; ') || 'none yet'}`, `- **Limits:** ${task.limitations.join('; ') || 'none known'}`, '');
  }
  return lines.join('\n').trimEnd() + '\n';
}

function matrix(phases) {
  const all = phases.flatMap(phase => phase.tasks), names = Object.entries(STATES);
  const state = (task, key) => key === 'review' ? needsReview(task) ? 'yes' : MARKS[task.states.frontend === 'none' || task.reviewed ? 'none' : 'open'] : MARKS[task.states[key]];
  return ['# Matrix of the task management', '', NOTE, '', '✓ done, · not yet, – does not apply. No state stands for another: merged is not delivered, and delivered is not verified. The last column says that the work is there and a person has not looked at it.', '',
    '| State | Done | Of |', '| --- | --- | --- |',
    ...names.filter(([key]) => key !== 'review').map(([key, name]) => `| ${name} | ${all.filter(task => task.states[key] === 'done').length} | ${all.filter(task => task.states[key] !== 'none').length} |`), `| Human review pending | ${all.filter(needsReview).length} | |`, '',
    `| Task | ${names.map(([, name]) => name).join(' | ')} | Pull request |`, `| --- |${' --- |'.repeat(names.length + 1)}`,
    ...all.map(task => `| ${task.id} ${task.title} | ${names.map(([key]) => state(task, key)).join(' | ')} | ${task.pull_requests.map(number => `[#${number}](https://github.com/ornev-tech/Lozema/pull/${number})`).join(', ')} |`)].join('\n') + '\n';
}

function selfTest() {
  const task = { id: 'A', title: 'a', size: 'S', description: 'a', depends: [], acceptance: ['a'], source: ['gone'], required_tests: ['a'], states: Object.fromEntries(Object.keys(STATES).filter(key => key !== 'review').map(key => [key, 'open'])), pull_requests: [], evidence: [], limitations: [] };
  const of = (...tasks) => [{ id: 'P', tasks: tasks.map(one => ({ ...task, ...one, states: { ...task.states, ...one.states } })) }];
  const built = { frontend: 'none', backend: 'done', database: 'none' };
  const cases = [[of({}), 0], [of({ depends: ['B'] }), 1], [of({ depends: ['B'] }, { id: 'B', depends: ['A'] }), 1], [of({}, {}), 1], [of({ acceptance: [] }), 1], [of({ states: { merged: 'done' } }), 1],
    [of({ states: { staging: 'done' } }), 1], [of({ states: { verified: 'done' } }), 2], [of({ states: built }), 1], [of({ size: 'X' }), 1]];
  cases.forEach(([phases, count], index) => { const found = problems(phases, () => false); if (found.length !== count) throw new Error(`Self test ${index}: ${found.join('; ') || 'nothing found'}`); });
}

selfTest();
const phases = fs.readdirSync(path.join(HERE, 'backlog')).filter(name => name.endsWith('.json')).toSorted().map(name => JSON.parse(fs.readFileSync(path.join(HERE, 'backlog', name), 'utf8')));
const wrong = problems(phases);
if (!wrong.length) for (const [name, text] of [['backlog.md', backlog(phases)], ['matrix.md', matrix(phases)]]) {
  const file = path.join(HERE, name);
  if (!process.argv.includes('--check')) fs.writeFileSync(file, text);
  else if (!fs.existsSync(file) || fs.readFileSync(file, 'utf8').replaceAll('\r', '') !== text) wrong.push(`${name} is older than backlog/. Run: pnpm tasks:docs`);
}
for (const line of wrong) console.error(line);
if (wrong.length) process.exit(1);
console.log(`${phases.flatMap(phase => phase.tasks).length} tasks, no fault`);
