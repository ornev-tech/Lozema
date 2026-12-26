/* The code to copy. The markup comes from docs/library/examples/shell.mjs, the page that the tests of the frame open,
   and the C# from the example application, so neither can grow old here. */
import fs from 'node:fs';
import { shellPage } from '../../../examples/shell.mjs';

const admin = address => fs.readFileSync(new URL(`../../../../../examples/Lozema.Admin/${address}`, import.meta.url), 'utf8').replace(/^\uFEFF/, '');
const razor = address => `@* examples/Lozema.Admin/${address} *@\n${admin(address)}`;
const csharp = address => `// examples/Lozema.Admin/${address}\n${admin(address)}`;

const OPEN = /^<(?!\/|!|input|hr|img|br)[a-z]/;
/** Markup with one element on each line, so that it can be read. */
const lines = markup => {
  let depth = 0;
  return markup.replaceAll(' class=""', '').replace(/<i data-icon="([\w-]+)"><\/i>/g, '<!-- $1 -->').replace(/>\s*\n\s*</g, '><').replace(/(<\/(?:a|aside|button|div|form|header|h2|hr|li|nav|ul|main|ol|p|section)>|<hr[^>]*>|<(?:aside|div|header|nav|ul|form|main|li|section|ol)(?: [^>]*)?>)(?=<)/g, '$1\n').split('\n').map(line => {
    const opened = (line.match(/<[a-z][^>]*>/g) ?? []).filter(tag => OPEN.test(tag)).length;
    const closed = (line.match(/<\/[a-z]/g) ?? []).length;
    const starts = line.startsWith('</') ? 1 : 0;
    const text = `${'  '.repeat(Math.max(0, depth - starts))}${line}`;
    depth += opened - closed;
    return text;
  }).join('\n');
};
const cut = (markup, start, end) => {
  const at = markup.indexOf(start);
  if (at < 0) throw new Error(`docs/library/examples/shell.mjs no longer has ${start}`);
  return markup.slice(at, markup.indexOf(end, at) + end.length);
};
const START = `<script type="module">
  import { startShell } from './lozema-core.js';
  startShell();
</script>
`;
const NOTE = '<!-- A name in a comment is an icon, which the server writes: @LozemaIcons.Of("menu") -->\n';
const whole = lang => shellPage(lang, { at: '/', find: '/search' });
const skip = lang => cut(whole(lang), '<a class="lz-skip"', '</a>');
const top = lang => cut(whole(lang), '<header class="lz-top"', '</div>\n</header>');
const side = lang => cut(whole(lang), '<aside class="lz-side lz-side-areas"', '</aside>');
const toggle = lang => cut(whole(lang), '<button type="button" class="lz-btn lz-btn-quiet lz-btn-icon lz-frame-btn" data-lz-toggle-side', '</button>');
/** One list of the header with its button. */
const list = id => lang => {
  const markup = whole(lang);
  const button = markup.indexOf(`popovertarget="${id}"`);
  const start = markup.lastIndexOf('<div', button);
  /* The notices are written on two lines. */
  const last = markup.indexOf('</div></div>', button) + '</div></div>'.length;
  return `${NOTE}${lines(markup.slice(start, last))}\n${START}`;
};

const react = lang => {
  const one = (ar, en) => (lang === 'ar' ? ar : en);
  return `import { Icon, Toasts } from '@lozema/react';
import { AppShell, ThemeProvider, type ShellSection } from '@lozema/react/shell';
import { useState, type ReactNode } from 'react';

/* Your server sends only the pages that this person may open. */
const menu: readonly ShellSection[] = [
  { id: 'start', icon: 'chart', pages: [{ id: 'dashboard', name: '${one('لوحة التحكم', 'Dashboard')}', icon: 'chart', href: '/' }] },
  { id: 'sales', title: '${one('المبيعات', 'Sales')}', icon: 'cart', pages: [
    { id: 'products', name: '${one('المنتجات', 'Products')}', other: '${one('Products', 'المنتجات')}', icon: 'box', href: '/products' },
    { id: 'orders', name: '${one('الطلبات', 'Orders')}', other: '${one('Orders', 'الطلبات')}', icon: 'cart', href: '/orders', count: 12 },
  ] },
  { id: 'settings', title: '${one('الإعدادات', 'Settings')}', icon: 'gear', foot: true, pages: [{ id: 'system', name: '${one('إعدادات النظام', 'System settings')}', icon: 'gear', href: '/settings' }] },
];

/** Around all pages, once. \`open\` is the function of your router. */
export function App({ page, open, children }: { page: string; open: (href: string) => void; children: ReactNode }) {
  const [language, setLanguage] = useState<'ar' | 'en'>('${lang}');
  return (
    <ThemeProvider language={language}>
      <AppShell
        menu={menu}
        current={page}
        search={{ url: '/search' }}
        notices={[{ id: '7', text: '${one('طلب جديد من شركة النور', 'New order from Al Noor')}', time: '2026-12-22T11:55:00Z', icon: 'cart', href: '/orders/11077', unread: true }]}
        person={{ name: '${one('منى أحمد', 'Mona Ahmed')}', short: '${one('م أ', 'MA')}', menu: <a className="lz-item" href="/sign-out"><Icon name="out" />${one('تسجيل الخروج', 'Sign out')}</a> }}
        onLanguage={setLanguage}
        onNavigate={(href, event) => {
          event.preventDefault();
          open(href);
        }}
      >
        {children}
      </AppShell>
      <Toasts />
    </ThemeProvider>
  );
}
`;
};

export const code = {
  AppShell: {
    react,
    html: lang => `${NOTE}<body class="lz-app" data-lz-side="open">\n${lines(skip(lang))}\n${lines(top(lang))}\n<div class="lz-shell">\n${lines(side(lang))}\n<main class="lz-main" id="main" tabindex="-1">...</main>\n</div>\n${START}</body>\n`,
    csharp: razor('Host/Views/_Shell.cshtml'),
  },
  HeaderBar: { html: lang => `${NOTE}${lines(top(lang))}\n${START}` },
  Sidebar: { html: lang => `${NOTE}${lines(side(lang))}\n${START}`, csharp: csharp('Host/MainMenu.cs') },
  IconRail: { html: lang => `<!-- The server writes "closed" when the cookie lozema-side says so. -->\n<body class="lz-app" data-lz-side="closed">\n...\n${lines(cut(side(lang), '<div class="lz-side-end">', '</div>'))}\n...\n${START}</body>\n` },
  MobileDrawer: { html: lang => `<!-- Below 1200 pixels this button opens the side menu as a drawer. The menu itself is the same. -->\n${lines(toggle(lang))}\n${START}` },
  SkipLink: { html: lang => `<!-- The first element of the page. -->\n${skip(lang)}\n...\n<main class="lz-main" id="main" tabindex="-1">...</main>\n` },
  UserMenu: { html: list('account') },
  LanguageSwitch: { html: list('languages') },
  ThemeSwitch: { html: list('looks'), csharp: csharp('Modules/Settings/AppearanceController.cs') },
  QuickSearch: {
    react: lang => {
      const one = (ar, en) => (lang === 'ar' ? ar : en);
      return `import type { FoundGroup } from '@lozema/core/search';
import { Button } from '@lozema/react';

/* The page frame opens the search with its own button and with Ctrl K, see the HTML code. This opens it from another place. */
async function findRecords(query: string): Promise<FoundGroup[]> {
  const answer = await fetch(\`/search?q=\${encodeURIComponent(query)}\`);
  if (!answer.ok) throw new Error('The search did not answer');
  return answer.json() as Promise<FoundGroup[]>;
}
/* The script loads when somebody needs it. */
const open = async () => {
  const { openSearch } = await import('@lozema/core/search');
  openSearch({ find: findRecords, suggest: () => ['${one('الطلبات', 'orders')}'], recent: 'shop-searches' });
};
export const OpenSearch = () => <Button icon="search" onClick={() => void open()}>${one('ابحث في كل شيء', 'Search everything')}</Button>;
`;
    },
    html: lang => `${NOTE}<!-- The search asks this address with ?q= and gets JSON: [{ "name": "${lang === 'ar' ? 'الطلبات' : 'Orders'}", "items": [{ "title": "10760", "url": "/orders/10760" }] }] -->\n${lines(cut(whole(lang), '<button type="button" class="lz-btn lz-search-btn"', '</button>'))}\n${START}`,
  },
  NotificationCenter: { html: list('notices'), csharp: `${razor('Modules/Notices/_Bell.cshtml')}\n${razor('Modules/Notices/_Notices.cshtml')}` },
  PropertyForm: {
    serenity: `import { EntityDialog } from '@serenity-is/corelib';

interface Product { Id?: number; Name?: string; Code?: string; Price?: number }

/** The dialog needs no field of its own: the form comes from the class in C#. */
export class ProductDialog extends EntityDialog<Product> {
  static override [Symbol.typeInfo] = this.registerClass('Shop.Products.ProductDialog');

  protected override getFormKey() { return 'Shop.Product'; }
  protected override getIdProperty() { return 'Id'; }
  protected override getNameProperty() { return 'Name'; }
  protected override getLocalTextPrefix() { return 'Shop.Product'; }
  protected override getService() { return 'Shop/Product'; }
}
`,
  },
};
