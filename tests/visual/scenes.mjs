/* What is photographed on every change. Each scene is drawn from the source of one checkout, so the same code draws
   the target branch and the change on the same machine. No picture is stored in the repository.
   Later tasks add their component pages to this list. */
import fs from 'node:fs';
import path from 'node:path';
import { shellPage } from '../../docs/library/examples/shell.mjs';

export const THEMES = ['haly', 'haly-red', 'lozema-white', 'azure-accessible', 'azure-classic', 'azure-dark', 'contrast'];
export const LANGUAGES = [{ lang: 'ar', dir: 'rtl' }, { lang: 'en', dir: 'ltr' }];
export const SIZES = [{ name: 'desktop', width: 1440, height: 900 }, { name: 'tablet', width: 768, height: 1024 }, { name: 'phone', width: 390, height: 844 }];

const text = {
  ar: { title: 'الطلبات', body: 'اختبار الخط والأرقام: ‎1,250.00‎ ج.م', button: 'حفظ التغييرات', second: 'إلغاء', field: 'اسم المنتج', ok: 'تم الدفع', bad: 'مرفوض', wait: 'قيد المراجعة' },
  en: { title: 'Orders', body: 'Type and numbers: EGP 1,250.00', button: 'Save changes', second: 'Cancel', field: 'Product name', ok: 'Paid', bad: 'Refused', wait: 'In review' },
};

/* A plain sheet of every shared value: it needs no component, so it works from the first commit. */
const sheet = (t, colors) => `
<header class="x-head"><b>Lozema</b><span>${t.title}</span></header>
<main><h1>${t.title}</h1><p>${t.body}</p>
<div class="x-row"><button class="x-main">${t.button}</button><button class="x-second">${t.second}</button>
<label>${t.field} <input value="${t.title}"></label></div>
<div class="x-row"><i class="x-ok">${t.ok}</i><i class="x-bad">${t.bad}</i><i class="x-wait">${t.wait}</i></div>
<div class="x-colors">${colors.map(c => `<s style="background:var(${c})" title="${c}"></s>`).join('')}</div></main>`;
const layout = `
/* what a browser does by itself, written down so that the sheet looks the same with and without the shared base */
p{margin-block:1em}b{font-weight:700}input{box-sizing:content-box}
body{margin:0;background:var(--lozema-bg-page);color:var(--lozema-text-primary);font:var(--lozema-body-weight) var(--lozema-body-size)/var(--lozema-body-line) var(--lozema-font)}
.x-head{display:flex;gap:1rem;padding:.75rem 1rem;background:var(--lozema-header-bg);color:var(--lozema-header-text)}
main{margin:1rem;padding:1rem;background:var(--lozema-bg-surface);border-radius:var(--lozema-radius-lg);box-shadow:var(--lozema-shadow-card)}
h1{margin:0;font:var(--lozema-page-title-weight) var(--lozema-page-title-size)/var(--lozema-page-title-line) var(--lozema-font)}
.x-row{display:flex;flex-wrap:wrap;gap:.5rem;margin-block:1rem;align-items:center}
button,input{font:inherit;block-size:var(--lozema-control-height);padding-inline:.75rem;border-radius:var(--lozema-radius-md);border:1px solid var(--lozema-button-border)}
input{border-color:var(--lozema-border-control);background:var(--lozema-bg-field);color:var(--lozema-text-field)}
.x-main{background:var(--lozema-action-bg);color:var(--lozema-text-on-action);border-color:transparent}
.x-second{background:var(--lozema-bg-surface);color:var(--lozema-button-text)}
i{font-style:normal;padding:.125rem .5rem;border-radius:var(--lozema-radius-md)}
.x-ok{background:var(--lozema-success-bg);color:var(--lozema-success-on-bg)}.x-bad{background:var(--lozema-danger-bg);color:var(--lozema-danger-on-bg)}.x-wait{background:var(--lozema-warning-bg);color:var(--lozema-warning-on-bg)}
.x-colors{display:grid;grid-template-columns:repeat(auto-fill,1.25rem);gap:2px}.x-colors s{block-size:1.25rem}`;

/* The shared base: type, mixed text, numbers, a mirrored mark, a part of the page in the other language, and focus. */
const words = {
  ar: { h1: 'لوحة المعلومات', h2: 'آخر الطلبات', h3: 'شركة النور للتجارة', p: 'دفع العميل <strong>مُحَمَّد</strong> طلب شركة <bdi>ABC (2026)</bdi> من <a href="#x">صفحة الدفع</a>، وهذا <em>مهم</em>.', phone: 'الهاتف', small: 'آخر تحديث قبل ساعة', found: 'ال<mark>منتج</mark>ات', other: 'Orders of this week' },
  en: { h1: 'Dashboard', h2: 'Latest orders', h3: 'Al Noor Trading', p: 'The customer <strong>Mohammed</strong> paid the order of <bdi>شركة النور (2026)</bdi> on <a href="#x">the payment page</a>, and this is <em>important</em>.', phone: 'Phone', small: 'Updated an hour ago', found: 'All <mark>prod</mark>ucts', other: 'طلبات هذا الأسبوع' },
};
const base = (w, lang) => `<main class="x-base"><h1>${w.h1}</h1><h2>${w.h2}</h2><h3>${w.h3}</h3><p>${w.p}</p>
<p>${w.phone} <span class="lz-ltr">+966 11 234 5678</span> <code>LZ-10760</code> ${w.found}</p><p class="lz-small lz-muted">${w.small}</p>
<p class="lz-figure">1,250.00</p><table><tr><td><bdi class="lz-num lz-ltr">22/12/2026 10:30</bdi></td><td><bdi class="lz-num"><b>-1,250.00</b></bdi></td></tr></table>
<svg class="lz-flip" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path d="M4 12h15M13 6l6 6-6 6"/></svg>
<div class="lz-scope" lang="${lang === 'ar' ? 'en' : 'ar'}" dir="${lang === 'ar' ? 'ltr' : 'rtl'}" data-lz-theme="azure-dark"><h2>${w.other}</h2><button autofocus>${w.other}</button></div></main>`;
const baseLayout = '.x-base{padding:var(--lozema-page-gap)}.x-base>*{margin-block-end:1rem}.x-base .lz-scope{padding:1rem}.x-base table{inline-size:auto}.x-base button{background:none}';

/* The logo in the header and on its own. */
const logo = t => `<header class="x-top"><a class="lz-logo lz-logo-header" href="#x" aria-label="Lozema"></a></header><main class="x-base"><h1>${t.title}</h1><span class="lz-logo" role="img" aria-label="Lozema"></span></main>`;
const logoLayout = '.x-top{display:flex;block-size:var(--lozema-header-height);background:var(--lozema-header-bg)}.x-base{padding:var(--lozema-page-gap)}';

/* Every icon, drawn by the built script. The classes that turn an icon around come from there too. */
const icons = root => {
  const code = "import('/src/Lozema.Core/dist/lozema-core.js').then(m => { document.querySelector('.x-icons').innerHTML = m.iconNames.map(m.iconMarkup).join(''); })";
  return fs.existsSync(path.join(root, 'src/Lozema.Core/dist/lozema-core.js')) ? `<script type="module">await ${code}</script>` : '';
};
const iconLayout = '.x-base{padding:var(--lozema-page-gap)}.x-icons{display:flex;flex-wrap:wrap;gap:1rem;padding-block:1rem;--lz-icon-size:24px}';

/* The free widgets of the admin framework under the theme of Lozema.Bridge. bridge-page.js builds them in the browser. */
const widgets = lang => `<title>Lozema</title><link rel="home" id="ApplicationPath" href="/">
<link rel="stylesheet" href="/_content/Lozema.Bridge/framework-${lang === 'ar' ? 'rtl' : 'ltr'}.css"><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css"><link rel="stylesheet" href="/_content/Lozema.Bridge/lozema-bridge.css"><link rel="stylesheet" href="/_content/Lozema.Bridge/lozema-bridge-dates.css">`;
const scripts = files => files.map(src => `<script src="/${src}"></script>`).join('');
const framework = (flatpickr = '_content/Lozema.Bridge/flatpickr.min.js') => ['Serenity.Assets/bootstrap/js/bootstrap.bundle.min.js', flatpickr, 'Serenity.SleekGrid/index.global.min.js', 'Serenity.Corelib/index.global.min.js', '_content/Lozema.Bridge/lozema-bridge.global.js'];
const bridge = (part, title, lang, flatpickr) => `${widgets(lang)}
<style>.x-bridge{padding:var(--lozema-page-gap)}.x-bridge>[data-at=grid]:not(:empty){block-size:26rem;margin-block-start:1rem}</style>
<body data-part="${part}"><main class="x-bridge"><h1>${title}</h1><div data-at="toolbar"></div><div data-at="fields" class="s-Form"></div><div data-at="grid"></div></main>
${scripts([...framework(flatpickr), 'tests/visual/bridge-page.js'])}`;
/* The live examples of the component library, drawn by React. A checkout that lacks an example has no picture of it. */
/** The pages of docs/library/examples that are photographed, with their examples. */
const EXAMPLES = { arranging: ['arranging'], planning: ['planning'], 'special-charts': ['special-charts'], 'document-viewer': ['document-viewer'], 'file-manager': ['file-manager'], 'dynamic-dates': ['dynamic-dates'], 'filter-set': ['filter-set'], messages: ['messages'], 'record-marks': ['record-marks'], 'work-dialog': ['work-dialog'], 'business-charts': ['business-charts', 'waterfall-bullet', 'scatter-charts'], formula: ['formula'], tour: ['tour'], diagram: ['diagram'], combined: ['combined'], essentials: ['essentials'], shared: ['shared'], actions: ['actions', 'actions-open'], change: ['change'], fields: ['fields', 'secrets'], choices: ['choices', 'searching-full'], dates: ['dates', 'dates-hijri'], feedback: ['feedback', 'missing'], dialogs: ['dialog-open', 'confirm-open', 'panel-open', 'record'], pages: ['page-top', 'settings'], 'long-page': ['long-page'], forms: ['form', 'setting-rows', 'wizard'], lists: ['list'], content: ['content', 'content-long'], charts: ['charts'], 'advanced-forms': ['advanced-forms'], 'advanced-choices': ['advanced-choices'], 'rich-text': ['rich-text'], 'event-calendar': ['event-calendar', 'event-week', 'event-list'], 'advanced-charts': ['advanced-charts'], 'advanced-records': ['advanced-records', 'viewer-open'], 'image-manager': ['image-manager', 'image-manager-read'], 'grid-tools': ['grid-tools', 'grid-tools-used'], 'grid-import': ['import-open'], 'pivot-table': ['pivot-table'], extras: ['extras'], foundations: ['foundations'], 'record-picker': ['record-picker-open'], kanban: ['kanban', 'kanban-lanes'], 'simple-table': ['simple-table', 'simple-table-paged'], 'grid-panels': ['grid-panels', 'grid-panels-export'] };
/* Whole pages with a frame of their own. What differs from theme to theme is photographed part by part above, so three themes are enough: light, dark and high contrast. */
const PAGES = {
  frames: ['shell', 'header', 'side', 'list', 'drawer', 'skip', 'account', 'languages', 'looks', 'search', 'notices'].map(name => `frame-${name}`),
  patterns: ['dashboard', 'list', 'record', 'split', 'settings', 'users', 'roles', 'texts', 'audit', 'sign-in', 'second-factor', 'account', 'report', 'dashboard-editor', 'jobs'].map(name => `pattern-${name}`),
};
/* Examples that need the widgets of the admin framework on their page. */
const WITH_WIDGETS = { 'server-form': ['server-form', 'server-form-locked'] };
/* Lists on the grid of the framework. The parts around them are photographed in all themes above. */
const GRIDS = { 'data-grids': ['data-grid', 'grid-selection', 'grid-totals', 'grid-details', 'grid-cards', 'long-grid', 'grid-editing', 'tree-grid'] };
/** The files of examples that are photographed. */
export const PICTURED = [EXAMPLES, PAGES, WITH_WIDGETS, GRIDS].flatMap(Object.keys);
/* The margin of the page is set here too, because an older checkout may lack the style sheet of the examples. */
const example = name => `<style>.lib-page{padding:var(--lozema-page-gap)}</style><link rel="stylesheet" href="/docs/library/dist/examples.css"><main class="lib-page" data-example="${name}"></main><script type="module" src="/docs/library/dist/examples.js"></script>`;
const whole = name => `<link rel="stylesheet" href="/docs/library/dist/examples.css"><div data-example="${name}"></div><script type="module" src="/docs/library/dist/examples.js"></script>`;

/** The pages of one checkout. `root` is its folder; its design must be built. */
export function scenes(root) {
  const file = path.join(root, 'src/Lozema.Core/dist/lozema-core.css');
  if (!fs.existsSync(file)) return [];
  const colors = [...new Set(fs.readFileSync(path.join(root, 'src/Lozema.Core/themes/haly/theme.css'), 'utf8').match(/--lozema-(?!h-)[\w-]+(?=: (var\(--lozema-h-|#|rgb))/g))];
  const link = '<title>Lozema</title><link rel="stylesheet" href="/src/Lozema.Core/dist/lozema-core.css">';
  const list = [{ name: 'shared-values', html: lang => `${link}<style>${layout}</style>${sheet(text[lang], colors)}` }];
  /* A checkout from before the base has nothing to compare it with. */
  if (fs.existsSync(path.join(root, 'src/Lozema.Core/base'))) list.push({ name: 'base', html: lang => `${link}<style>${baseLayout}</style>${base(words[lang], lang)}` });
  if (fs.existsSync(path.join(root, 'src/Lozema.Core/logo'))) list.push({ name: 'logo', html: lang => `${link}<style>${logoLayout}</style>${logo(text[lang])}` });
  if (fs.existsSync(path.join(root, 'src/Lozema.Core/icons'))) list.push({ name: 'icons', html: lang => `${link}<style>${iconLayout}</style><main class="x-base"><h1>${text[lang].title}</h1><div class="x-icons">${icons(root)}</div></main>` });
  if (fs.existsSync(path.join(root, 'src/Lozema.Core/components/shell')))
    for (const side of ['open', 'closed']) list.push({ name: `shell-${side}`, html: lang => `${link}${shellPage(lang, { side })}` });
  if (fs.existsSync(path.join(root, 'src/Lozema.Core/components/search')))
    for (const show of ['search', 'notices']) list.push({ name: `shell-${show}`, html: lang => `${link}${shellPage(lang, { show })}` });
  for (const [page, names] of Object.entries(EXAMPLES)) if (fs.existsSync(path.join(root, `docs/library/examples/${page}.tsx`))) for (const name of names) list.push({ name: `react-${name}`, html: () => `${link}${example(name)}` });
  for (const [page, names] of Object.entries(PAGES)) if (fs.existsSync(path.join(root, `docs/library/examples/${page}.tsx`))) for (const name of names) list.push({ name: `react-${name}`, themes: ['haly', 'azure-dark', 'contrast'], html: () => `${link}${whole(name)}` });
  if (fs.existsSync(path.join(root, 'src/Lozema.Bridge/dist'))) {
    const calendar = fs.existsSync(path.join(root, 'src/Lozema.Bridge/dist/flatpickr.min.js'));
    for (const [name, part] of [...(calendar ? [['bridge-calendar', 'calendar']] : []), ['bridge-fields', 'fields'], ['bridge-form', 'form'], ['bridge-grid', 'actions grid'], ['bridge-dialog', 'dialog']])
      list.push({ name, html: lang => bridge(part, text[lang].title, lang, calendar ? undefined : '_content/flatpickr/flatpickr.min.js') });
    for (const [page, names] of Object.entries({ ...WITH_WIDGETS, ...GRIDS })) if (fs.existsSync(path.join(root, `docs/library/examples/${page}.tsx`)))
      for (const name of names) list.push({ name: `react-${name}`, ...(page in GRIDS ? { themes: ['haly', 'azure-dark', 'contrast'] } : {}), html: lang => `${widgets(lang)}${scripts(framework())}${example(name)}` });
  }
  return list;
}
