/** @jsxImportSource react */
/* The frame of an application, whole and part by part, the vertical tabs, links, additions to a field, and a form that the server describes. */
import { formatMoney } from '@lozema/core';
import * as L from '@lozema/react';
import { Badge, Button, Callout, PageHeader, showToast } from '@lozema/react';
import { Card, KeyValueList } from '@lozema/react/content';
import * as Shell from '@lozema/react/shell';
import { useState } from 'react';
import type { Example, Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import './style.css';
import { Frame, type Words } from './Frame';
import { ServerForm } from './ServerForm';

/* ---------- the frame ---------- */
const Money = ({ value }: { value: number }) => <bdi className="lz-num">{formatMoney(value, 'SAR', L.useReader())}</bdi>;
const Orders = ({ t }: { t: Words }) => (
  <>
    <PageHeader title={t('طلب رقم 10760', 'Order 10760')} status={<Badge tone="info">{t('قيد التجهيز', 'Processing')}</Badge>}
      actions={<Button variant="main" icon="check" onClick={() => showToast(t('تم تأكيد الطلب', 'The order is confirmed'))}>{t('تأكيد الطلب', 'Confirm order')}</Button>} />
    <Card title={t('العميل', 'Customer')}>
      <KeyValueList items={[
        { label: t('الاسم', 'Name'), value: t('شركة النور للتجارة', 'Al Noor Trading') },
        { label: t('الهاتف', 'Phone'), value: <bdi className="lz-num lz-ltr">+966 11 000 0000</bdi> },
        { label: t('الإجمالي', 'Total'), value: <Money value={1250} /> },
      ]} />
    </Card>
  </>
);

const AppShell: Example = ({ t, values }) => (
  <Frame t={t} current="orders" side={values['side'] as 'open'} sections={values['sections'] !== false} unread={Number(values['unread'])}><Orders t={t} /></Frame>
);

const HeaderBar: Example = ({ t, values }) => (
  <Frame t={t} current="orders" side="closed" search={values['search'] !== false} unread={Number(values['unread'])}><Orders t={t} /></Frame>
);

const Sidebar: Example = ({ t, values }) => (
  <Frame t={t} current="products" side="open" without={values['limited'] ? ['users', 'roles', 'texts', 'jobs', 'audit', 'settings', 'account'] : []}><Orders t={t} /></Frame>
);

const IconRail: Example = ({ t, values }) => (
  <Frame t={t} current="orders" side="closed" sections={values['sections'] !== false}><Orders t={t} /></Frame>
);

const MobileDrawer: Example = ({ t, values }) => (
  <Frame t={t} current="orders" open={values['open'] ? 'drawer' : undefined}><Orders t={t} /></Frame>
);

const SkipLink: Example = ({ t, values }) => (
  <Frame t={t} current="orders" open={values['focused'] ? 'skip' : undefined}>
    <Callout title={t('اضغط Tab وأنت في أول الصفحة ليظهر الرابط، ثم Enter لينتقل التركيز إلى هنا.', 'Press Tab at the start of the page to see the link, then Enter to move the focus here.')} />
    <Orders t={t} />
  </Frame>
);

const UserMenu: Example = ({ t, values }) => <Frame t={t} current="orders" open={values['open'] ? 'account' : undefined}><Orders t={t} /></Frame>;

const LanguageSwitch: Example = ({ t, values }) => <Frame t={t} current="orders" open={values['open'] ? 'languages' : undefined}><Orders t={t} /></Frame>;

const ThemeSwitch: Example = ({ t, values }) => <Frame t={t} current="orders" open={values['open'] ? 'looks' : undefined}><Orders t={t} /></Frame>;

const QuickSearch: Example = ({ t, values }) => <Frame t={t} current="orders" open={values['open'] ? 'search' : undefined} records={values['records'] as 'found'}><Orders t={t} /></Frame>;

const NotificationCenter: Example = ({ t, values }) => <Frame t={t} current="orders" open={values['open'] ? 'notices' : undefined} unread={Number(values['unread'])} noNotices={Boolean(values['empty'])}><Orders t={t} /></Frame>;

/* Their code is the markup of a server, see code.mjs. So the build must not cut React code from here. */
export { AppShell, HeaderBar, Sidebar, IconRail, MobileDrawer,
  SkipLink, UserMenu, LanguageSwitch, ThemeSwitch, QuickSearch, NotificationCenter };

/* ---------- navigation inside a page ---------- */
export const VerticalTabs: Sample = ({ t }) => {
  const [currency, setCurrency] = useState<string | null>('SAR');
  const [open, setOpen] = useState('general');
  const [days, setDays] = useState<number | null>(14);
  return (
    <div data-shows="selected error disabled"><L.Tabs vertical label={t('الإعدادات', 'Settings')} selected={open} onSelect={setOpen} items={[
      { id: 'general', label: t('عام', 'General'), content: (
        <L.SettingRow label={t('العملة', 'Currency')} hint={t('للأسعار والتقارير', 'For prices and reports')}>
          <L.Select value={currency} onChange={setCurrency} items={[{ value: 'SAR', text: t('ريال سعودي', 'Saudi riyal') }, { value: 'EGP', text: t('جنيه مصري', 'Egyptian pound') }]} />
        </L.SettingRow>
      ) },
      { id: 'returns', label: t('المرتجعات', 'Returns'), count: 2, content: (
        <L.SettingRow label={t('مدة الإرجاع بالأيام', 'Days to return')}><L.NumberInput value={days} onChange={setDays} min={0} max={60} /></L.SettingRow>
      ) },
      { id: 'mail', label: t('البريد', 'Mail'), errors: 1, content: (
        <L.Field label={t('عنوان المرسل', 'Sender address')} error={t('اكتب عنوانًا كاملًا، مثل sales@example.com', 'Write a whole address, such as sales@example.com')}><L.TextInput type="email" defaultValue="sales@" /></L.Field>
      ) },
      { id: 'payment', label: t('الدفع', 'Payment'), disabled: true, content: t('طرق الدفع', 'Ways to pay') },
    ]} /></div>
  );
};

export const Link: Sample = ({ t }) => (
  <ul className="frame-stack">
    <li><p>{t('داخل جملة: الطلب', 'In a sentence: order')} <Shell.Link href="#order">10760</Shell.Link> {t('جاهز للشحن.', 'is ready to ship.')}</p></li>
    <li><Shell.Link href="#order"><bdi>LZ-10760</bdi></Shell.Link></li>
    <li><Shell.Link href="#file" download icon="download">{t('الفاتورة (PDF، 120 كيلوبايت)', 'Invoice (PDF, 120 KB)')}</Shell.Link></li>
    <li data-shows="external"><Shell.Link href="#carrier" external>{t('تتبع الشحنة', 'Track the parcel')}</Shell.Link></li>
    <li data-shows="disabled"><Shell.Link reason={t('متاحة بعد الشحن', 'available after shipping')}>{t('الفاتورة', 'Invoice')}</Shell.Link></li>
    <li data-shows="visited"><Shell.Link href="#top">{t('رابط زرته من قبل يبقى بلونه', 'A link that you visited keeps its color')}</Shell.Link></li>
    <li><a href="mailto:sales@example.com"><bdi>sales@example.com</bdi></a></li>
    <li><a href="tel:+966110000000"><bdi className="lz-num lz-ltr">+966 11 000 0000</bdi></a></li>
  </ul>
);

/* ---------- forms ---------- */
export const FieldAddons: Sample = ({ t }) => {
  const [words, setWords] = useState(t('كرسي', 'chair'));
  const address = 'https://store.example.com/p/10760';
  return (
    <div className="frame-stack" data-shows="interactive static error disabled readOnly">
      <L.Field label={t('عنوان الصفحة', 'Page address')} hint={t('حروف لاتينية وأرقام', 'Latin letters and digits')}><L.TextInput dir="ltr" start="store.example.com/" defaultValue="office-chair" /></L.Field>
      <L.Field label={t('الوزن', 'Weight')}><L.TextInput inputMode="decimal" defaultValue="12.5" end={t('كجم', 'kg')} /></L.Field>
      <L.Field label={t('البحث', 'Search')}>
        <L.TextInput start={<L.Icon name="search" />} value={words} onChange={setWords} end={words ? <L.IconButton size="sm" icon="x" label={t('مسح البحث', 'Clear search')} onClick={() => setWords('')} /> : undefined} />
      </L.Field>
      <L.Field label={t('رابط المشاركة', 'Link to share')}><L.TextInput type="url" readOnly value={address} end={<L.CopyButton value={address} label={t('نسخ الرابط', 'Copy link')} />} /></L.Field>
      <L.Field label={t('البريد', 'Mail')} error={t('هذا العنوان مستخدم في حساب آخر', 'Another account uses this address')}><L.TextInput type="email" start={<L.Icon name="mail" />} defaultValue="mona@example.com" /></L.Field>
      <L.Field label={t('السعر', 'Price')}><L.TextInput disabled start={<L.Icon name="lock" />} defaultValue="1,250.00" /></L.Field>
    </div>
  );
};

const PropertyForm: Example = ({ t, values }) => <ServerForm key={JSON.stringify(values)} t={t} isTracked={values['tracked'] !== false} isLocked={Boolean(values['locked'])} />;
export { PropertyForm };
