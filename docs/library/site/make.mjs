/* Makes the component library as a folder of plain pages, ready for any web server: docs/library/dist/site.
   Everything on a page comes from the source: the code from samples.tsx, the tests from tests/browser. */
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { openTypes } from './api.mjs';
import { areaFile, areaOf, areas, groupsIn } from './areas.mjs';
import { makePreview } from '../../theme-editor/make-preview.mjs';
import { coverageOf } from './completeness/coverage.mjs';
import { openFramework, without, withoutOwn } from './framework.mjs';
import { groups, parts, tall } from './catalog.mjs';
import { looksOf } from './looks.ts';
import { stateNames, states as ownStates } from './states.mjs';
import { noCounterpart } from './completeness/no-counterpart.mjs';
import { adds, covers, otherNames } from './names.mjs';
import { changesIn, crumbs, overviewOf, tools } from './overview.mjs';
import { propWords } from './props.mjs';
import { entriesOf, bundleEntries, filesOf, hashOf, partEntry } from './entries.mjs';
import { folders, joined } from './read-groups.mjs';
import { sectionNames, sectionsOf } from './sections.mjs';
import { controlsOf, pickerFor } from './shown.ts';
import { themeNames } from './themes.mjs';
import { exampleOf, relatedOf } from './handlers.mjs';
import { usage } from './usage.mjs';
import { weigh, weightText } from './weights.mjs';

const SOURCE = 'https://github.com/Lozema/Lozema/blob/develop';
const escape = text => text.replace(/[&<>"]/g, sign => `&#${sign.charCodeAt(0)};`);

/* What people write for a part that is not a React component. */
const plainCode = {
  Colors: '.my-note {\n  background: var(--lozema-bg-subtle);\n  color: var(--lozema-text-primary);\n}\n',
};

/** Names that are types only. */
const typeNames = new Set(['DiagramValue', 'FileStorage', 'GanttTask', 'GanttScale', 'SchedulerEvent', 'SchedulerView', 'CalendarView', 'DateRange', 'DateRule', 'FilterField', 'FilterGroup', 'FilterCondition', 'GridField', 'GridFilter', 'IconGroup', 'PageMessage', 'IconName', 'ChooserColumn', 'ExportChoice', 'KanbanColumn', 'ListView', 'PageOf', 'PivotLayout', 'SavedView', 'ComboItem', 'Signature', 'Address', 'TimeRange', 'Recurrence', 'Rule']);
const named = one => (typeNames.has(one) ? `type ${one}` : one);

/** Marks in a sample that say which states it shows. They are for the checks, not for the reader. */
const SHOWS = / data-shows="([^"]*)"/g;
const sourceOf = (source, name) => {
  const start = source.search(new RegExp(`export const ${name}: `));
  if (start < 0) return '';
  const next = source.slice(start + 1).search(/\nexport /);
  return source.slice(start, next < 0 ? undefined : start + 1 + next);
};

/** The code of each sample in one language: t('ar', 'en') becomes the words of that language, and the imports are named in full. */
export const codeOf = (source, name, lang) => {
  if (plainCode[name]) return plainCode[name];
  const [head] = new RegExp(`export const ${name}: (Sample|Example) = `).exec(source) ?? [];
  if (!head) return null;
  const start = source.indexOf(head);
  const end = source.slice(start).search(/;\n(\n|$)/);
  const names = { '@lozema/core/icons': new Set(), '@lozema/core/icon-library': new Set(), '@lozema/react': new Set(), '@lozema/react/charts': new Set(), '@lozema/react/content': new Set(), '@lozema/react/advanced-forms': new Set(), '@lozema/react/advanced-choices': new Set(), '@lozema/react/rich-text': new Set(), '@lozema/react/event-calendar': new Set(), '@lozema/react/advanced-charts': new Set(), '@lozema/react/advanced-records': new Set(), '@lozema/react/image-manager': new Set(), '@lozema/react/grid-tools': new Set(), '@lozema/react/grid-import': new Set(), '@lozema/react/pivot-table': new Set(), '@lozema/react/record-picker': new Set(), '@lozema/react/grid-panels': new Set(), '@lozema/react/simple-table': new Set(), '@lozema/react/kanban': new Set(), '@lozema/react/extras': new Set(), '@lozema/react/shell': new Set(), '@lozema/react/layout': new Set(), '@lozema/react/qr-code': new Set(), '@lozema/react/attachments': new Set(), '@lozema/react/reading': new Set(), '@lozema/react/combined-fields': new Set(), '@lozema/react/rules': new Set(), '@lozema/react/heatmap': new Set(), '@lozema/react/comparison': new Set(), '@lozema/react/arrange': new Set(), '@lozema/react/planning': new Set(), '@lozema/react/special-charts': new Set(), '@lozema/react/diagram': new Set(), '@lozema/react/tour': new Set(), '@lozema/react/formula': new Set(), '@lozema/react/file-manager': new Set(), '@lozema/react/document-viewer': new Set(), '@lozema/react/dynamic-dates': new Set(), '@lozema/react/filter-set': new Set(), '@lozema/react/messages': new Set(), '@lozema/react/work-dialog': new Set(), '@lozema/react/business-charts': new Set(), '@lozema/react/record-marks': new Set() };
  const from = { Icons: '@lozema/core/icons', AllIcons: '@lozema/core/icon-library', L: '@lozema/react', Charts: '@lozema/react/charts', Content: '@lozema/react/content', Advanced: '@lozema/react/advanced-forms', Choices: '@lozema/react/advanced-choices', Rich: '@lozema/react/rich-text', Events: '@lozema/react/event-calendar', Figures: '@lozema/react/advanced-charts', Records: '@lozema/react/advanced-records', Images: '@lozema/react/image-manager', Grids: '@lozema/react/grid-tools', Imports: '@lozema/react/grid-import', Pivots: '@lozema/react/pivot-table', Pickers: '@lozema/react/record-picker', Panels: '@lozema/react/grid-panels', Tables: '@lozema/react/simple-table', Boards: '@lozema/react/kanban', Extras: '@lozema/react/extras', Shell: '@lozema/react/shell', Layout: '@lozema/react/layout', Codes: '@lozema/react/qr-code', Files: '@lozema/react/attachments', Reading: '@lozema/react/reading', Fields: '@lozema/react/combined-fields', Rules: '@lozema/react/rules', Heat: '@lozema/react/heatmap', Compared: '@lozema/react/comparison', Arranged: '@lozema/react/arrange', Plans: '@lozema/react/planning', Special: '@lozema/react/special-charts', Flow: '@lozema/react/diagram', Guided: '@lozema/react/tour', Formulas: '@lozema/react/formula', Folders: '@lozema/react/file-manager', Documents: '@lozema/react/document-viewer', Dates: '@lozema/react/dynamic-dates', Filters: '@lozema/react/filter-set', Messages: '@lozema/react/messages', Work: '@lozema/react/work-dialog', Reports: '@lozema/react/business-charts', Marks: '@lozema/react/record-marks' };
  const text = "('(?:[^'\\\\]|\\\\.)*'|\"[^\"]*\")";
  let code = source.slice(start, start + end + 1)
    .replace(SHOWS, '')
    .replace(head, 'export const Example = ')
    /* The drawings of the site stand for the files of an application. */
    .replace(/\bpictures\.(\w+)/g, (_, one) => `'/images/${one.replace(/[A-Z]/g, letter => `-${letter.toLowerCase()}`)}.jpg'`)
    .replace('({ t }) =>', '() =>')
    .replace(/\bnothing\b/g, '() => {}')
    .replace('({ t, values }) =>', '({ values }: { values: Record<string, string | number | boolean> }) =>')
    .replace(new RegExp(`=\\{t\\(${text}, ${text}\\)\\}`, 'g'), (_, ar, en) => `="${(lang === 'ar' ? ar : en).slice(1, -1)}"`)
    .replace(new RegExp(`\\{t\\(${text}, ${text}\\)\\}`, 'g'), (_, ar, en) => (lang === 'ar' ? ar : en).slice(1, -1))
    .replace(new RegExp(`\\bt\\((${text}|\`[^\`]*\`), (${text}|\`[^\`]*\`)\\)( as 'ar' \\| 'en')?`, 'g'), (_, ar, _ar, en) => (lang === 'ar' ? ar : en))
    .replace(new RegExp(`\\b(${Object.keys(from).join('|')})\\.(\\w+)`, 'g'), (_, group, one) => { names[from[group]].add(one); return one; });
  for (const one of ['showToast', 'announce']) if (code.includes(`${one}(`)) names['@lozema/react'].add(one);
  const core = ['formatMoney', 'formatNumber', 'formatPercent', 'iconNames', 'IconName', 'matches'].filter(one => new RegExp(`\\b${one}\\b`).test(code)).map(named);
  const imports = [
    core.length ? `import { ${core.join(', ')} } from '@lozema/core';` : '',
    ...Object.entries(names).map(([file, used]) => (used.size ? `import { ${[...used].toSorted().map(named).join(', ')} } from '${file}';` : '')),
    code.includes('gulf.') ? "/* Your outlines: lists of [longitude, latitude], such as the coordinates of a GeoJSON file. */\nimport { gulf } from './gulf';" : '',
    code.includes('useState') ? `import { ${code.includes('useEffect') ? 'useEffect, ' : ''}useState } from 'react';` : '',
  ].filter(Boolean);
  if (/\bunanswered\b/.test(code)) imports.push('', '/* Stands for a server that has not answered yet. */', 'const unanswered = () => new Promise<never>(() => {});');
  if (/\bwait\(/.test(code)) imports.push('', '/* Stands for your request to the server. */', 'const wait = (ms: number) => new Promise(done => setTimeout(done, ms));');
  code = `${imports.join('\n')}\n\n${code}\n`;
  return code.trimStart();
};

/** What a property is for, in one language: from the comment in the code, or from props.mjs. */
export const wordsOf = (part, { name, doc }, lang) => {
  const own = propWords[`${part}.${name}`] ?? propWords[name];
  if (!own) throw new Error(`${part}.${name} has no words in docs/library/site/props.mjs`);
  if (lang === 'ar') return typeof own === 'string' ? own : own[0];
  if (doc) return doc;
  if (typeof own === 'string') throw new Error(`${part}.${name} has no English words in props.mjs or in the code`);
  return own[1];
};

const titled = (name, lang) => {
  const found = parts.find(one => one.name === name);
  if (!found) throw new Error(`${name} has no page in the library`);
  return { name, title: found[lang] };
};

/* A page without changes says why, instead of leaving the part out without a word. */
const unchanged = ['لم يتغير منذ أول نسخة له. تبدأ القائمة مع أول تغيير.', 'It has not changed since its first version. The list starts with the first change.'];

/** When to use a part, its keys and the rest of its words, in one language. `weight` is the sentence about its size. */
export const usageOf = (name, lang, weight = '') => {
  const at = lang === 'ar' ? 0 : 1;
  const { when, not, keys = [], reader, arabic, near, anatomy = [], responsive, performance, right = [], wrong = [], limits = [], changes = [], methods = [], omit = {} } = usage[name];
  return {
    when: when[at], not: not[at], reader: reader[at], arabic: arabic[at],
    keys: keys.map(([pressed, ...both]) => ({ keys: pressed, words: both[at] })),
    near: near.split(' ').map(other => titled(other, lang)),
    /* A name of the code stands alone, a word stands in both languages. */
    anatomy: anatomy.map(([part, ...both]) => ({ name: Array.isArray(part) ? part[at] : part, isCode: !Array.isArray(part), words: both[at] })),
    responsive: responsive?.[at] ?? '', performance: [performance?.[at], weight].filter(Boolean).join(' '),
    right: right.map(both => both[at]), wrong: wrong.map(both => both[at]), limits: limits.map(both => both[at]),
    changes: changes.map(([since, ...both]) => ({ version: since === 'next' ? ['لم يصدر بعد', 'Not released'][at] : since, words: both[at] })),
    methods: methods.map(([method, type, ...both]) => ({ name: method, type, words: both[at] })),
    omitted: Object.entries(changes.length ? omit : { ...omit, changes: unchanged }).map(([section, both]) => ({ section, title: sectionNames[section][at], words: both[at] })),
  };
};

const APPLICATION = 'examples/Lozema.Admin/Modules';
const unused = ['لا تستخدمه صفحة في تطبيق الإدارة الآن.', 'No page of the administration application uses it yet.'];

/** The files of the application, each with the names that it takes from the library. */
const readApplication = root => fs.globSync(`${APPLICATION}/**/*.tsx`, { cwd: root }).map(file => {
  const text = fs.readFileSync(path.join(root, file), 'utf8');
  const names = new Set([...text.matchAll(/import \{([^}]*)\} from '@lozema\/react[^']*'/g)].flatMap(([, list]) => list.split(',').map(one => one.trim())));
  return { file: file.replaceAll(path.sep, '/'), size: text.length, names };
}).toSorted((a, b) => a.size - b.size);

/** The names of the tests in one file, as they are written there. */
export const testsOf = source => [...source.matchAll(/^\s*test\((?:'((?:[^'\\]|\\.)+)'|"([^"]+)")/gm)].map(found => (found[1] ?? found[2]).replaceAll("\\'", "'"));

const words = {
  ar: { dir: 'rtl', title: 'مكتبة مكونات لوزيما', intro: 'كل مكوّن بمثاله الحي وحالاته وشيفرته وشكله في كل مظهر واختباراته.', status: 'قيد التطوير: لم يُنشر إصدار بعد.', skip: 'تجاوز إلى المحتوى', menu: 'القائمة الجانبية', sections: 'أقسام المكتبة', find: 'ابحث في الصفحات', noPage: 'لا توجد صفحة بهذا الاسم', back: 'الرجوع إلى الصفحة السابقة', search: 'ابحث عن مكوّن', language: 'اللغة', theme: 'المظهر', main: 'المكونات', guides: 'الأدلة', onPage: 'في هذه الصفحة', tools: 'الأدوات والسجلات', home: 'كل المكونات', editor: 'محرر المظهر', device: 'مثل الجهاز', contrast: 'تباين عالٍ', count: 'عدد المكونات', pages: 'عدد الصفحات' },
  en: { dir: 'ltr', title: 'Lozema component library', intro: 'Every component with its live example, its states, its code, its look in every theme and its tests.', status: 'In development: nothing has been released yet.', skip: 'Skip to content', menu: 'Side menu', sections: 'Sections', find: 'Find a page', noPage: 'No page has this name', back: 'Back to the previous page', search: 'Find a component', language: 'Language', theme: 'Theme', main: 'Components', guides: 'Guides', onPage: 'On this page', tools: 'Tools and records', home: 'All components', editor: 'Theme editor', device: 'Same as the device', contrast: 'High contrast', count: 'Components', pages: 'Pages' },
};

/* The guides are written in docs/guides and read by guides/guides.mjs. */
const guidesFile = new URL('./guides/guides.mjs', import.meta.url);
const guides = fs.existsSync(guidesFile) ? (await (await import(guidesFile.href)).readGuides()).toSorted((a, b) => a.order - b.order) : [];

const guideArea = name => {
  const found = areas.find(one => one.guides.includes(name));
  if (!found) throw new Error(`The guide ${name} stands in no area of docs/library/site/areas.mjs`);
  return found;
};

/* These have an icon of their own and the whole width. */
const isAlone = name => ['index', 'theme-editor'].includes(name);

/* One icon for each area; its panel holds the page of the area, then its guides, groups and tools under a heading each. */
const menuOf = ({ lang, name, up, icon }) => {
  const w = words[lang];
  const other = lang === 'ar' ? 'en' : 'ar';
  const button = 'class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn"';
  const mark = isHere => (isHere ? ' aria-current="page"' : '');
  const alone = (file, sign, text) => `<a ${button} href="${up}${file}.html" data-lz-other="${words[other][text]}"${mark(name === file)} data-lz-name><span class="lz-sr">${w[text]}</span>${icon(sign)}</a>`;
  const link = (file, titles, more = '') => ({ file, html: `<a href="${up}${file}.html" data-lz-other="${escape(titles[other])}"${more}${mark(file === name)}><span>${escape(titles[lang])}</span></a>` });
  const under = (title, links) => (links.length && title ? [{ html: `<h3>${escape(title)}</h3>` }, ...links] : links);
  const panels = areas.map(area => {
    const links = [
      link(areaFile(area.id), { ar: `عن قسم ${area.ar}`, en: `About ${area.en}` }),
      ...under(w.guides, guides.filter(one => area.guides.includes(one.name)).map(one => link(`guides/${one.name}`, one.title))),
      ...groupsIn(area.id, groups).flatMap(group => under(group[lang] === area[lang] ? '' : group[lang], group.parts.map(one => link(one.name, one, ` data-lz-words="${one.name} ${escape(otherNames[one.name].join(' '))}"`)))),
      /* The theme editor has an icon of its own at the foot of the rail, where the application has its settings. */
      ...under(w.tools, area.pages.filter(one => one !== 'theme-editor').map(one => link(one, tools[one]))),
    ];
    return { ...area, title: escape(area[lang]), files: links.flatMap(one => one.file ?? []), links: links.map(one => one.html).join('') };
  });
  const own = panels.find(({ files }) => files.includes(name));
  const opener = area => `<button type="button" ${button} data-lz-area aria-controls="menu-${area.id}" aria-expanded="false"${area === own ? ' aria-current="true"' : ''} data-lz-name><span class="lz-sr">${area.title}</span>${icon(area.icon)}</button>`;
  const panel = area => `<div class="lz-area" id="menu-${area.id}"${area === (own ?? panels[0]) ? '' : ' hidden'}><header><div><h2>${area.title}</h2><p>${w.pages}: <bdi class="lz-num">${area.files.length}</bdi></p></div></header><div class="lz-box">${icon('search')}<input class="lz-input" dir="auto" autocomplete="off" placeholder="${w.find}" aria-label="${w.find}" data-lz-find-page></div>${area.links}<p aria-live="polite" data-lz-no-page="${w.noPage}"></p></div>`;
  return `<aside class="lz-side lz-side-areas" aria-label="${w.menu}"><a class="lz-logo lz-logo-header" href="${up}index.html" aria-label="Lozema"></a>
<nav class="lz-areas" aria-label="${w.sections}">${alone('index', 'home', 'home')}${panels.map(opener).join('')}</nav>
<nav class="lz-nav" aria-label="${w.main}">${panels.map(panel).join('')}</nav>
<div class="lz-side-end"><button type="button" ${button} data-lz-toggle-side aria-expanded="${!isAlone(name)}" aria-label="${w.menu}" data-lz-name>${icon('back')}${icon('back')}</button><nav aria-label="${w.editor}">${alone('theme-editor', 'gear', 'editor')}</nav></div></aside>`;
};

/* The header names the area of the page. The theme editor puts its own title and buttons there, see PageHeader; other pages show examples of it, which must stay where they are. */
const topPage = ({ lang, name, up, icon }) => {
  const w = words[lang];
  if (name === 'theme-editor') return `<div class="lz-top-page">${icon('gear')}<div data-lz-page-title></div><a href="${up}theme-editor.html">${w.editor}</a></div>`;
  const area = areas.find(({ id, guides: own, pages }) => name === areaFile(id) || own.some(one => name === `guides/${one}`) || pages.includes(name) || groupsIn(id, groups).some(group => group.parts.some(one => one.name === name)));
  const [sign, file, text] = area ? [area.icon, areaFile(area.id), escape(area[lang])] : ['home', 'index', w.home];
  return `<div class="lz-top-page">${icon(sign)}<a href="${up}${file}.html">${text}</a></div>`;
};

const page = ({ lang, name, title, body, icon, scripts = [], sheets = {} }) => {
  /* A guide stands one folder deeper. */
  const up = name.includes('/') ? '../' : '';
  const w = words[lang];
  const button = 'lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn';
  const list = (id, label, sign, items) => `<div><button type="button" class="${button}" popovertarget="${id}" data-lz-name><span class="lz-sr">${label}</span>${icon(sign)}</button><div class="lz-pop lz-list-pop" id="${id}" popover>${items}</div></div>`;
  const looks = [...Object.entries(themeNames).map(([id, both]) => [id, both[lang === 'ar' ? 0 : 1]]), ['device', w.device], ['contrast', w.contrast]];
  return `<!doctype html>
<html lang="${lang}" dir="${w.dir}" data-lz-theme="azure-accessible">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(title)}</title>
${sheetTags(`${up}../`, sheets)}<link rel="stylesheet" media="print" href="${up}../assets/${assets.sheet('lozema-print')}">
${scriptTags(`${up}../`, ['site', ...scripts])}
</head>
<body class="lz-app" data-lz-side="${isAlone(name) ? 'none' : 'open'}">
<a class="lz-skip" href="#main">${w.skip}</a>
<header class="lz-top">
<button type="button" class="${button}" data-lz-toggle-side aria-expanded="false" aria-label="${w.menu}" data-lz-name>${icon('menu')}</button>
<button type="button" class="${button}" data-lz-back="${up}index.html" aria-label="${w.back}" data-lz-name>${icon('arrow')}</button>
${topPage({ lang, name, up, icon })}
<div class="lz-top-mid"><button type="button" class="lz-btn lz-search-btn" data-lz-search aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">${icon('search')}<span>${w.search}</span><kbd aria-hidden="true">Ctrl K</kbd></button></div>
<div class="lz-top-end">
${list('languages', w.language, 'globe', `<a class="lz-item" lang="ar" dir="rtl" href="${up}../ar/${name}.html">العربية</a><a class="lz-item" lang="en" dir="ltr" href="${up}../en/${name}.html">English</a>`)}
${list('theme-menu', w.theme, 'sun', looks.map(([id, text]) => `<button type="button" class="lz-item" data-lz-choose-theme="${id}" data-lz-command="${w.theme}: ${text}" aria-pressed="${id === 'azure-accessible'}">${text}</button>`).join(''))}
${name === 'theme-editor' ? '<div class="lz-top-actions" data-lz-page-actions></div>' : ''}</div>
</header>
<div class="lz-shell">
${menuOf({ lang, name, up, icon })}
<main class="lz-main" id="main" tabindex="-1">${body}</main>
</div>
</body>
</html>
`;
};

/* The scripts of the admin framework, in the order in which its pages load them. */
const FRAMEWORK = ['Serenity.Assets/bootstrap/js/bootstrap.bundle.min.js', '_content/Lozema.Bridge/flatpickr.min.js', 'Serenity.SleekGrid/index.global.min.js', 'Serenity.Corelib/index.global.min.js', '_content/Lozema.Bridge/lozema-bridge.global.js'];
/** `from` is what bridgeFolders in tests/lib/framework.mjs gives. */
const copyFramework = (from, out) => {
  if (!from['/_content/Lozema.Bridge/']) throw new Error('An example needs the admin framework, but src/Lozema.Bridge is not built');
  fs.cpSync(from['/_content/Lozema.Bridge/'], path.join(out, 'framework/_content/Lozema.Bridge'), { recursive: true });
  /* Their style sheets name fonts and pictures by address, so the folders are copied whole. */
  for (const name of ['Serenity.Assets', 'Serenity.SleekGrid', 'Serenity.Corelib', 'Serenity.Extensions']) fs.cpSync(from[`/${name}/`], path.join(out, 'framework', name), { recursive: true });
};

/** The frame of the playground. Its language, theme and direction come from the address. */
const stagePage = ({ one, lang, data }) => {
  const { dir } = words[lang];
  const sheet = (href, more = '') => `<link rel="stylesheet" href="../../${href}"${more}>\n`;
  const bridge = 'framework/_content/Lozema.Bridge';
  /* A whole page brings its own <main>. */
  const tag = one.frame ? 'div' : 'main';
  return `<!doctype html>
<html lang="${lang}" dir="${dir}" data-lz-theme="azure-accessible">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width">
<title>${escape(one[lang])}</title>
${one.framework ? `<link rel="home" id="ApplicationPath" href="../../framework/">\n${sheet(`${bridge}/framework-${dir}.css`, ' data-framework')}` : ''}${sheet(`assets/${assets.sheet('lozema-core')}`)}${one.framework ? sheet(`${bridge}/lozema-bridge.css`) + sheet(`${bridge}/lozema-bridge-dates.css`) : ''}${[...groupSheets(one), 'site'].map(name => sheet(`assets/${assets.sheet(name)}`)).join('')}${sheet(`assets/${assets.sheet('lozema-print')}`, ' media="print"')}${scriptTags('../../', [`stage-${one.name}`], one.framework)}
</head>
<body><${tag} data-stage></${tag}><script type="application/json">${data}</script><noscript>JavaScript</noscript>${one.framework ? FRAMEWORK.map(file => `<script src="../../framework/${file}"></script>`).join('') : ''}</body>
</html>
`;
};

/** What start/drawn.tsx offers, for the build itself. */
const drawing = async ({ here, bundle }) => {
  const { outputFiles: [{ contents }] } = await bundle({ entryPoints: [path.join(here, 'start/drawn.tsx')], write: false, format: 'esm', platform: 'node', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, banner: { js: "import { createRequire } from 'node:module'; const require = createRequire('file:///');" } });
  return import(`data:text/javascript;base64,${Buffer.from(contents).toString('base64')}`);
};
/** A guide with a box around each piece of code, as the pages of the components have it. */
const withCode = (html, lang, drawnCode) => {
  let at = 0;
  return html.replaceAll(/<pre [^>]*><code>([^<]*)<\/code><\/pre>/g, (_, code) => drawnCode(code.replaceAll(/&(lt|gt|quot|amp);/g, (_sign, name) => ({ lt: '<', gt: '>', quot: '"', amp: '&' })[name]), ++at, lang));
};

/* The files that the pages name. Each page is written after them, because their names hold a hash of what is inside. */
let assets;

/** Builds the scripts and the styles of the site into its folder assets/. */
const makeAssets = async ({ root, here, out, core, bundle, entries }) => {
  const dir = path.join(out, 'assets');
  /* The core and its search name each other, so they get one hash. */
  const own = ['lozema-core', 'lozema-search'];
  const texts = own.map(name => fs.readFileSync(path.join(core, `${name}.js`), 'utf8'));
  const hash = hashOf(...texts);
  const renamed = text => own.reduce((all, name) => all.replaceAll(`./${name}.js`, `./${name}-${hash}.js`), text);
  own.forEach((name, at) => {
    fs.rmSync(path.join(dir, `${name}.js`));
    fs.writeFileSync(path.join(dir, `${name}-${hash}.js`), renamed(texts[at]));
  });
  const built = await bundleEntries({ root, here, entries, bundle, outdir: dir, minify: true, define: { 'process.env.NODE_ENV': '"production"' }, plugins: [
    /* An example with the framework loads its file later, inside a frame that has these scripts. */
    { name: 'framework', setup: build => {
      build.onResolve({ filter: /^@serenity-is\/(corelib|sleekgrid)$/ }, () => ({ path: 'framework', namespace: 'on-page' }));
      build.onLoad({ filter: /.*/, namespace: 'on-page' }, () => ({ contents: 'module.exports = globalThis.Serenity;' })); // dependency-note: the global name of the framework
    } },
    /* The frame and the examples use the same copy of the core. */
    { name: 'core', setup: build => build.onResolve({ filter: /^@lozema\/core$/ }, () => ({ path: `./lozema-core-${hash}.js`, external: true })) },
  ] });
  /* The styles of a folder in groups/ stand on its pages only. The others share one file. */
  const styled = folders.filter(folder => stylesOf(here, folder));
  /* The page with every component takes them as one file, which is much smaller than the sum of the others. */
  const styles = { site: './site.css', 'theme-editor': '../../theme-editor/editor.css', groups: 'styles:every one', ...Object.fromEntries(styled.map(folder => [`group-${folder}`, `styles:${folder}`])) };
  await bundle({ entryPoints: Object.fromEntries(Object.entries(styles).map(([name, file]) => [name, file.startsWith('styles:') ? file : path.join(here, file)])), outdir: dir, minify: true, plugins: [{ name: 'styles', setup: build => {
    build.onResolve({ filter: /^styles:/ }, ({ path: name }) => ({ path: name.slice('styles:'.length), namespace: 'styles' }));
    build.onLoad({ filter: /.*/, namespace: 'styles' }, ({ path: folder }) => ({ contents: folder === 'every one' ? styled.filter(one => !laterFolders.includes(one)).map(one => `@import 'styles:${one}';`).join('\n') : stylesOf(here, folder), resolveDir: path.join(here, 'groups', folder), loader: 'css' }));
  } }] });
  const versions = new Map(fs.readdirSync(dir).filter(file => file.endsWith('.css')).map(file => [file, hashOf(fs.readFileSync(path.join(dir, file)))]));
  return {
    files: filesOf(built, root, out),
    /** The address of a style sheet in assets/. A new version has a new address. */
    sheet: name => `${name}.css?v=${versions.get(`${name}.css`)}`,
    hasStyles: folder => versions.has(`group-${folder}.css`),
  };
};
/** Folders whose parts all come later on the page with every component. */
const laterFolders = groups.filter(group => group.folder && group.parts.every(one => one.later)).map(group => group.folder);
/** The style sheets that the examples of a folder import. */
const stylesOf = (here, folder) => fs.globSync('*.{ts,tsx}', { cwd: path.join(here, 'groups', folder) }).toSorted().flatMap(file => [...fs.readFileSync(path.join(here, 'groups', folder, file), 'utf8').matchAll(/^import '([^']+\.css)';$/gm)].map(([, sheet]) => `@import '${sheet}';`)).join('\n');

/** The tags of the style sheets. `up` leads to the folder of the site. */
const sheetTags = (up, { groups: own = [], isEditor = false } = {}) => ['lozema-core', ...own, 'site', ...(isEditor ? ['theme-editor'] : [])].map(name => `<link rel="stylesheet" href="${up}assets/${assets.sheet(name)}">\n`).join('');
const groupSheets = one => (one.group.folder && assets.hasStyles(one.group.folder) ? [`group-${one.group.folder}`] : []);
/** The tags of the scripts. The browser is told of every file at once, or it would find them one after another. */
const scriptTags = (up, names, isWhole = false) => {
  const all = names.map(name => assets.files(name, isWhole));
  const scripts = all.map(({ script }) => script);
  const before = [...new Set(all.flatMap(one => one.before))].filter(file => !scripts.includes(file));
  return [...before.map(file => `<link rel="modulepreload" href="${up}assets/${file}">`), ...scripts.map(file => `<script type="module" src="${up}assets/${file}"></script>`)].join('\n');
};

/** `bundle` is esbuild with the settings of the other files, `framework` fetches the files of the admin framework. */
export const makeSite = async ({ root, bundle, framework }) => {
  const here = path.join(root, 'docs/library/site');
  const out = path.join(root, 'docs/library/dist/site');
  const core = path.join(root, 'src/Lozema.Core/dist');
  const samples = fs.readFileSync(path.join(here, 'samples.tsx'), 'utf8');
  const samplesOf = one => (one.group.folder ? fs.readFileSync(path.join(here, 'groups', one.group.folder, 'samples.tsx'), 'utf8') : samples);
  const plays = fs.readFileSync(path.join(here, 'play.tsx'), 'utf8');
  const codes = await joined({}, 'code.mjs', 'code');
  const states = await joined(ownStates, 'states.mjs', 'states');
  const scenes = fs.readFileSync(path.join(here, 'scenes.tsx'), 'utf8');
  const { version, exports: files } = JSON.parse(fs.readFileSync(path.join(root, 'src/Lozema.React/package.json'), 'utf8'));
  const types = openTypes(root);
  const components = Object.assign({}, ...Object.values(files).map(({ types: file }) => types.componentsOf(path.join('src/Lozema.React', file))));
  fs.rmSync(out, { recursive: true, force: true });
  fs.cpSync(core, path.join(out, 'assets'), { recursive: true });
  fs.cpSync(path.join(here, 'pictures'), path.join(out, 'assets/pictures'), { recursive: true });
  if (parts.some(one => one.framework)) copyFramework(await framework(), out);
  /* Only what the package holds under this name. `Icon` and the pages without a component are not packed. */
  const packed = parts.map(one => ({ name: one.name, from: one.from ?? one.group.from })).filter(({ name, from }) => from.startsWith('@lozema/react') && name in components);
  const weights = await weigh({ root, bundle, files, wanted: packed });
  const { drawnCode } = await drawing({ here, bundle });
  const { iconMarkup } = await import(pathToFileURL(path.join(core, 'lozema-core.js')).href);

  const application = readApplication(root);
  const frameworkOf = openFramework(root, application);
  const usedIn = name => application.filter(({ names }) => names.has(name)).map(({ file }) => ({ file: file.slice(APPLICATION.length + 1), href: `${SOURCE}/${file}` }));

  /** Everything that the page of one part says, in one language. */
  const dataOf = (one, lang) => {
    const own = codes[one.name] ?? {};
    const text = piece => (typeof piece === 'function' ? piece(lang) : piece);
    const cut = Object.keys(own).length && !samplesOf(one).includes(`export const ${one.name}: `) ? null : codeOf(samplesOf(one), one.name, lang);
    const react = own.react ? text(own.react) : one.name in plainCode ? null : cut;
    const css = own.css ? text(own.css) : one.name === 'Colors' ? cut : null;
    const html = own.html ? text(own.html) : one.name in plainCode && !css ? cut : null;
    if (!react && !html && !css && !own.serenity && !own.csharp) throw new Error(`${one.name} has no example with code in docs/library/site`);
    const { props = [], html: takesHtml = false } = components[one.name] ?? {};
    const code = !one.controls && plays.includes(`export const ${one.name}: Sample = `) ? codeOf(plays, one.name, lang) : react ?? '';
    const tag = react && !one.controls ? types.tagOf(code, one.name) : null;
    /* The words between the tags are a property too, also where the type takes them from HTML. */
    const all = tag?.children && !props.some(prop => prop.name === 'children') ? [{ name: 'children', type: 'ReactNode', kind: 'node', required: true, doc: '' }, ...props] : props;
    const at = lang === 'ar' ? 0 : 1;
    const data = {
      name: one.name, title: one[lang], use: one.use[lang], group: one.group[lang], area: { text: areaOf(one.group)[lang], href: `${areaFile(areaOf(one.group).id)}.html` }, from: one.from ?? one.group.from, id: otherNames[one.name][0], version, status: one.status ?? 'preview', html: takesHtml, tall: tall.has(one.name),
      codes: Object.fromEntries(Object.entries({ react, html, css, ...frameworkOf(one.name, lang), ...(own.serenity ? { serenity: text(own.serenity) } : {}), ...(own.csharp ? { csharp: text(own.csharp) } : {}) }).filter(([, piece]) => piece)),
      frame: one.frame ?? false, framework: one.framework ?? false, permissions: one.permissions?.[at] ?? '', uses: (one.uses ?? []).map(name => titled(name, lang)), usage: usageOf(one.name, lang, weights.has(one.name) ? weightText(weights.get(one.name), lang) : ''),
      ...(one.controls ? { controls: one.controls.map(control => ({ type: control.kind, required: false, ...control, words: control.words[at] })) } : {}),
      tests: (one.tests ?? one.group.tests).map(file => {
        const address = `tests/browser/${file}.test.ts`;
        return { file: address, href: `${SOURCE}/${address}`, names: testsOf(fs.readFileSync(path.join(root, address), 'utf8')) };
      }),
      /* A page can have a component, and the marks that a server writes for the same thing. */
      properties: [
        ...(one.api && !(one.name in components) ? [] : all.map(({ doc, ...prop }) => ({ ...prop, words: wordsOf(one.name, { name: prop.name, doc }, lang) }))),
        ...(one.api ?? []).map(({ event, ...prop }) => ({ kind: event ? 'event' : 'other', required: false, ...prop, words: prop.words[at] })),
      ],
      play: { code, ...(tag ? { tag } : {}), field: one.name !== 'Field' && /<Field\b/.test(code) },
    };
    data.inUse = usedIn(one.name);
    if (!data.inUse.length && react) data.usage.omitted.unshift({ section: 'inUse', title: sectionNames.inUse[at], words: unused[at] });
    if ((react || css) && !data.codes.serenity && !data.codes.csharp && !data.usage.omitted.some(({ section }) => section === 'serenity')) data.usage.omitted.push({ section: 'serenity', title: sectionNames.serenity[at], words: (withoutOwn[one.name] ?? noCounterpart[covers[one.name].find(id => id in noCounterpart)] ?? without)[at] });
    data.linked = [...new Set([...`${JSON.stringify(data.usage)}${data.permissions}`.matchAll(/`([A-Za-z]+)`/g)].map(([, piece]) => piece))].filter(piece => parts.some(other => other.name === piece));
    data.looks = looksOf(data);
    data.scenes = (states[one.name] ?? []).flatMap(([id, , more]) => {
      if (!more) return [];
      const title = (more.name ?? stateNames[id])?.[at];
      if (!title) throw new Error(`${one.name}: the state ${id} has no words in states.mjs`);
      const written = more.draw && (codeOf(scenes, more.draw, lang) ?? codeOf(samplesOf(one), more.draw, lang));
      /* One that ends with `satisfies Sample` stands on a helper of the site: it is drawn, and its code is not shown. */
      if (more.draw && !written && !scenes.includes(`export const ${more.draw} = (`)) throw new Error(`${one.name}: there is no example ${more.draw} in scenes.tsx`);
      return [{ id, title, draw: more.draw ?? one.name, ...(more.act ? { act: more.act } : {}), ...(more.isWide ? { isWide: true } : {}), code: written ?? '' }];
    });
    /* Taken from the code that the tests compile. */
    const written = [react, code, ...data.scenes.map(scene => scene.code)].filter(Boolean).flatMap(piece => types.writtenIn(piece, one.name));
    for (const prop of data.properties) {
      const example = exampleOf(one.name, prop, written);
      if (example) prop.example = example;
      const related = prop.kind === 'event' ? relatedOf(prop, data.properties) : [];
      if (related.length) prop.related = related;
    }
    return data;
  };

  const strange = Object.keys(states).filter(name => !parts.some(one => one.name === name));
  if (strange.length) throw new Error(`states.mjs names what has no page: ${strange.join(', ')}`);
  const report = parts.map(one => ({ one, seen: (states[one.name] ?? []).map(([id, where, more]) => ({ id, where, scene: Boolean(more), ...(more?.isWide ? { isWide: true } : {}) })), marks: [...sourceOf(samplesOf(one), one.name).matchAll(SHOWS)].flatMap(([, shown]) => shown.split(' ')), ar: dataOf(one, 'ar'), en: dataOf(one, 'en') }));
  /* Which package each component comes from, for the playground. */
  const packageOf = new Map(Object.entries(files).flatMap(([file, { types: source }]) => Object.keys(types.componentsOf(path.join('src/Lozema.React', source))).map(name => [name, path.posix.join('@lozema/react', file)])));
  const pickersIn = new Map(report.map(({ one, ar, en }) => [one.name, sectionsOf(en).includes('try') ? [...new Set([ar, en].flatMap(data => controlsOf(data).flatMap(prop => pickerFor(data, prop) ?? [])))].toSorted() : []]));
  assets = await makeAssets({ root, here, out, core, bundle, entries: entriesOf({ here, parts, states, packageOf, pickersOf: one => pickersIn.get(one.name) }) });
  const pages = report.map(summaryOf);
  const coverage = coverageOf(root, pages);
  for (const lang of ['ar', 'en']) {
    const w = words[lang];
    fs.mkdirSync(path.join(out, lang, 'stage'), { recursive: true });
    const write = (name, title, body, more) => fs.writeFileSync(path.join(out, lang, `${name}.html`), page({ lang, name, title, body, icon: iconMarkup, ...more }));
    const known = report.map(({ one, seen, [lang]: data }, at) => ({ name: one.name, title: one[lang], group: one.group[lang], status: data.status, version: data.version, ids: pages[at].ids, states: new Set([...pages[at].shows, ...seen.map(({ id }) => id)]).size, tests: data.tests.reduce((sum, { names }) => sum + names.length, 0), playable: sectionsOf(data).includes('try') }));
    for (const [file, title, body] of overviewOf({ lang, icon: iconMarkup, groups, guides, found: known, changes: changesIn(root, lang), status: w.status })) write(file, file === 'index' ? w.title : `${title} - ${w.title}`, body);
    write('theme-editor', `${w.editor} - ${w.title}`, '<div data-theme-editor></div><noscript>JavaScript</noscript>', { scripts: ['theme-editor'], sheets: { isEditor: true } });
    write('coverage', `${tools.coverage[lang]} - ${w.title}`, `<div data-coverage></div><script type="application/json">${JSON.stringify(coverage).replaceAll('<', '\\u003c')}</script><noscript>JavaScript</noscript>`, { scripts: ['coverage'] });
    if (guides.length) fs.mkdirSync(path.join(out, lang, 'guides'), { recursive: true });
    for (const guide of guides) {
      const list = guide.headings[lang].filter(({ level }) => level === 2);
      write(`guides/${guide.name}`, `${guide.title[lang]} - ${w.title}`, `${crumbs(lang, iconMarkup, [[guideArea(guide.name)[lang], `../${areaFile(guideArea(guide.name).id)}.html`], [guide.title[lang]]], '../')}<h1>${escape(guide.title[lang])}</h1><p class="lz-muted">${escape(guide.summary[lang])}</p><div class="lz-tabs-beside site-page"><nav class="lz-tabs-list" aria-label="${w.onPage}">${list.map(({ id, text }) => `<a href="#${id}">${escape(text)}</a>`).join('')}</nav><article class="site-guide">${withCode(guide.html[lang], lang, drawnCode)}</article></div>`, { scripts: ['guide'] });
    }
    for (const { one, [lang]: found } of report) {
      const data = JSON.stringify(found).replaceAll('<', '\\u003c');
      write(one.name, `${one[lang]} - ${w.title}`, `<div data-part></div><script type="application/json">${data}</script><noscript>JavaScript</noscript>`, { scripts: [partEntry(one, pickersIn.get(one.name))], sheets: { groups: groupSheets(one) } });
      fs.writeFileSync(path.join(out, lang, 'stage', `${one.name}.html`), stagePage({ one, lang, data }));
    }
  }
  /* What the search finds, see find.ts. */
  for (const lang of ['ar', 'en']) {
    const other = lang === 'ar' ? 'en' : 'ar';
    fs.writeFileSync(path.join(out, 'assets', `search-${lang}.json`), JSON.stringify({
      pages: report.map(({ one }) => [one[lang], one[other], one.name, `${otherNames[one.name].join(' ')} ${one.group[lang]} ${one.group[other]}`, one.group[lang], `${one.name}.html`]),
      guides: [...areas.map(one => [one[lang], one[other], '', '', one.use[lang], `${areaFile(one.id)}.html`]), ...Object.entries(tools).map(([file, one]) => [one[lang], one[other], '', file, one.use[lang], `${file}.html`]), ...guides.flatMap(guide => [[guide.title[lang], guide.title[other], '', guide.name, '', `guides/${guide.name}.html`], ...guide.headings[lang].map(({ id, text }) => [text, '', '', '', guide.title[lang], `guides/${guide.name}.html#${id}`])])],
      properties: report.flatMap(({ one, [lang]: found }) => (found.controls ?? found.properties).map(prop => [prop.name, '', one.name, `${one[lang]} ${one[other]}`, `${one[lang]}: ${prop.words.replaceAll('`', '')}`, `${one.name}.html#prop-${prop.name}`])),
      texts: report.map(({ one, [lang]: { use, usage: said } }) => [one[lang], '', '', [use, said.when, said.not, said.reader, said.arabic].join(' ').replaceAll('`', ''), use, `${one.name}.html`]),
    }));
  }
  makePreview(out, [sheetTags('../../', { groups: ['groups'], isEditor: true }), scriptTags('../../', ['everything'])].join(''), laterFolders.filter(folder => stylesOf(here, folder)).map(folder => `../../assets/${assets.sheet(`group-${folder}`)}`));
  types.close();
  fs.writeFileSync(path.join(out, 'pages.json'), `${JSON.stringify({ version, pages }, null, 1)}\n`);
  fs.writeFileSync(path.join(out, 'coverage.json'), `${JSON.stringify(coverage, null, 1)}\n`);
  fs.writeFileSync(path.join(out, 'index.html'), `<!doctype html><html lang="ar" dir="rtl"><meta charset="utf-8"><title>${words.ar.title}</title><meta http-equiv="refresh" content="0;url=ar/index.html"><a href="ar/index.html">${words.ar.title}</a></html>\n`);
};

/** One page as a check can read it: what it covers, and which of its parts are there. */
const summaryOf = ({ one, ar, en, marks, seen }) => {
  const documented = name => ({ ar: Boolean(ar.properties.find(prop => prop.name === name)?.words), en: Boolean(en.properties.find(prop => prop.name === name)?.words) });
  const listed = isEvent => en.properties.filter(prop => (prop.kind === 'event') === isEvent).map(({ name, type, required, initial, values }) => ({ name, type, required, default: initial ?? null, ...(values ? { values } : {}), documented: documented(name) }));
  /* `side=block-end` in states.mjs is a value of a property and not a state. */
  const isValue = ({ id }) => id.includes('=');
  const isState = look => look.state !== undefined;
  return {
    name: one.name, title: { ar: ar.title, en: en.title }, group: one.group.id, from: en.from, version: en.version, status: en.status,
    covers: covers[one.name], adds: adds[one.name] ?? [], ids: otherNames[one.name][0].split(' ').filter(Boolean),
    properties: listed(false), events: listed(true), methods: en.usage.methods.map(({ name, type }) => ({ name, type })),
    variants: [...en.looks.filter(look => !isState(look)).map(look => look.written), ...seen.filter(isValue).flatMap(({ id }) => {
      const [prop, value] = id.split('=');
      return (value === '*' ? en.properties.find(({ name }) => name === prop).values : [value]).map(each => `${prop}="${each}"`);
    })], states: en.looks.filter(isState).map(look => look.state),
    shows: [...new Set([...en.looks.flatMap(look => look.state ?? []), ...marks, ...seen.filter(state => !isValue(state)).map(state => state.id), ...(one.shows ?? [])])], seen,
    controls: controlsOf(en).map(control => ({ name: control.name, kind: control.kind, ...(control.start === undefined ? {} : { start: control.start }) })),
    sections: { ar: sectionsOf(ar), en: sectionsOf(en) }, omitted: en.usage.omitted.map(({ section }) => section),
    codes: Object.keys(en.codes), frame: en.frame, framework: en.framework, later: one.later ?? false, folder: one.group.folder ?? null, tests: en.tests.map(({ file, names }) => ({ file, count: names.length })),
  };
};
