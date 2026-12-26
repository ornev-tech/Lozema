/* The pages of the site that are not about one component: the start, one page for each area, the playground, the state of the components and the changes. */
import fs from 'node:fs';
import path from 'node:path';
import { Marked } from 'marked';
import { areaFile, areas, groupsIn } from './areas.mjs';

const escape = text => String(text).replace(/[&<>"]/g, sign => `&#${sign.charCodeAt(0)};`);
const words = {
  ar: { home: 'مكتبة لوزيما', where: 'مكانك في الموقع', guides: 'الأدلة', tools: 'الأدوات والسجلات', name: 'المكوّن', group: 'المجموعة', state: 'الحالة', version: 'الإصدار', entry: 'رقمه في الحصر', shown: 'حالات معروضة', tests: 'اختبارات مجموعته', states: { preview: 'تجريبي', stable: 'ثابت', deprecated: 'سيُزال' } },
  en: { home: 'Lozema library', where: 'Where you are', guides: 'Guides', tools: 'Tools and records', name: 'Component', group: 'Group', state: 'Status', version: 'Version', entry: 'Number in the inventory', shown: 'States shown', tests: 'Tests of its group', states: { preview: 'Preview', stable: 'Stable', deprecated: 'Deprecated' } },
};
/** Pages that the build writes by itself, and what each is for. */
export const tools = {
  playground: { ar: 'التجربة الحية', en: 'Playground', use: { ar: 'غيّر خصائص أي مكوّن وشاهده فورًا مع شيفرته. اختر المكوّن:', en: 'Change the properties of any component and see it at once, with its code. Choose the component:' } },
  'theme-editor': { ar: 'محرر المظهر', en: 'Theme editor', use: { ar: 'جرّب الألوان والمقاسات على نسخة خاصة بك.', en: 'Try colors and sizes on a copy of your own.' } },
  status: { ar: 'حالة المكونات', en: 'Component status', use: { ar: 'لم يصدر أي إصدار بعد، لذلك كل ما هنا تجريبي وقد يتغير.', en: 'Nothing has been released yet, so everything here is a preview and may change.' } },
  coverage: { ar: 'اكتمال المكتبة', en: 'How complete it is', use: { ar: 'ثمانية عشر مقياسًا، كل واحد بما تم وما بقي.', en: 'Eighteen measures, each with what is done and what is left.' } },
  changelog: { ar: 'الإصدارات والتغييرات', en: 'Releases and changes', use: { ar: 'ما يلاحظه من يستخدم لوزيما، الأحدث أولًا.', en: 'What people who use Lozema notice, the newest first.' } },
};

export const crumbs = (lang, icon, steps, up = '') => `<nav class="lz-crumbs" aria-label="${words[lang].where}"><ol>${[[words[lang].home, `${up}index.html`], ...steps].map(([text, href]) => (href ? `<li><a href="${href}">${escape(text)}</a>${icon('next')}</li>` : `<li aria-current="page"><span>${escape(text)}</span></li>`)).join('')}</ol></nav>`;
const card = (href, title, use) => `<li class="lz-card"><h3><a href="${href}">${escape(title)}</a></h3><p>${escape(use)}</p></li>`;
const section = (title, cards) => (cards.length ? `<section class="lib-part"><h2>${escape(title)}</h2><ul class="site-parts">${cards.join('')}</ul></section>` : '');

/** The list of changes of the repository as a page. Its title and first paragraph stand in the head of the page already. */
export const changesIn = (root, lang) => {
  const marked = new Marked({ renderer: { link({ href, tokens }) {
    const guide = /^docs\/guides\/\w+\/([\w-]+)\.md$/.exec(href)?.[1];
    const other = { 'CHANGELOG.md': '../en/changelog.html', 'CHANGELOG.ar.md': '../ar/changelog.html' }[href];
    const target = guide ? `guides/${guide}.html` : other ?? (href.startsWith('http') ? href : `https://github.com/Lozema/Lozema/blob/develop/${href}`);
    return `<a href="${escape(target)}">${this.parser.parseInline(tokens)}</a>`;
  } } });
  const tokens = marked.lexer(fs.readFileSync(path.join(root, lang === 'ar' ? 'CHANGELOG.ar.md' : 'CHANGELOG.md'), 'utf8'));
  return marked.parser(tokens.slice(tokens.findIndex(({ type, depth }) => type === 'heading' && depth === 2)));
};

/** `found` holds, for each component, what the build knows of it. The answer is a list of `[file, title, body]`. */
export const overviewOf = ({ lang, icon, groups, guides, found, changes, status }) => {
  const w = words[lang];
  const inArea = id => groupsIn(id, groups);
  const guide = name => guides.find(one => one.name === name);
  const head = (title, use, steps = []) => `${crumbs(lang, icon, [...steps, [title]])}<h1>${escape(title)}</h1><p>${escape(use)}</p>`;
  const step = id => { const { [lang]: title } = areas.find(one => one.id === id); return [title, `${areaFile(id)}.html`]; };
  const ownPage = (name, body) => [name, tools[name][lang], `${head(tools[name][lang], tools[name].use[lang], [step(areas.find(({ pages }) => pages.includes(name)).id)])}${body}`];
  const rows = found.map(one => `<tr><th scope="row"><a href="${one.name}.html">${escape(one.title)}</a></th><td>${escape(one.group)}</td><td><span class="lz-badge">${w.states[one.status]}</span></td><td><bdi class="lz-num lz-ltr">${one.version}</bdi></td><td><span class="lz-ltr">${escape(one.ids.join(' '))}</span></td><td><bdi class="lz-num">${one.states}</bdi></td><td><bdi class="lz-num">${one.tests}</bdi></td></tr>`);
  return [
    ['index', w.home, `<h1>${w.home}</h1><p>${lang === 'ar' ? 'نظام تصميم ومكونات لتطبيقات الإدارة، بالعربية أولًا ومن اليمين إلى اليسار، ومعها الإنجليزية. لكل مكوّن مثال حي وحالاته وخصائصه وشيفرته واختباراته.' : 'A design system and components for admin applications, Arabic and right to left first, English beside it. Every component has a live example, its states, properties, code and tests.'}</p>
<p class="lz-muted">${status} <bdi class="lz-num">${found.length}</bdi> ${lang === 'ar' ? 'صفحة.' : 'pages.'}</p>
${section(lang === 'ar' ? 'ماذا تجد هنا' : 'What is here', areas.map(one => card(`${areaFile(one.id)}.html`, one[lang], one.use[lang])))}`],
    ...areas.map(one => [areaFile(one.id), one[lang], `${head(one[lang], one.use[lang])}
${section(w.guides, one.guides.flatMap(name => (guide(name) ? [card(`guides/${name}.html`, guide(name).title[lang], guide(name).summary[lang])] : [])))}
${inArea(one.id).map(group => section(group[lang], group.parts.map(part => card(`${part.name}.html`, part[lang], part.use[lang])))).join('\n')}
${section(w.tools, one.pages.map(name => card(`${name}.html`, tools[name][lang], tools[name].use[lang])))}`]),
    ownPage('playground', areas.map(one => { const all = inArea(one.id).flatMap(group => group.parts).filter(part => found.find(({ name }) => name === part.name)?.playable); return all.length ? `<section class="lib-part"><h2>${escape(one[lang])}</h2><ul class="site-names">${all.map(part => `<li><a href="${part.name}.html#try">${escape(part[lang])}</a></li>`).join('')}</ul></section>` : ''; }).join('')),
    ownPage('status', `<section class="lib-scroll" tabindex="0" aria-label="${tools.status[lang]}"><table><thead><tr>${[w.name, w.group, w.state, w.version, w.entry, w.shown, w.tests].map(text => `<th scope="col">${text}</th>`).join('')}</tr></thead><tbody>${rows.join('')}</tbody></table></section>`),
    ownPage('changelog', `<article class="site-guide">${changes}</article>`),
  ];
};
