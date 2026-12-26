/** @jsxImportSource react */
/* One of each, for the components whose example in samples.tsx shows several beside each other. The playground changes this one. */
import { formatMoney } from '@lozema/core';
import * as L from '@lozema/react';
import * as Charts from '@lozema/react/charts';
import * as Content from '@lozema/react/content';
import * as Shell from '@lozema/react/shell';
import * as Guided from '@lozema/react/tour';
import { useEffect, useState } from 'react';
import type { Example, Sample } from './samples';

/* ---------- with controls of their own, see `control` in catalog.mjs ---------- */
export const Colors: Example = ({ t, values }) => <p className="site-role" data-role={values['role']}><strong>{t('حالة الطلب', 'State of the order')}</strong> {t('الخلفية والنص من دور واحد.', 'Background and text come from one role.')}</p>;

export const Typography: Example = ({ t, values }) => {
  const text = String(values['text'] || t('طلب شركة النور رقم 1007 (ABC)', 'Order 1007 of Al Noor (شركة النور)'));
  return <><h2><bdi>{text}</bdi></h2><h3><bdi>{text}</bdi></h3><p><bdi>{text}</bdi></p><p className="lz-small lz-muted"><bdi>{text}</bdi></p><p><code>{text}</code></p></>;
};

export const ProductTour: Example = ({ t, values }) => {
  const [open, setOpen] = useState(false);
  const steps = [
    { id: 'hello', title: t('أهلًا بك في الطلبات', 'Welcome to the orders'), text: t('يمكنك الخروج من الجولة في أي وقت.', 'You can leave the tour at any time.') },
    { id: 'search', target: '#tour-search', title: t('ابحث عن أي طلب', 'Find any order'), text: t('برقمه أو باسم العميل.', 'By its number or the name of the customer.') },
    { id: 'start', target: '#tour-start', title: t('أعد الجولة متى شئت', 'See it again'), text: t('من هذا الزر.', 'With this button.') },
  ];
  return (
    <div className="lib-row">
      <div id="tour-search"><L.TextInput type="search" aria-label={t('بحث في الطلبات', 'Search in the orders')} /></div>
      <div id="tour-start"><L.Button icon="star" onClick={() => setOpen(true)}>{t('ابدأ الجولة', 'Start the tour')}</L.Button></div>
      <Guided.ProductTour open={open} onClose={() => setOpen(false)} steps={steps.slice(0, Number(values['steps']))} />
    </div>
  );
};

/* On paper: the frame of the playground uses the style sheet for the printer on the screen. */
export const Print: Example = ({ t, values }) => {
  const isOnPaper = Boolean(values['paper']);
  useEffect(() => {
    for (const sheet of document.querySelectorAll<HTMLLinkElement>('link[href*="/lozema-print.css"]')) sheet.media = isOnPaper ? 'all' : 'print';
  }, [isOnPaper]);
  return (
    <>
      <p>{t('جملة تظهر على الشاشة وعلى الورق.', 'A sentence on the screen and on paper.')}</p>
      <p className={values['marked'] ? 'lz-no-print' : undefined}>{t('ملاحظة للموظفين.', 'A note for the staff.')}</p>
      <L.Button icon="file" onClick={() => window.print()}>{t('طباعة', 'Print')}</L.Button>
    </>
  );
};

export const Toasts: Example = ({ t, values }) => (
  <L.Button onClick={() => void L.showToast(String(values['text'] || t('حُفظ الطلب', 'The order is saved')), { tone: values['tone'] as 'success', ...(values['undo'] ? { action: { text: t('تراجع', 'Undo'), run: () => {} } } : {}) })}>{t('إظهار الرسالة', 'Show the message')}</L.Button>
);

/* ---------- navigation inside a page ---------- */
export const VerticalTabs: Example = ({ t, values }) => {
  const [open, setOpen] = useState('general');
  return <L.Tabs vertical label={t('الإعدادات', 'Settings')} selected={open} onSelect={setOpen} items={[
    { id: 'general', label: t('عام', 'General'), content: t('العملة ولغة التقارير', 'Currency and language of the reports') },
    { id: 'returns', label: t('المرتجعات', 'Returns'), count: 2, content: t('مدة الإرجاع', 'Days to return') },
    { id: 'mail', label: t('البريد', 'Mail'), errors: Number(values['errors']), content: t('عنوان المرسل', 'Address of the sender') },
    { id: 'payment', label: t('الدفع', 'Payment'), disabled: Boolean(values['off']), content: t('طرق الدفع', 'Ways to pay') },
  ]} />;
};

export const Link: Example = ({ t, values }) => {
  const text = String(values['text'] || t('تفاصيل الطلب', 'Details of the order'));
  if (values['kind'] === 'unavailable') return <p><Shell.Link reason={t('متاحة بعد الشحن', 'available after shipping')}>{text}</Shell.Link></p>;
  if (values['kind'] === 'file') return <p><Shell.Link href="#file" download icon="download">{text} ({t('PDF، 120 كيلوبايت', 'PDF, 120 KB')})</Shell.Link></p>;
  if (values['kind'] === 'new-window') return <p><Shell.Link href="#outside" external>{text}</Shell.Link></p>;
  return <p>{t('اقرأ', 'Read the')} <Shell.Link href="#order">{text}</Shell.Link> {t('قبل التأكيد.', 'before you confirm.')}</p>;
};

/* ---------- one component each ---------- */
export const Button: Sample = ({ t }) => <L.Button variant="main">{t('حفظ', 'Save')}</L.Button>;

export const IconButton: Sample = ({ t }) => <L.IconButton icon="bell" label={t('الإشعارات', 'Notices')} />;

export const Field: Sample = ({ t }) => <L.Field label={t('الاسم', 'Name')} hint={t('كما في السجل التجاري', 'As in the trade register')}><L.TextInput /></L.Field>;

export const TextInput: Sample = ({ t }) => <L.Field label={t('الاسم', 'Name')}><L.TextInput defaultValue={t('شركة النور', 'Al Noor')} /></L.Field>;

export const Checkbox: Sample = ({ t }) => {
  const [isOn, setOn] = useState(true);
  return <L.Checkbox label={t('إرسال الفاتورة بالبريد', 'Send the invoice by mail')} checked={isOn} onChange={setOn} />;
};

export const DateText: Sample = () => <p><L.DateText value="2026-12-22" /></p>;

export const Badge: Sample = ({ t }) => <L.Badge tone="success">{t('مشحون', 'Shipped')}</L.Badge>;

export const StatusDot: Sample = ({ t }) => <L.StatusDot tone="success">{t('متصل', 'Online')}</L.StatusDot>;

export const Callout: Sample = ({ t }) => <L.Callout tone="danger" title={t('تعذر الحفظ', 'Could not save')}>{t('سجل آخر يحمل الرقم نفسه.', 'Another record has the same number.')}</L.Callout>;

export const ProgressBar: Sample = ({ t }) => <L.ProgressBar label={t('رفع الملفات', 'Uploading files')} value={0.45} />;

export const Spinner: Sample = () => <L.Spinner />;

export const Skeleton: Sample = () => <L.Skeleton />;

export const EmptyState: Sample = ({ t }) => <L.EmptyState kind="noData" action={<L.Button icon="plus">{t('إضافة عميل', 'Add customer')}</L.Button>} />;

export const Card: Sample = ({ t }) => <Content.Card title={t('العميل', 'Customer')} footer={<L.Button size="sm">{t('إرسال رسالة', 'Send a message')}</L.Button>}>{t('شركة النور للتجارة', 'Al Noor Trading')}</Content.Card>;

export const Avatar: Sample = ({ t }) => <Content.Avatar name={t('سارة أحمد', 'Sara Ahmed')} alone />;

export const Person: Sample = ({ t }) => <Content.Person name={t('سارة أحمد', 'Sara Ahmed')} detail={t('مبيعات', 'Sales')} />;

export const ValueChange: Sample = ({ t }) => <p><L.ValueChange before={t('مسودة', 'Draft')} after={t('متاح', 'On sale')} /></p>;

export const KpiTile: Sample = ({ t }) => {
  const reader = L.useReader();
  return <Charts.KpiTile label={t('المبيعات', 'Sales')} value={formatMoney(125_000, 'SAR', reader)} change={0.12} note={t('عن الشهر السابق', 'against last month')} trend={[3, 5, 4, 7, 8]} />;
};

export const Sparkline: Sample = () => <p><bdi className="lz-num">125</bdi> <Charts.Sparkline values={[3, 5, 4, 7, 8]} /></p>;

export const Meter: Sample = ({ t }) => <Charts.Meter label={t('مساحة الملفات', 'File storage')} value={84} max={100} limits={{ near: 80, past: 95 }} />;
