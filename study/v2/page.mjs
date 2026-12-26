/* The comparison as one page to look through: every entry beside the five systems, with a filter.
   node study/v2/page.mjs <file.html>   after: pnpm design-system:docs and pnpm build --web
   It holds public names and addresses only, no picture and no code of another system. */
import fs from 'node:fs';
import path from 'node:path';
import { capabilities } from './capabilities.mjs';
import { gridFeatures } from './grid.mjs';
import { outside } from './outside.mjs';

const HERE = import.meta.dirname, ROOT = path.join(HERE, '../..');
const read = file => fs.readFileSync(path.join(ROOT, file), 'utf8');
const entries = JSON.parse(read('study/v2/comparison.json'));
const covers = new Map(JSON.parse(read('docs/library/dist/site/pages.json')).pages.flatMap(page => page.covers.map(id => [id, page.name])));
const groupsAr = { 'Data grid': 'جدول البيانات', Inputs: 'الإدخال', 'Shell and navigation': 'الإطار والتنقل', 'Admin patterns': 'صفحات الإدارة', Selection: 'الاختيار', 'Lists and records': 'القوائم والسجلات', 'Feedback and status': 'الرسائل والحالة', 'Charts and figures': 'الرسوم والأرقام', Overlays: 'النوافذ والقوائم المنبثقة', Foundations: 'الأساسيات', 'Buttons and actions': 'الأزرار والإجراءات', Forms: 'النماذج', 'Date and time': 'التاريخ والوقت' };
const data = {
  day: process.env.DAY ?? new Date().toISOString().slice(0, 10),
  groups: Object.entries(groupsAr).map(([en, ar]) => ({ en, ar })),
  systems: ['IBM Carbon', 'SAP Fiori', 'Microsoft Fluent UI', 'Ant Design', 'DevExtreme'],
  entries: entries.map(({ id, en, ar, category, priority, build, required, references, demo, gaps, wanted, code }) => ({ id, en, ar, category, priority, build, required: Object.fromEntries(Object.entries(required).filter(([name, text]) => name !== 'shows' && text)), references, demo, gaps: gaps.map(one => ({ en: one.text, ar: one.ar, work: one.work })), wanted, code, page: covers.get(id) ?? null })),
  grid: gridFeatures.map(({ name, ar, state, dx, ant, note }) => ({ en: name, ar, state, dx, ant, note })),
  outside: outside.map(({ name, ar, class: kind, why }) => ({ en: name, ar, kind, why })),
  verdicts: capabilities.length,
};
if (data.entries.some(one => !groupsAr[one.category])) throw new Error('A group has no Arabic name');
const css = read('src/Lozema.Core/dist/lozema-core.css').replace(/@font-face\s*\{[^}]*\}/g, '');
const html = fs.readFileSync(path.join(HERE, 'page.html'), 'utf8').replace('/*CORE*/', () => css).replace('/*DATA*/', () => JSON.stringify(data).replaceAll('<', '\\u003c'));
const file = process.argv[2];
if (!file) throw new Error('Name the file to write');
fs.mkdirSync(path.dirname(file), { recursive: true });
fs.writeFileSync(file, html);
console.log(`${file}: ${data.entries.length} entries, ${html.length} characters`);
