/** @jsxImportSource react */
import { showToast, Toasts } from '@lozema/react';
import { AppShell, Link, ThemeProvider, type Density, type Look, type ShellNotice, type ShellSection } from '@lozema/react/shell';
import { StrictMode, useEffect, useState } from 'react';
import type { Example } from './main';

/* A whole small application without a server: its pages are addresses that a router opens. */
type Words = Parameters<Example>[0];
const menuOf = (t: Words): ShellSection[] => [
  { id: 'start', icon: 'chart', pages: [{ id: '/dashboard', name: t('لوحة التحكم', 'Dashboard'), icon: 'chart', href: '/dashboard' }] },
  { id: 'sales', title: t('المبيعات', 'Sales'), icon: 'cart', pages: [
    { id: '/products', name: t('المنتجات', 'Products'), other: t('Products', 'المنتجات'), icon: 'box', href: '/products' },
    { id: '/orders', name: t('الطلبات', 'Orders'), other: t('Orders', 'الطلبات'), icon: 'cart', href: '/orders', count: 12 },
  ] },
  { id: 'empty', title: t('بلا صفحات', 'Without pages'), icon: 'box', pages: [] },
  { id: 'settings', title: t('الإعدادات', 'Settings'), icon: 'gear', foot: true, pages: [{ id: '/settings', name: t('إعدادات النظام', 'System settings'), icon: 'gear', href: '/settings' }] },
];

function Application({ first }: { first: 'ar' | 'en' }) {
  const [language, setLanguage] = useState(first);
  const [page, setPage] = useState('/orders');
  const [look, setLook] = useState<Look | undefined>();
  const [density, setDensity] = useState<Density | undefined>();
  const [heard, setHeard] = useState<string[]>([]);
  const [fresh, setFresh] = useState(['1', '2']);
  const [isOpen, setOpen] = useState(true);
  useEffect(() => {
    const show = () => setPage(location.pathname);
    addEventListener('popstate', show);
    return () => removeEventListener('popstate', show);
  }, []);
  const t: Words = (ar, en) => (language === 'ar' ? ar : en);
  const hear = (text: string) => setHeard(now => [...now, text]);
  const notices: ShellNotice[] = [
    { id: '1', text: t('طلب جديد', 'New order'), time: '2026-12-22T11:55:00Z', icon: 'cart', href: '/orders', unread: fresh.includes('1') },
    { id: '2', text: t('نفد المخزون', 'Out of stock'), time: '2026-12-22T11:00:00Z', icon: 'box', href: '/products', unread: fresh.includes('2') },
  ];
  const content = (
    <>
      <h1>{menuOf(t).flatMap(({ pages }) => pages).find(({ id }) => id === page)?.name}</h1>
      <p><Link href="/products">{t('كل المنتجات', 'All products')}</Link></p>
      <p><Link href="/orders" external>{t('الطلبات', 'Orders')}</Link></p>
      <p><Link reason={t('بعد الشحن', 'after shipping')} icon="download">{t('الفاتورة', 'Invoice')}</Link></p>
      <p><a href="/file.pdf" download>{t('ملف', 'File')}</a></p>
      <button type="button" onClick={() => setLook('contrast')}>look</button>
      <button type="button" onClick={() => setDensity(density ? undefined : 'compact')}>density</button>
      <button type="button" onClick={() => setOpen(false)}>end</button>
      <ThemeProvider part language={language === 'ar' ? 'en' : 'ar'} theme="azure-dark" density="touch"><Link href="#order" external>11077</Link></ThemeProvider>
      <output data-test="heard">{heard.join(' ')}</output>
    </>
  );
  return (
    <ThemeProvider language={language} theme={look} density={density} dates={{ now: '2026-12-22T12:00:00Z' }}>
      {isOpen ? (
        <AppShell
          menu={menuOf(t)} current={page} home="/dashboard" name="Example" notices={notices} allNotices="/notices"
          search={{ find: query => [{ name: t('السجلات', 'Records'), items: [{ title: `${query} 7`, url: '/settings' }] }] }}
          person={{ name: t('منى أحمد', 'Mona Ahmed'), short: t('م أ', 'MA'), menu: <button type="button" className="lz-item" onClick={() => showToast(t('خرجت', 'Signed out'))}>{t('تسجيل الخروج', 'Sign out')}</button> }}
          onLanguage={setLanguage}
          onLook={next => { setLook(next); hear(`look:${next}`); }}
          onSide={next => hear(`side:${next}`)}
          onNotice={id => { setFresh(now => now.filter(one => one !== id)); hear(`notice:${id}`); }}
          onReadAll={() => { setFresh([]); hear('all'); }}
          onNavigate={(href, event) => {
            event.preventDefault();
            history.pushState(null, '', href);
            setPage(href);
            hear(href);
          }}
        >
          {content}
        </AppShell>
      ) : <p>closed</p>}
      <Toasts />
    </ThemeProvider>
  );
}

export const application: Example = t => <StrictMode><Application first={t('ar', 'en') as 'ar'} /></StrictMode>;
