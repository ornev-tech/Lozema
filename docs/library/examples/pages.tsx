/** @jsxImportSource react */
import { Badge, Breadcrumb, Button, Field, PageHeader, Switch, Tabs, TextInput } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];

function ProductTabs({ t }: { t: Words }) {
  const [tab, setTab] = useState('general');
  const [name, setName] = useState(t('كرسي مكتب', 'Office chair'));
  return (
    <Tabs
      label={t('أجزاء المنتج', 'Parts of the product')}
      selected={tab}
      onSelect={setTab}
      items={[
        { id: 'general', label: t('عام', 'General'), content: <Field label={t('الاسم', 'Name')}><TextInput value={name} onChange={setName} /></Field> },
        { id: 'prices', label: t('الأسعار', 'Prices'), errors: 2, content: <p>{t('سعر البيع أقل من التكلفة.', 'The price is below the cost.')}</p> },
        { id: 'orders', label: t('الطلبات', 'Orders'), count: 38, content: <p>{t('آخر الطلبات', 'Latest orders')}</p> },
        { id: 'archive', label: t('الأرشيف', 'Archive'), disabled: true, content: null },
        { id: 'log', label: t('السجل', 'History'), icon: 'clock', content: <p>{t('لا تغييرات اليوم', 'No changes today')}</p> },
      ]}
    />
  );
}

function SlowTabs({ t }: { t: Words }) {
  const [tab, setTab] = useState('day');
  return <Tabs label={t('المدة', 'Period')} activation="manual" selected={tab} onSelect={setTab} items={[{ id: 'day', label: t('اليوم', 'Day'), content: <p>{t('مبيعات اليوم', 'Sales of the day')}</p> }, { id: 'year', label: t('السنة', 'Year'), content: <p>{t('مبيعات السنة', 'Sales of the year')}</p> }]} />;
}

function SettingsTabs({ t }: { t: Words }) {
  const [tab, setTab] = useState('store');
  const [name, setName] = useState(t('متجر النور', 'Al Noor Store'));
  const [mail, setMail] = useState(true);
  return (
    <Tabs
      vertical
      label={t('أقسام الإعدادات', 'Sections of the settings')}
      selected={tab}
      onSelect={setTab}
      items={[
        { id: 'store', label: t('المتجر', 'Store'), icon: 'home', content: <Field label={t('اسم المتجر', 'Name of the store')}><TextInput value={name} onChange={setName} /></Field> },
        { id: 'mail', label: t('الرسائل', 'Messages'), icon: 'bell', errors: 1, content: <Switch label={t('رسالة عند كل طلب', 'A message for each order')} checked={mail} onChange={setMail} /> },
        { id: 'safety', label: t('الأمان', 'Security'), icon: 'lock', content: <p>{t('مدة الجلسة 30 دقيقة', 'A session lasts 30 minutes')}</p> },
      ]}
    />
  );
}

export const pageTop: Example = t => (
  <>
    <PageHeader
      title={t('كرسي مكتب بمسند للرأس', 'Office chair with a headrest')}
      status={<Badge tone="success">{t('منشور', 'Published')}</Badge>}
      summary={t('آخر تعديل اليوم', 'Last changed today')}
      crumbs={[{ text: t('المنتجات', 'Products'), href: '#products' }, { text: t('أثاث المكتب', 'Office furniture'), href: '#office' }]}
      actions={(
        <>
          <Button variant="main">{t('حفظ', 'Save')}</Button>
          <Button>{t('معاينة', 'Preview')}</Button>
        </>
      )}
    />
    <ProductTabs t={t} />
    <Part title={t('مسار طويل', 'Long path')}>
      <Breadcrumb
        items={[t('المتجر', 'Store'), t('المنتجات', 'Products'), t('الأثاث', 'Furniture'), t('المكتب', 'Office'), t('الكراسي', 'Chairs')].map((text, i) => ({ text, href: `#level-${i + 1}` }))}
        current={t('كرسي مكتب بمسند للرأس وارتفاع قابل للتعديل وعجلات مطاطية', 'Office chair with a headrest, adjustable height and rubber wheels')}
      />
    </Part>
    <Part title={t('فتح بالأمر', 'Opens on Enter')}>
      <SlowTabs t={t} />
    </Part>
  </>
);

export const settings: Example = t => (
  <>
    <PageHeader title={t('الإعدادات', 'Settings')} />
    <SettingsTabs t={t} />
  </>
);
