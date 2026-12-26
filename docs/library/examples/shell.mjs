/* The frame of a page as plain HTML, as the server writes it. The pictures, the accessibility check and the tests use this page. */
const icon = name => `<i data-icon="${name}"></i>`;

const words = {
  ar: { skip: 'تجاوز إلى المحتوى', menu: 'القائمة الجانبية', back: 'الرجوع إلى الصفحة السابقة', search: 'ابحث عن صفحة أو منتج أو طلب', language: 'اللغة', theme: 'المظهر', notices: 'الإشعارات', fresh: 'الجديد:', unread: 'غير مقروء', readAll: 'تحديد الكل كمقروء', every: 'كل الإشعارات', stock: 'نفد مخزون كرسي مكتب', order: 'طلب جديد من شركة النور للتجارة، بقيمة أعلى من المعتاد', done: 'اكتمل استيراد الأسعار', ago: ['قبل 5 دقائق', 'قبل ساعة', 'أمس'], account: 'حساب منى أحمد', initials: 'م أ', mine: 'حسابي', out: 'تسجيل الخروج', areas: 'أقسام التطبيق', count: 'عدد الصفحات', find: 'ابحث في الصفحات', noPage: 'لا توجد صفحة بهذا الاسم', admin: 'الإدارة', library: 'مكتبة المكونات', main: 'القائمة الرئيسية', home: 'لوحة التحكم', sales: 'المبيعات', products: 'المنتجات', orders: 'الطلبات', people: 'الأشخاص والصلاحيات', users: 'المستخدمون', audit: 'سجل التدقيق', settings: 'الإعدادات', device: 'مثل الجهاز', contrast: 'تباين عالٍ', path: 'مسار الصفحة', name: 'كرسي مكتب بظهر شبكي', sub: 'آخر تعديل اليوم', save: 'حفظ', preview: 'معاينة', text: 'محتوى الصفحة.' },
  en: { skip: 'Skip to content', menu: 'Side menu', back: 'Back to the previous page', search: 'Search pages, products, orders', language: 'Language', theme: 'Theme', notices: 'Notices', fresh: 'new:', unread: 'Unread', readAll: 'Mark all as read', every: 'All notices', stock: 'Office chair is out of stock', order: 'New order from Al Noor Trading, larger than usual', done: 'The import of prices is complete', ago: ['5 minutes ago', '1 hour ago', 'yesterday'], account: 'Account of Mona Ahmed', initials: 'MA', mine: 'My account', out: 'Sign out', areas: 'Sections', count: 'Pages', find: 'Find a page', noPage: 'No page has this name', admin: 'Administration', library: 'Component library', main: 'Main menu', home: 'Dashboard', sales: 'Sales', products: 'Products', orders: 'Orders', people: 'People and rights', users: 'Users', audit: 'Audit log', settings: 'Settings', device: 'Same as the device', contrast: 'High contrast', path: 'Where this page is', name: 'Office chair with a mesh back', sub: 'Last changed today', save: 'Save', preview: 'Preview', text: 'The content of the page.' },
};
const themes = { ar: [['haly', 'هالي تيل'], ['haly-red', 'هالي ريد'], ['azure-dark', 'هالي بلو دارك']], en: [['haly', 'Haly Teal'], ['haly-red', 'Haly Red'], ['azure-dark', 'Haly Blue Dark']] };

/** `current` is the page in the menu; `at` is the start of every address; `side` is the saved choice of the person; `find` is where the quick search asks for records; `show` opens `search` or `notices`. A small application can do without sections: then all pages stand in one list. */
export const shellPage = (lang, { current = 'products', at = '#', side = 'open', find = '', show = '', sections = true } = {}) => {
  const w = words[lang];
  const link = (page, name, sign, badge = '') => `<a href="${at}${page}" data-lz-other="${words[lang === 'ar' ? 'en' : 'ar'][name]}"${page === current ? ' aria-current="page"' : ''}>${icon(sign)}<span>${w[name]}</span>${badge}</a>`;
  const list = (id, name, sign, items, extra = '') => `<div class="${extra}"><button type="button" class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" popovertarget="${id}" data-lz-name><span class="lz-sr">${w[name]}</span>${sign}</button><div class="lz-pop lz-list-pop" id="${id}" popover>${items}</div></div>`;
  const languages = `<form method="post" action="${at}language"><button class="lz-item" name="language" value="ar" lang="ar" dir="rtl">العربية</button><button class="lz-item" name="language" value="en" lang="en" dir="ltr">English</button></form>`;
  const looks = [...themes[lang], ['device', w.device], ['contrast', w.contrast]].map(([id, name]) => `<button type="button" class="lz-item" data-lz-choose-theme="${id}" data-lz-command="${w.theme}: ${name}" aria-pressed="${id === 'haly'}">${name}</button>`).join('');
  const count = (type = 'span', rest = '') => `<${type} data-lz-unread="3"${rest}>3</${type}>`;
  const notice = (id, name, sign, time, isNew) => `<li><a class="lz-item lz-notice${isNew ? ' lz-notice-new' : ''}" data-lz-notice="${id}" href="${at}notice-${id}">${icon(sign)}<span><span>${w[name]}</span><span class="lz-muted">${time}<span class="lz-notice-state"> · ${w.unread}</span></span></span></a></li>`;
  const notices = `    <div><button type="button" class="lz-btn lz-btn-quiet lz-btn-icon lz-btn-counted lz-frame-btn" popovertarget="notices" data-lz-name><span class="lz-sr">${w.notices}<span data-lz-when-unread> (${w.fresh} ${count('bdi')})</span></span>${icon('bell')}<span class="lz-count" aria-hidden="true" data-lz-when-unread>${count()}</span></button>
      <div class="lz-pop lz-list-pop lz-notices" id="notices" popover tabindex="-1" role="region" aria-label="${w.notices}"><header><h2>${w.notices}</h2><button type="button" class="lz-btn lz-btn-quiet lz-btn-sm" data-lz-read-all>${w.readAll}</button></header><ul>${notice(1, 'order', 'cart', w.ago[0], true)}${notice(2, 'stock', 'box', w.ago[1], true)}${notice(3, 'done', 'check', w.ago[2], true)}</ul><hr class="lz-menu-line"><a class="lz-item" href="${at}notices">${w.every}</a></div></div>`;
  const button = 'class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn"';
  const areas = [['sales', 'cart', [['products', 'box'], ['orders', 'cart', '<span class="lz-badge">12</span>']]], ['people', 'users', [['users', 'users'], ['audit', 'history']]], ['settings', 'gear', [['settings', 'gear']]]];
  const isHere = ([, , pages]) => pages.some(([page]) => page === current);
  const shown = areas.find(isHere) ?? areas[0];
  const alone = (page, sign) => `<a ${button} href="${at}${page}" data-lz-other="${words[lang === 'ar' ? 'en' : 'ar'][page]}"${page === current ? ' aria-current="page"' : ''} data-lz-name><span class="lz-sr">${w[page]}</span>${icon(sign)}</a>`;
  const opener = area => `<button type="button" ${button} data-lz-area aria-controls="area-${area[0]}" aria-expanded="${side === 'open' && isHere(area)}"${isHere(area) ? ' aria-current="true"' : ''} data-lz-name><span class="lz-sr">${w[area[0]]}</span>${icon(area[1])}</button>`;
  const panel = area => `<div class="lz-area" id="area-${area[0]}"${area === shown ? '' : ' hidden'}><header><div><h2>${w[area[0]]}</h2><p>${w.count}: <bdi class="lz-num">${area[2].length}</bdi></p></div></header><div class="lz-box">${icon('search')}<input class="lz-input" dir="auto" autocomplete="off" placeholder="${w.find}" aria-label="${w.find}" data-lz-find-page></div>${area[2].map(([page, sign, badge]) => link(page, page, sign, badge)).join('')}<p aria-live="polite" data-lz-no-page="${w.noPage}"></p></div>`;
  const arrows = `<button type="button" ${button} data-lz-toggle-side aria-expanded="${side === 'open'}" aria-label="${w.menu}" data-lz-name>${icon('back')}${icon('back')}</button>`;
  const logo = `<a class="lz-logo lz-logo-header" href="${at}home" aria-label="Lozema"></a>`;
  const own = `<div class="lz-side-own">
${notices}
    ${list('account', 'account', `<span class="lz-avatar" aria-hidden="true">${w.initials}</span>`, `<a class="lz-item" href="${at}account">${icon('user')}${w.mine}</a><hr class="lz-menu-line">${languages}<hr class="lz-menu-line">${looks}<hr class="lz-menu-line"><form method="post" action="${at}sign-out"><button class="lz-item">${icon('out')}${w.out}</button></form>`)}
    </div>`;
  const [topPage = 'home', topIcon = 'chart'] = areas.flatMap(([, , pages]) => pages).find(([page]) => page === current) ?? [];
  const menuOfSections = `  <aside class="lz-side lz-side-areas" aria-label="${w.menu}">
    ${logo}
    <nav class="lz-areas" aria-label="${w.areas}">${alone('home', 'chart')}${areas.slice(0, -1).map(opener).join('')}${alone('library', 'book')}</nav>
    <nav class="lz-nav" aria-label="${w.main}">${areas.map(panel).join('')}</nav>
    <div class="lz-side-end">${arrows}${opener(areas.at(-1))}</div>
    ${own}
  </aside>`;
  /* A page that is a section by itself has nothing to show beside the icons. */
  const state = sections && !areas.some(isHere) ? 'none' : side;
  return `<body class="lz-app" data-lz-side="${state}">
<a class="lz-skip" href="#main">${w.skip}</a>
<header class="lz-top" data-lz-own="2">
  <button type="button" class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" data-lz-toggle-side aria-expanded="false" aria-label="${w.menu}" data-lz-name>${icon('menu')}</button>
  <button type="button" class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" data-lz-back="${at}home" data-lz-back-skip="${at}sign-in" aria-label="${w.back}" data-lz-name>${icon('arrow')}</button>
  <div class="lz-top-page">${icon(topIcon)}<a href="${at}${topPage}">${w[topPage]}</a></div>
  <div class="lz-top-mid"><button type="button" class="lz-btn lz-search-btn" data-lz-search="${find}" aria-haspopup="dialog" aria-keyshortcuts="Control+K Meta+K">${icon('search')}<span>${w.search}</span><kbd aria-hidden="true">Ctrl K</kbd></button></div>
  <div class="lz-top-end">
    ${list('languages', 'language', icon('globe'), languages, 'lz-from-tablet')}
    ${list('looks', 'theme', icon('sun'), looks, 'lz-from-tablet')}
  </div>
</header>
<div class="lz-shell">
${sections ? menuOfSections : `  <aside class="lz-side" aria-label="${w.menu}">
    ${logo}
    <nav class="lz-areas" aria-label="${w.areas}"><a class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" href="${at}home" aria-current="true" aria-label="${w.admin}" data-lz-name>${icon('panel')}</a><a class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" href="${at}library" aria-label="${w.library}" data-lz-name>${icon('book')}</a></nav>
    <nav class="lz-nav" aria-label="${w.main}">${link('home', 'home', 'home')}<h2>${w.sales}</h2>${link('products', 'products', 'box')}${link('orders', 'orders', 'cart', `<span class="lz-badge">12</span>`)}<h2>${w.people}</h2>${link('users', 'users', 'users')}${link('audit', 'audit', 'history')}${link('settings', 'settings', 'gear')}</nav>
    <div class="lz-side-end">${arrows}</div>
    ${own}
  </aside>`}
  <main class="lz-main" id="main" tabindex="-1">
    <nav class="lz-crumbs" aria-label="${w.path}"><ol><li><a href="${at}products">${w.products}</a>${icon('next')}</li><li><span aria-current="page">${w.name}</span></li></ol></nav>
    <div class="lz-page-head"><div><h1>${w.name}</h1><p class="lz-soft">${w.sub}</p></div><div class="lz-page-actions"><button type="button" class="lz-btn lz-btn-main">${w.save}</button><button type="button" class="lz-btn">${w.preview}</button></div></div>
    <p>${w.text}</p>
  </main>
</div>
<script type="module">
import { iconMarkup, startShell } from '/src/Lozema.Core/dist/lozema-core.js';
for (const place of document.querySelectorAll('[data-icon]')) place.outerHTML = iconMarkup(place.dataset.icon);
globalThis.stopShell = startShell();
${show === 'search' ? `import { openSearch } from '/src/Lozema.Core/dist/lozema-search.js';\nopenSearch();` : show ? `document.querySelector('[popovertarget="${show}"]').click();` : ''}
</script></body>`;
};
