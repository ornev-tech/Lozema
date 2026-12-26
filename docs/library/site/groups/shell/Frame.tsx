/** @jsxImportSource react */
/* The frame of an admin page around an example, from the same component that an application uses. Nothing in it leaves the page:
   links stay, and the theme and the side menu that somebody chose for this site are not touched. */
import { matches, type IconName } from '@lozema/core';
import type { FoundGroup } from '@lozema/core/search';
import { Icon, showToast, useReader } from '@lozema/react';
import { AppShell } from '@lozema/react/shell';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';

export type Words = (ar: string, en: string) => string;
type Both = readonly [ar: string, en: string];

/** A page in the side menu. `other` words are only for the quick search. */
interface MenuPage { id: string; icon: IconName; name: Both; words?: string; count?: number }
/* A page without a title above it is a section by itself. */
const menu: readonly { id: string; title?: Both; icon: IconName; foot?: boolean; pages: readonly MenuPage[] }[] = [
  { id: 'start', icon: 'chart', pages: [{ id: 'dashboard', icon: 'chart', name: ['لوحة التحكم', 'Dashboard'], words: 'أرقام مبيعات figures home' }] },
  { id: 'sales', icon: 'cart', title: ['المبيعات', 'Sales'], pages: [
    { id: 'products', icon: 'box', name: ['المنتجات', 'Products'], words: 'أصناف مخزون items stock' },
    { id: 'orders', icon: 'cart', name: ['الطلبات', 'Orders'], words: 'فواتير شحن invoices shipping', count: 12 },
    { id: 'customers', icon: 'user', name: ['العملاء', 'Customers'], words: 'شركات زبائن companies clients' },
    { id: 'reports', icon: 'chart', name: ['التقارير', 'Reports'], words: 'تحليل analysis' },
  ] },
  { id: 'administration', icon: 'users', title: ['الإدارة', 'Administration'], pages: [
    { id: 'users', icon: 'users', name: ['المستخدمون', 'Users'], words: 'حسابات موظفون accounts staff' },
    { id: 'roles', icon: 'key', name: ['الأدوار والصلاحيات', 'Roles and rights'], words: 'وصول access permissions' },
    { id: 'jobs', icon: 'refresh', name: ['العمليات المجدولة', 'Background jobs'], words: 'مهام خلفية tasks scheduled' },
    { id: 'audit', icon: 'history', name: ['سجل التدقيق', 'Audit log'], words: 'تغييرات changes' },
  ] },
  { id: 'preferences', icon: 'gear', foot: true, title: ['الإعدادات', 'Settings'], pages: [
    { id: 'settings', icon: 'gear', name: ['إعدادات النظام', 'System settings'], words: 'خيارات options' },
    { id: 'texts', icon: 'globe', name: ['اللغات والنصوص', 'Languages and texts'], words: 'ترجمة translations' },
    { id: 'account', icon: 'user', name: ['حسابي', 'My account'], words: 'ملف شخصي profile' },
  ] },
];
export type PageId = 'dashboard' | 'products' | 'orders' | 'customers' | 'reports' | 'users' | 'roles' | 'texts' | 'jobs' | 'audit' | 'settings' | 'account';

const notices: readonly { id: string; icon: IconName; text: Both; time: string }[] = [
  { id: 'order', icon: 'cart', text: ['طلب جديد من شركة النور للتجارة، بقيمة أعلى من المعتاد', 'New order from Al Noor Trading, larger than usual'], time: '2026-12-22T11:55:00Z' },
  { id: 'stock', icon: 'box', text: ['نفد مخزون كرسي مكتب بظهر شبكي', 'Office chair with a mesh back is out of stock'], time: '2026-12-22T11:00:00Z' },
  { id: 'import', icon: 'check', text: ['اكتمل استيراد الأسعار', 'The import of prices is complete'], time: '2026-12-21T12:00:00Z' },
];

export interface FrameProps {
  t: Words;
  /** The page that is marked in the menu. */
  current?: PageId | undefined;
  /** The side menu on a wide screen. */
  side?: 'open' | 'closed' | undefined;
  /** An icon for each section. Without them all pages stand in one list, for a small application. */
  sections?: boolean | undefined;
  /** How many notices are unread. */
  unread?: number | undefined;
  /** What stands open when the example starts. */
  open?: 'languages' | 'looks' | 'notices' | 'account' | 'drawer' | 'search' | 'skip' | undefined;
  /** Pages that this person may not open are not in the menu at all. */
  without?: readonly PageId[] | undefined;
  search?: boolean | undefined;
  /** What the server answers when the quick search asks for records. Without it, pages and commands are found. */
  records?: 'found' | 'slow' | 'failed' | undefined;
  noNotices?: boolean | undefined;
  children: ReactNode;
}

/** The language of a preview stands in its address. An application posts the choice instead. */
export const chooseLanguage = (language: string) => {
  const words = new URLSearchParams(location.hash.slice(1));
  words.set('language', language);
  location.hash = words.toString();
};

/* The choices belong to this site and not to the example, so an example puts them back. */
const keepCookies = () => {
  const names = ['lozema-theme', 'lozema-side'];
  const before = new Map(names.map(name => [name, document.cookie.split('; ').find(one => one.startsWith(`${name}=`))]));
  const restore = () => {
    for (const [name, value] of before) document.cookie = `${value ?? `${name}=`}; path=/; samesite=lax; max-age=${value ? 31_536_000 : 0}`;
  };
  document.addEventListener('lozema:theme', restore);
  document.addEventListener('lozema:side', restore);
  return () => {
    document.removeEventListener('lozema:theme', restore);
    document.removeEventListener('lozema:side', restore);
  };
};

/** Marks the theme that the page shows, however it was chosen. */
const markTheme = () => {
  const shown = document.documentElement.dataset['lzTheme'];
  for (const button of document.querySelectorAll<HTMLElement>('[data-lz-choose-theme]')) button.setAttribute('aria-pressed', String(button.dataset['lzChooseTheme'] === shown));
};

/* In the place of the server: the pages of the menu and four invented records. */
const records: readonly { title: Both; detail?: string; where: Both; url: string; icon: IconName }[] = [
  { title: ['شركة النور للتجارة', 'Al Noor Trading'], detail: '10760', where: ['طلب، قيد التجهيز', 'Order, processing'], url: '#order-10760', icon: 'cart' },
  { title: ['مؤسسة البيان', 'Albayan Company'], detail: '10761', where: ['طلب، تم الشحن', 'Order, shipped'], url: '#order-10761', icon: 'cart' },
  { title: ['كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'], detail: 'CH-204', where: ['منتج، نفد المخزون', 'Product, out of stock'], url: '#product-204', icon: 'box' },
  { title: ['مكتب خشب بلوط', 'Oak desk'], detail: 'DS-118', where: ['منتج', 'Product'], url: '#product-118', icon: 'box' },
];
const answerOf = async (query: string, t: Words, how: 'found' | 'slow' | 'failed'): Promise<FoundGroup[]> => {
  const pages = menu.flatMap(({ title, pages: all }) => all.map(page => ({ ...page, section: title }))).filter(({ name, words }) => matches(query, ...name, words ?? ''));
  if (how === 'slow') await new Promise(done => { setTimeout(done, 2000); });
  if (how === 'failed') throw new Error('The server did not answer');
  return [
    { name: t('الصفحات', 'Pages'), items: pages.map(({ id, icon, name, section }) => ({ title: t(...name), other: t(name[1], name[0]), url: `#${id}`, icon, ...(section ? { where: t(...section) } : {}) })) },
    { name: t('السجلات', 'Records'), items: records.filter(({ title, detail }) => matches(query, ...title, detail ?? '')).map(({ title, where, ...one }) => ({ ...one, title: t(...title), other: t(title[1], title[0]), where: t(...where) })) },
  ];
};

/** Stands before the frame, so that its effect runs before the frame starts: the start shows the theme that is kept for this site, and this page shows the one it was asked for.
   Every example has a page before it, so the arrow can be used on its first page too. */
function BeforeStart({ themeRef }: { themeRef: RefObject<string | undefined> }) {
  useEffect(() => {
    themeRef.current = document.documentElement.dataset['lzTheme'];
    const back = document.querySelector<HTMLElement>('[data-lz-back]');
    if (back) back.dataset['lzBack'] = 'back';
  }, [themeRef]);
  return null;
}

/** What is different in an example: the choices of this site stay, the arrow does not leave, and something can stand open at the start. */
const useExample = ({ t, open }: Pick<FrameProps, 't' | 'open'>, themeRef: RefObject<string | undefined>) => {
  const words = useRef(t);
  useEffect(() => { words.current = t; });
  useEffect(() => {
    const root = document.documentElement;
    const giveBack = keepCookies();
    if (themeRef.current) root.dataset['lzTheme'] = themeRef.current;
    markTheme();
    const watching = new MutationObserver(markTheme);
    watching.observe(root, { attributeFilter: ['data-lz-theme'] });
    /* The arrow would leave the example. A page with unsaved changes still asks first, and then does this instead of leaving. */
    const leave = (event: Event) => {
      const say = () => showToast(words.current('سهم الرجوع يعيد إلى الصفحة السابقة في التطبيق', 'The arrow goes to the page before this one in the application'));
      event.preventDefault();
      Object.defineProperty(event, 'detail', { value: say });
      setTimeout(() => { if (!document.querySelector('dialog[open]')) say(); });
    };
    document.addEventListener('lozema:leave', leave);
    return () => {
      document.removeEventListener('lozema:leave', leave);
      watching.disconnect();
      giveBack();
    };
  }, [themeRef]);
  useEffect(() => {
    if (!open) return undefined;
    if (open === 'skip') {
      const link = document.querySelector<HTMLElement>('.lz-skip');
      link?.focus();
      return () => link?.blur();
    }
    const button = document.querySelector<HTMLElement>(open === 'drawer' ? '.lz-top [data-lz-toggle-side]' : open === 'search' ? '[data-lz-search]' : `[popovertarget="shell-${open}"]`);
    button?.click();
    return () => {
      if (open === 'drawer' || open === 'search') document.querySelector<HTMLDialogElement>('dialog[open]')?.close();
      else document.getElementById(`shell-${open}`)?.hidePopover();
    };
  }, [open]);
};

export function Frame({ t, current, side = 'open', sections = true, unread = 3, open, without = [], search = true, records: answers, noNotices = false, children }: FrameProps) {
  const [read, setRead] = useState<{ of: number; ids: readonly string[] }>({ of: unread, ids: [] });
  /* Another number in the playground starts anew. */
  const ids = read.of === unread ? read.ids : [];
  const list = noNotices ? [] : notices.map(({ text, ...one }, at) => ({ ...one, text: t(...text), href: `#notice-${one.id}`, unread: at < unread && !ids.includes(one.id) }));
  const themeRef = useRef<string>(undefined);
  useExample({ t, open }, themeRef);
  return (
    <div className="frame">
      <BeforeStart themeRef={themeRef} />
      <AppShell
        menu={menu.map(({ title, pages, ...section }) => ({
          ...section, title: title && t(...title),
          pages: pages.filter(({ id }) => !without.includes(id as PageId)).map(({ name, ...page }) => ({ ...page, name: t(...name), other: t(name[1], name[0]), href: `#${page.id}` })),
        }))}
        current={current} home="#dashboard" side={side} sections={sections}
        search={search && (answers ? { find: query => answerOf(query, t, answers), suggest: () => [t('الطلبات', 'orders'), '10760'] } : true)}
        notices={list} unread={noNotices ? 0 : Math.max(0, unread - ids.length)} allNotices="#notices"
        onNotice={id => setRead({ of: unread, ids: [...ids, id] })} onReadAll={() => setRead({ of: unread, ids: Array.from({ length: unread }, (_, at) => notices[at]?.id ?? String(at)) })}
        onLanguage={chooseLanguage}
        person={{ name: t('منى أحمد', 'Mona Ahmed'), short: useReader().language === 'ar' ? 'م أ' : 'MA', menu: (
          <>
            <a className="lz-item" href="#account"><Icon name="user" />{t('حسابي', 'My account')}</a>
            <hr className="lz-menu-line" />
            <button type="button" className="lz-item" data-lz-command="" onClick={() => showToast(t('يرسل هذا الزر طلب POST يُنهي الجلسة', 'This button sends a POST request that ends the session'))}><Icon name="out" />{t('تسجيل الخروج', 'Sign out')}</button>
          </>
        ) }}
      >
        {children}
      </AppShell>
    </div>
  );
}
