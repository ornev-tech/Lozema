/** @jsxImportSource react */
/* The example of each component, with its states. The site shows this code too: the build cuts it at each `export const` and
   puts the words of the page in place of t(). Import names must be those that an application uses. */
import { formatMoney, iconNames, type IconName } from '@lozema/core';
import * as L from '@lozema/react';
import { announce, showToast } from '@lozema/react';
import * as Choices from '@lozema/react/advanced-choices';
import * as Advanced from '@lozema/react/advanced-forms';
import * as Charts from '@lozema/react/charts';
import * as Content from '@lozema/react/content';
import * as Events from '@lozema/react/event-calendar';
import * as Figures from '@lozema/react/advanced-charts';
import * as Records from '@lozema/react/advanced-records';
import * as Grids from '@lozema/react/grid-tools';
import * as Imports from '@lozema/react/grid-import';
import * as Pickers from '@lozema/react/record-picker';
import * as Pivots from '@lozema/react/pivot-table';
import * as Images from '@lozema/react/image-manager';
import * as Rich from '@lozema/react/rich-text';
import { useState, type ReactNode } from 'react';
import { pictures } from './data/pictures';

type Words = (ar: string, en: string) => string;
/** What the controls of a page say, where it has controls of its own. */
export type Values = Readonly<Record<string, string | number | boolean>>;
/** An example with controls of its own. */
export type Example = (props: { t: Words; values: Values }) => ReactNode;
export type Sample = (props: { t: Words }) => ReactNode;
/** For what is not a React component: markup, and a script that brings it to life and can be stopped. */
export interface HtmlSample {
  html: (t: Words, values: Values) => string;
  /** `tell` writes an event into the log of the playground. */
  start?: (element: HTMLElement, tools: { t: Words; values: Values; tell: (event: string, sent: readonly unknown[]) => void }) => (() => void) | void;
}

const wait = (ms: number) => new Promise(done => setTimeout(done, ms));
const roles = ['bg-page', 'bg-surface', 'bg-subtle', 'bg-selected', 'text-primary', 'text-secondary', 'text-muted', 'text-link', 'border-default', 'border-control', 'action-bg', 'accent', 'success-text', 'warning-text', 'danger-text', 'chart-1', 'chart-2', 'chart-3', 'chart-4', 'chart-5'];

/* ---------- foundation ---------- */
export const Colors: Sample = () => (
  <ul className="site-colors">
    {roles.map(role => (
      <li key={role}>
        <span className="site-color" data-color={role} aria-hidden="true" />
        <code className="lz-ltr">--lozema-{role}</code>
      </li>
    ))}
  </ul>
);

export const Typography: Sample = ({ t }) => (
  <>
    <h2>{t('عنوان القسم', 'Section title')}</h2>
    <h3>{t('عنوان فرعي', 'Smaller title')}</h3>
    <p>{t('دفع العميل طلب شركة', 'The customer paid the order of')} <bdi>{t('ABC (2026)', 'شركة النور (2026)')}</bdi></p>
    <p className="lz-small lz-muted">{t('آخر تحديث قبل ساعة', 'Updated an hour ago')}</p>
    <p className="lz-figure"><bdi className="lz-num">1,250.00</bdi></p>
    <p><bdi className="lz-num lz-ltr">+966 11 234 5678</bdi> <code className="lz-ltr">FU-1007</code></p>
  </>
);

export const Icon: Sample = ({ t }) => (
  <>
    <p><L.Icon name="check" size={16} /> <L.Icon name="check" size={20} /> <L.Icon name="check" size={24} label={t('تم الدفع', 'Paid')} /></p>
    <ul className="site-icons">
      {iconNames.map(name => (
        <li key={name}>
          <L.Icon name={name} />
          <code className="lz-ltr">{name}</code>
        </li>
      ))}
    </ul>
  </>
);

export const Print: Sample = ({ t }) => (
  <>
    <p>{t('جملة تظهر على الشاشة وعلى الورق.', 'A sentence on the screen and on paper.')}</p>
    <p className="lz-no-print">{t('جملة لا تُطبع.', 'A sentence that is not printed.')}</p>
    <L.Button icon="file" onClick={() => window.print()}>{t('طباعة', 'Print')}</L.Button>
  </>
);

export const LozemaProvider: Sample = ({ t }) => (
  <L.LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} digits="arab" dates={{ timeZone: 'Asia/Riyadh', hour12: true, hijri: true }}>
    <p><L.DateText value="2026-12-22T10:30:00Z" /></p>
  </L.LozemaProvider>
);

/* ---------- page frame ---------- */

/* ---------- page head and tabs ---------- */
export const PageHeader: Sample = ({ t }) => (
  <L.PageHeader
    title={t('الطلب 11077', 'Order 11077')}
    status={<L.Badge tone="success">{t('مشحون', 'Shipped')}</L.Badge>}
    summary={t('شركة النور للتجارة', 'Al Noor Trading')}
    actions={<L.Button variant="main">{t('طباعة', 'Print')}</L.Button>}
  />
);

export const Breadcrumb: Sample = ({ t }) => (
  <L.Breadcrumb items={[{ text: t('المبيعات', 'Sales'), href: '#sales' }, { text: t('الطلبات', 'Orders'), href: '#orders' }]} current={t('الطلب 11077', 'Order 11077')} />
);

export const Tabs: Sample = ({ t }) => {
  const [tab, setTab] = useState('details');
  return (
    <L.Tabs
      label={t('أجزاء الطلب', 'Parts of the order')}
      selected={tab}
      onSelect={setTab}
      items={[
        { id: 'details', label: t('البيانات', 'Details'), content: t('بيانات الطلب', 'The details of the order') },
        { id: 'items', label: t('المنتجات', 'Products'), errors: 2, content: t('منتجات الطلب', 'The products of the order') },
        { id: 'history', label: t('السجل', 'History'), content: t('سجل الطلب', 'The history of the order') },
      ]}
    />
  );
};

/* ---------- buttons and menus ---------- */
export const Button: Sample = ({ t }) => (
  <div className="lib-row">
    <L.Button variant="main" onClick={() => wait(1000)}>{t('حفظ', 'Save')}</L.Button>
    <L.Button>{t('معاينة', 'Preview')}</L.Button>
    <L.Button variant="quiet">{t('إلغاء', 'Cancel')}</L.Button>
    <L.Button variant="danger" icon="trash">{t('حذف', 'Delete')}</L.Button>
    <L.Button size="sm" icon="filter">{t('تصفية', 'Filter')}</L.Button>
    <L.Button disabled>{t('معطّل', 'Disabled')}</L.Button>
    <L.Button busy>{t('مشغول', 'Busy')}</L.Button>
  </div>
);

export const IconButton: Sample = ({ t }) => (
  <div className="lib-row">
    <L.IconButton icon="edit" label={t('تعديل', 'Edit')} />
    <L.IconButton icon="refresh" label={t('تحديث', 'Refresh')} variant="default" />
    <L.IconButton icon="bell" label={t('الإشعارات', 'Notices')} count={3} />
    <L.IconButton icon="trash" label={t('حذف', 'Delete')} disabled />
  </div>
);

export const ToggleButton: Sample = ({ t }) => {
  const [isPinned, setPinned] = useState(true);
  return <L.ToggleButton label={t('تثبيت', 'Pin')} icon="pin" pressed={isPinned} onChange={setPinned} />;
};

export const ButtonGroup: Sample = ({ t }) => (
  <L.ButtonGroup label={t('تصدير', 'Export')} joined>
    <L.Button>Excel</L.Button>
    <L.Button>PDF</L.Button>
    <L.Button>CSV</L.Button>
  </L.ButtonGroup>
);

export const SplitButton: Sample = ({ t }) => (
  <L.SplitButton label={t('حفظ', 'Save')} variant="main" onClick={() => showToast(t('تم الحفظ', 'Saved'))} items={[{ text: t('حفظ وإغلاق', 'Save and close'), icon: 'check', onSelect: () => showToast(t('تم الحفظ والإغلاق', 'Saved and closed')) }]} />
);

export const MenuButton: Sample = ({ t }) => (
  <L.MenuButton
    label={t('إجراءات', 'Actions')}
    items={[
      { text: t('تعديل', 'Edit'), icon: 'edit', shortcut: 'Ctrl E', onSelect: () => {} },
      { text: t('أرشفة', 'Archive'), icon: 'file', disabled: true, onSelect: () => {} },
      'separator',
      { text: t('حذف', 'Delete'), icon: 'trash', danger: true, onSelect: () => {} },
    ]}
  />
);

export const SegmentedControl: Sample = ({ t }) => {
  const [period, setPeriod] = useState('week');
  return <L.SegmentedControl label={t('الفترة', 'Period')} value={period} onChange={setPeriod} items={[{ value: 'day', text: t('يوم', 'Day') }, { value: 'week', text: t('أسبوع', 'Week') }, { value: 'year', text: t('سنة', 'Year'), disabled: true }]} />;
};

export const Toolbar: Sample = ({ t }) => (
  <L.Toolbar
    label={t('أدوات الطلبات', 'Order tools')}
    items={[
      { label: t('طلب جديد', 'New order'), icon: 'plus', variant: 'main', onClick: () => {} },
      'separator',
      { label: t('تحديث', 'Refresh'), icon: 'refresh', onClick: () => {} },
      { group: t('تصدير', 'Export'), items: [{ label: 'Excel', onClick: () => {} }, { label: 'PDF', onClick: () => {} }] },
    ]}
  />
);

export const RowActions: Sample = ({ t }) => (
  <L.RowActions record={t('الطلب 11077', 'order 11077')} can={permission => permission !== 'delete'} items={[{ text: t('تعديل', 'Edit'), icon: 'edit', onSelect: () => {} }, { text: t('حذف', 'Delete'), icon: 'trash', permission: 'delete', onSelect: () => {} }]} />
);

export const CopyButton: Sample = ({ t }) => (
  <p><code className="lz-ltr">FU-1007</code> <L.CopyButton value="FU-1007" label={t('نسخ الرمز', 'Copy code')} /></p>
);

export const Tooltip: Sample = ({ t }) => (
  <L.Tooltip text={t('السعر قبل الضريبة', 'Price before tax')}>
    <L.Button icon="info">{t('السعر', 'Price')}</L.Button>
  </L.Tooltip>
);

/* ---------- fields ---------- */
export const Field: Sample = ({ t }) => (
  <div className="lib-form">
    <L.Field label={t('الاسم', 'Name')} hint={t('كما في السجل التجاري', 'As in the trade register')} required><L.TextInput /></L.Field>
    <L.Field label={t('الرمز', 'Code')} error={t('الرمز مستخدم في منتج آخر', 'Another product has this code')}><L.TextInput defaultValue="A-1" /></L.Field>
  </div>
);

export const TextInput: Sample = ({ t }) => (
  <div className="lib-form">
    <L.Field label={t('الاسم', 'Name')}><L.TextInput defaultValue={t('شركة النور', 'Al Noor')} /></L.Field>
    <L.Field label={t('للقراءة فقط', 'Read only')}><L.TextInput readOnly defaultValue="11077" /></L.Field>
    <L.Field label={t('معطّل', 'Disabled')}><L.TextInput disabled defaultValue="11077" /></L.Field>
  </div>
);

export const LetterCount: Sample = ({ t }) => {
  const [title, setTitle] = useState(t('عباية سوداء', 'Black abaya'));
  return <L.Field label={t('اسم المنتج', 'Product name')}><L.TextInput value={title} onChange={setTitle} /><L.LetterCount value={title} max={60} /></L.Field>;
};

export const TextArea: Sample = ({ t }) => {
  const [note, setNote] = useState('');
  return <L.Field label={t('ملاحظة', 'Note')}><L.TextArea value={note} onChange={setNote} maxLength={200} /></L.Field>;
};

export const NumberInput: Sample = ({ t }) => {
  const [weight, setWeight] = useState<number | null>(12);
  return <L.Field label={t('الوزن', 'Weight')}><L.NumberInput value={weight} onChange={setWeight} min={0} max={500} unit={t('كجم', 'kg')} steps /></L.Field>;
};

export const MoneyInput: Sample = ({ t }) => {
  const [price, setPrice] = useState<number | null>(1250);
  return <L.Field label={t('السعر', 'Price')}><L.MoneyInput currency="SAR" value={price} onChange={setPrice} /></L.Field>;
};

export const EmailInput: Sample = ({ t }) => <L.Field label={t('البريد الإلكتروني', 'Email')}><L.EmailInput /></L.Field>;

export const UrlInput: Sample = ({ t }) => <L.Field label={t('موقع الشركة', 'Website')}><L.UrlInput /></L.Field>;

export const PasswordInput: Sample = ({ t }) => <L.Field label={t('كلمة المرور', 'Password')}><L.PasswordInput autoComplete="new-password" /></L.Field>;

export const PasswordStrength: Sample = ({ t }) => {
  const [password, setPassword] = useState('');
  return (
    <>
      <L.Field label={t('كلمة المرور الجديدة', 'New password')}><L.PasswordInput autoComplete="new-password" value={password} onChange={setPassword} /></L.Field>
      <L.PasswordStrength value={password} />
    </>
  );
};

export const CodeInput: Sample = ({ t }) => {
  const [code, setCode] = useState('');
  return <L.Field label={t('رمز التحقق', 'Verification code')} group><L.CodeInput value={code} onChange={setCode} onComplete={() => announce(t('اكتمل الرمز', 'The code is complete'))} /></L.Field>;
};

export const FileUpload: Sample = ({ t }) => (
  <L.Field label={t('صورة المنتج', 'Picture of the product')} group>
    <L.FileUpload
      accept="image/*"
      maxSize={5_000_000}
      upload={async (_file, { onProgress }) => {
        onProgress(0.5);
        await wait(1000);
      }}
    />
  </L.Field>
);

/* ---------- choices ---------- */
export const Checkbox: Sample = ({ t }) => {
  const [isOn, setOn] = useState(true);
  return (
    <div className="lib-row">
      <L.Checkbox label={t('إرسال الفاتورة بالبريد', 'Send the invoice by mail')} checked={isOn} onChange={setOn} />
      <L.Checkbox label={t('بعضها', 'Some')} mixed checked={false} onChange={() => {}} />
      <L.Checkbox label={t('معطّل', 'Disabled')} disabled checked onChange={() => {}} />
    </div>
  );
};

export const CheckboxGroup: Sample = ({ t }) => {
  const [services, setServices] = useState(['fit']);
  return <L.Field label={t('خدمات إضافية', 'Extra services')} group><L.CheckboxGroup selectAll value={services} onChange={setServices} items={[{ value: 'fit', text: t('تركيب', 'Assembly') }, { value: 'gift', text: t('تغليف هدية', 'Gift wrap') }]} /></L.Field>;
};

export const RadioGroup: Sample = ({ t }) => {
  const [way, setWay] = useState<string | null>('home');
  return <L.Field label={t('طريقة التسليم', 'Delivery')} group><L.RadioGroup cards value={way} onChange={setWay} items={[{ value: 'home', icon: 'home', text: t('توصيل', 'To the door'), hint: t('خلال يومين', 'Within two days') }, { value: 'store', icon: 'box', text: t('استلام من المخزن', 'Pick up at the store') }]} /></L.Field>;
};

export const Switch: Sample = ({ t }) => {
  const [isOn, setOn] = useState(true);
  return <L.Switch label={t('عرض المنتج في المتجر', 'Show the product in the store')} checked={isOn} onChange={setOn} />;
};

export const Select: Sample = ({ t }) => {
  const [status, setStatus] = useState<string | null>(null);
  return <L.Field label={t('الحالة', 'Status')}><L.Select value={status} onChange={setStatus} placeholder={t('اختر الحالة', 'Choose a status')} items={[{ value: 'new', text: t('جديد', 'New') }, { value: 'sent', text: t('مُرسل', 'Sent') }]} /></L.Field>;
};

export const Combobox: Sample = ({ t }) => {
  const [city, setCity] = useState<string | null>('ruh');
  return <L.Field label={t('المدينة', 'City')}><L.Combobox clearable value={city} onChange={setCity} items={[{ value: 'ruh', text: t('الرياض', 'Riyadh'), other: t('Riyadh', 'الرياض') }, { value: 'jed', text: t('جدة', 'Jeddah'), other: t('Jeddah', 'جدة') }]} /></L.Field>;
};

export const LookupCreate: Example = ({ t, values }) => {
  const mayAdd = !values['noPermission'];
  const [customers, setCustomers] = useState<L.ComboItem[]>([{ value: 'c1', text: t('شركة النور', 'Alnoor Company') }, { value: 'c2', text: t('مؤسسة البيان', 'Albayan Trading') }]);
  const [customer, setCustomer] = useState<string | null>(null);
  /* The open dialog, and the list that waits for its answer. */
  const [asked, setAsked] = useState<{ typed: string; answer: (item: L.ComboItem | null) => void } | null>(null);
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [isSaving, setSaving] = useState(false);
  const finish = (item: L.ComboItem | null) => {
    asked?.answer(item);
    setAsked(null);
  };
  const save = async () => {
    if (isSaving) return;
    const text = name.trim();
    if (!text) return setError(t('اكتب اسم العميل', 'Enter the name of the customer'));
    setSaving(true);
    await wait(600);
    setSaving(false);
    /* The server decides: it checks the permission and the name again. */
    if (customers.some(one => one.text === text)) return setError(t('يوجد عميل بهذا الاسم', 'A customer has this name already'));
    const added = { value: `c${customers.length + 1}`, text };
    setCustomers([...customers, added]);
    finish(added);
    showToast(t('أُضيف العميل', 'Customer added'));
  };
  return (
    <>
      <L.Field label={t('العميل', 'Customer')} hint={mayAdd ? t('اختر عميلًا أو أضف واحدًا.', 'Choose a customer or add one.') : t('إضافة العملاء تحتاج إلى صلاحية.', 'Adding customers needs a permission.')}>
        <L.Combobox
          clearable
          items={customers}
          value={customer}
          onChange={setCustomer}
          create={mayAdd ? {
            label: t('إضافة عميل', 'Add customer'),
            run: typed => new Promise(answer => {
              setName(typed);
              setError('');
              setAsked({ typed, answer });
            }),
          } : undefined}
        />
      </L.Field>
      <L.Dialog open={asked !== null} size="sm" title={t('عميل جديد', 'New customer')} dirty={name !== asked?.typed} onClose={() => finish(null)} onSubmit={save} footer={<><L.CloseButton /><L.Button variant="main" type="submit" busy={isSaving}>{t('إضافة', 'Add')}</L.Button></>}>
        <L.Field label={t('الاسم', 'Name')} required error={error}>
          <L.TextInput value={name} onChange={text => { setName(text); setError(''); }} />
        </L.Field>
      </L.Dialog>
    </>
  );
};

export const MultiSelect: Sample = ({ t }) => {
  const [groups, setGroups] = useState(['desks']);
  return <L.Field label={t('الفئات', 'Categories')}><L.MultiSelect value={groups} onChange={setGroups} items={[{ value: 'desks', text: t('مكاتب', 'Desks') }, { value: 'chairs', text: t('كراسي', 'Chairs') }, { value: 'lamps', text: t('إضاءة', 'Lamps') }]} /></L.Field>;
};

/* ---------- date and time ---------- */
export const DatePicker: Sample = ({ t }) => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.Field label={t('تاريخ التسليم', 'Delivery date')}><L.DatePicker value={day} onChange={setDay} min="2026-12-05" closed={date => new Date(date).getUTCDay() === 5 && t('لا توصيل يوم الجمعة', 'No delivery on Fridays')} /></L.Field>;
};

export const DateRangePicker: Sample = ({ t }) => {
  const [period, setPeriod] = useState<L.DateRange>({ from: '2026-12-01', to: '2026-12-22' });
  return <L.Field label={t('فترة التقرير', 'Report period')} group><L.DateRangePicker value={period} onChange={setPeriod} maxDays={90} /></L.Field>;
};

export const TimePicker: Sample = ({ t }) => {
  const [time, setTime] = useState<string | null>('10:30');
  return <L.Field label={t('وقت الفتح', 'Opening time')}><L.TimePicker value={time} onChange={setTime} /></L.Field>;
};

export const DateTimePicker: Sample = ({ t }) => {
  const [moment, setMoment] = useState<string | null>('2026-12-22T07:30:00Z');
  return <L.Field label={t('موعد الاجتماع', 'Meeting')} group><L.DateTimePicker value={moment} onChange={setMoment} timeZone="Asia/Riyadh" /></L.Field>;
};

export const Calendar: Sample = () => {
  const [day, setDay] = useState<string | null>('2026-12-22');
  return <L.Calendar value={day} onChange={setDay} />;
};

export const DateText: Sample = () => <p><L.DateText value="2026-12-22" /> · <L.DateText value="2026-12-22" hijri /></p>;

export const HijriDate: Sample = () => <p><L.HijriDate value="2026-12-22" /></p>;

export const RelativeTime: Sample = () => <p><L.RelativeTime value="2026-12-22T11:55:00Z" /></p>;

/* ---------- forms and filters ---------- */
export const FormSection: Sample = ({ t }) => (
  <L.FormSection title={t('الشحن', 'Shipping')} description={t('تظهر للعميل في المتجر.', 'Customers see this in the store.')} collapsible>
    <L.Field label={t('الوزن', 'Weight')}><L.TextInput defaultValue="12" /></L.Field>
  </L.FormSection>
);

export const ErrorSummary: Sample = ({ t }) => <L.ErrorSummary errors={[{ message: t('اكتب اسم المنتج', 'Enter the name of the product') }, { message: t('السعر أكبر من المسموح', 'The price is too high') }]} />;

export const SaveBar: Sample = ({ t }) => {
  const [name, setName] = useState(t('كرسي', 'Chair'));
  const [saved, setSaved] = useState(name);
  return (
    <>
      <L.Field label={t('الاسم', 'Name')}><L.TextInput value={name} onChange={setName} /></L.Field>
      <L.SaveBar dirty={name !== saved} onSave={() => setSaved(name)} onDiscard={() => setName(saved)} />
    </>
  );
};

export const SettingRow: Sample = ({ t }) => {
  const [minutes, setMinutes] = useState<number | null>(45);
  return (
    <L.SettingRow label={t('مهلة الجلسة', 'Session timeout')} defaultText={minutes === 30 ? undefined : t('30 دقيقة', '30 minutes')} onReset={() => setMinutes(30)}>
      <L.NumberInput value={minutes} onChange={setMinutes} unit={t('دقيقة', 'minutes')} />
    </L.SettingRow>
  );
};

export const TranslationFields: Sample = ({ t }) => {
  const [names, setNames] = useState<Record<string, string>>({ ar: 'كرسي مكتب', en: '' });
  return <L.TranslationFields label={t('الاسم', 'Name')} languages={[{ id: 'ar', name: 'العربية', required: true }, { id: 'en', name: 'English' }]} values={names} onChange={(language, value) => setNames({ ...names, [language]: value })} />;
};

export const Wizard: Sample = ({ t }) => {
  const [step, setStep] = useState(0);
  return (
    <L.Wizard
      label={t('استيراد المنتجات', 'Import products')}
      current={step}
      onStep={setStep}
      onFinish={() => showToast(t('بدأ الاستيراد', 'The import has started'))}
      steps={[
        { id: 'file', title: t('الملف', 'File'), content: t('اختر الملف', 'Choose the file') },
        { id: 'columns', title: t('الأعمدة', 'Columns'), content: t('طابق الأعمدة', 'Match the columns') },
        { id: 'check', title: t('المراجعة', 'Review'), content: t('راجع البيانات', 'Check the data') },
      ]}
    />
  );
};

export const FilterBar: Sample = ({ t }) => {
  const [text, setText] = useState('');
  const [status, setStatus] = useState<string | null>('new');
  const count = status ? 1 : 0;
  return (
    <L.FilterBar search={text} onSearch={setText} placeholder={t('الرقم أو العميل', 'Number or customer')} count={count} onClear={() => setStatus(null)} result={t('عدد الطلبات: 12', 'Orders: 12')}>
      <L.Field label={t('الحالة', 'Status')}><L.Select value={status} onChange={setStatus} placeholder={t('كل الحالات', 'Every status')} items={[{ value: 'new', text: t('جديد', 'New') }]} /></L.Field>
    </L.FilterBar>
  );
};

/* ---------- status and messages ---------- */
export const Badge: Sample = ({ t }) => (
  <div className="lib-row">
    <L.Badge>{t('مسودة', 'Draft')}</L.Badge>
    <L.Badge tone="info">{t('جديد', 'New')}</L.Badge>
    <L.Badge tone="success" icon="check">{t('مشحون', 'Shipped')}</L.Badge>
    <L.Badge tone="warning">{t('متأخر', 'Late')}</L.Badge>
    <L.Badge tone="danger">{t('ملغى', 'Canceled')}</L.Badge>
  </div>
);

export const StatusDot: Sample = ({ t }) => (
  <div className="lib-row">
    <L.StatusDot tone="success" live>{t('متصل', 'Online')}</L.StatusDot>
    <L.StatusDot tone="warning">{t('بعيد', 'Away')}</L.StatusDot>
    <L.StatusDot>{t('غير متصل', 'Offline')}</L.StatusDot>
  </div>
);

export const Tags: Sample = ({ t }) => {
  const [tags, setTags] = useState([{ value: 'whole', text: t('جملة', 'Wholesale') }, { value: 'retail', text: t('تجزئة', 'Retail') }]);
  return <L.Tags label={t('التصنيفات', 'Categories')} items={tags} onRemove={value => setTags(tags.filter(tag => tag.value !== value))} />;
};

export const Callout: Sample = ({ t }) => (
  <div className="lib-form">
    <L.Callout title={t('الجرد يبدأ غدًا', 'Stocktaking starts tomorrow')} />
    <L.Callout tone="success" title={t('اكتمل الاستيراد', 'The import is complete')} />
    <L.Callout tone="warning" title={t('المخزون منخفض', 'Stock is low')} actions={<L.Button size="sm">{t('طلب كمية', 'Order more')}</L.Button>} />
    <L.Callout tone="danger" title={t('تعذر الحفظ', 'Could not save')}>{t('سجل آخر يحمل الرقم نفسه.', 'Another record has the same number.')}</L.Callout>
  </div>
);

export const Toasts: Sample = ({ t }) => (
  <div className="lib-row">
    <L.Button onClick={() => void showToast(t('تم الحفظ', 'Saved'))}>{t('حفظ', 'Save')}</L.Button>
    <L.Button onClick={() => void showToast(t('حُذف الطلب', 'The order was deleted'), { action: { text: t('تراجع', 'Undo'), run: () => {} } })}>{t('حذف', 'Delete')}</L.Button>
    <L.Button onClick={() => void showToast(t('تعذر الإرسال', 'Could not send'), { tone: 'danger' })}>{t('إرسال', 'Send')}</L.Button>
  </div>
);

export const PopoverButton: Sample = ({ t }) => {
  const [isOn, setOn] = useState(false);
  return <L.PopoverButton icon="gear" label={t('خيارات العرض', 'View options')}><L.Switch label={t('عرض مضغوط', 'Compact view')} checked={isOn} onChange={setOn} /></L.PopoverButton>;
};

export const ProgressBar: Sample = ({ t }) => (
  <div className="lib-form">
    <L.ProgressBar label={t('رفع الملفات', 'Uploading files')} value={0.45} />
    <L.ProgressBar label={t('التصدير', 'Export')} value={0.3} state="paused" />
    <L.ProgressBar label={t('الاستيراد', 'Import')} value={0.7} state="failed" />
  </div>
);

export const Spinner: Sample = () => <div className="lib-row"><L.Spinner /><L.Spinner large /></div>;

export const Skeleton: Sample = () => (
  <div className="lib-form">
    <L.Skeleton count={3} />
    <L.Skeleton shape="record" count={2} />
    <L.Skeleton shape="card" count={1} />
  </div>
);

export const EmptyState: Sample = ({ t }) => (
  <div className="lib-form">
    <L.EmptyState kind="noData" action={<L.Button icon="plus">{t('إضافة عميل', 'Add customer')}</L.Button>} />
    <L.EmptyState kind="noResults" action={<L.Button>{t('مسح البحث', 'Clear search')}</L.Button>} />
    <L.EmptyState kind="noAccess" />
  </div>
);

export const ErrorPage: Sample = () => <L.ErrorPage code={500} reference="7F3A-91C2" onRetry={() => {}} />;

/* ---------- dialogs and panels ---------- */
export const Dialog: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('عميل جديد', 'New customer')}</L.Button>
      <L.Dialog open={isOpen} title={t('عميل جديد', 'New customer')} onClose={() => setOpen(false)} footer={<L.Button variant="main" type="submit">{t('إضافة', 'Add')}</L.Button>} onSubmit={() => setOpen(false)}>
        <L.Field label={t('الاسم', 'Name')}><L.TextInput /></L.Field>
      </L.Dialog>
    </>
  );
};

export const ConfirmDialog: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const close = () => setOpen(false);
  return (
    <>
      <L.Button variant="danger" onClick={() => setOpen(true)}>{t('حذف الطلب', 'Delete order')}</L.Button>
      <L.ConfirmDialog open={isOpen} danger title={t('حذف الطلب 11077؟', 'Delete order 11077?')} confirmText={t('حذف', 'Delete')} onConfirm={close} onCancel={close}>{t('لا يمكن التراجع عن الحذف.', 'This cannot be undone.')}</L.ConfirmDialog>
    </>
  );
};

export const CloseButton: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('عرض الشروط', 'Show the terms')}</L.Button>
      <L.Dialog open={isOpen} title={t('الشروط', 'Terms')} onClose={() => setOpen(false)} footer={<L.CloseButton>{t('إغلاق', 'Close')}</L.CloseButton>}>{t('يمكن الإرجاع خلال 14 يومًا.', 'Returns are possible for 14 days.')}</L.Dialog>
    </>
  );
};

export const SidePanel: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('تفاصيل العميل', 'Customer details')}</L.Button>
      <L.SidePanel open={isOpen} title={t('شركة النور للتجارة', 'Al Noor Trading')} onClose={() => setOpen(false)}>{t('الرياض', 'Riyadh')}</L.SidePanel>
    </>
  );
};

export const RecordPanel: Sample = ({ t }) => (
  <L.RecordPanel title={t('الطلب 11077', 'Order 11077')} status={<L.Badge tone="success">{t('مشحون', 'Shipped')}</L.Badge>} onSave={() => wait(500)} onClose={() => {}}>
    <L.Field label={t('ملاحظة', 'Note')}><L.TextInput /></L.Field>
  </L.RecordPanel>
);

/* ---------- content ---------- */
export const Card: Sample = ({ t }) => (
  <div className="lib-cards">
    <Content.Card title={t('العميل', 'Customer')} href="#customer" actions={<L.Badge tone="success">{t('نشط', 'Active')}</L.Badge>} footer={<L.Button size="sm">{t('إرسال رسالة', 'Send a message')}</L.Button>}>{t('شركة النور للتجارة', 'Al Noor Trading')}</Content.Card>
    <Content.Card title={t('المخزون', 'Stock')} tone="warning">{t('بقيت قطعة واحدة', 'One is left')}</Content.Card>
  </div>
);

export const FileList: Sample = ({ t }) => {
  const [files, setFiles] = useState([
    { id: 'invoice', name: t('فاتورة 11077.pdf', 'invoice 11077.pdf'), size: 182_000, href: '#invoice', text: t('أضافها سامي عمر', 'Added by Sami Omar') },
    { id: 'chair', name: 'chair-front.jpg', size: 640_000, href: '#chair', preview: true, text: t('أضافتها منى علي', 'Added by Mona Ali') },
  ]);
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <Content.FileList label={t('مرفقات الطلب', 'Files of the order')} files={files} onPreview={setOpen} onRemove={id => setFiles(files.filter(file => file.id !== id))} />
      <Records.ImageViewer title={t('مرفقات الطلب', 'Files of the order')} open={open} onOpen={setOpen} images={[{ id: 'chair', src: pictures.chairFront, text: t('الكرسي من الأمام', 'The chair from the front') }]} />
    </>
  );
};

export const KeyValueList: Sample = ({ t }) => <Content.KeyValueList items={[{ label: t('الاسم', 'Name'), value: t('شركة النور للتجارة', 'Al Noor Trading') }, { label: t('الهاتف', 'Phone'), value: '+966 11 234 5678', ltr: true }, { label: t('الرقم الضريبي', 'Tax number') }]} />;

export const ItemList: Sample = ({ t }) => <Content.ItemList label={t('المنتجات', 'Products')} current="2" items={[{ id: '1', media: <L.Icon name="box" />, title: t('كرسي مكتب', 'Office chair'), href: '#chair', text: 'FU-1007', value: 2 }, { id: '2', media: <L.Icon name="box" />, title: t('مكتب خشبي', 'Wooden desk'), href: '#desk', text: 'FU-1010', value: 1 }]} />;

export const Avatar: Sample = ({ t }) => <div className="lib-row"><Content.Avatar name={t('سارة أحمد', 'Sara Ahmed')} alone /><Content.Avatar name="Blue Harbor" size="lg" alone /></div>;

export const Person: Sample = ({ t }) => (
  <div className="lib-row">
    <Content.Person name={t('سارة أحمد', 'Sara Ahmed')} detail={t('مبيعات', 'Sales')} href="#sara" />
    <Content.Person name={t('عمر حسن', 'Omar Hassan')} gone />
  </div>
);

export const ActivityFeed: Sample = ({ t }) => (
  <Content.ActivityFeed
    byDay
    entries={[
      { id: '1', time: '2026-12-22T11:55:00Z', actor: t('سارة أحمد', 'Sara Ahmed'), text: t('غيّرت سارة أحمد حالة الطلب', 'Sara Ahmed changed the status of the order') },
      { id: '2', time: '2026-12-21T08:00:00Z', icon: 'refresh', text: t('حُدّث السعر من النظام', 'The price was updated by the system') },
    ]}
  />
);

export const StatusTracker: Sample = ({ t }) => (
  <Content.StatusTracker
    label={t('سير الطلب', 'Progress of the order')}
    steps={[
      { id: 'new', label: t('تم الطلب', 'Ordered'), state: 'done' },
      { id: 'ship', label: t('الشحن', 'Shipped'), state: 'late' },
      { id: 'end', label: t('التسليم', 'Delivered'), state: 'todo' },
    ]}
  />
);

export const Accordion: Sample = ({ t }) => <Content.Accordion single items={[{ id: 'back', title: t('سياسة الإرجاع', 'Return policy'), open: true, content: t('يمكن الإرجاع خلال 14 يومًا.', 'Returns are possible for 14 days.') }, { id: 'pay', title: t('طرق الدفع', 'Payment methods'), content: t('تحويل بنكي أو بطاقة.', 'Bank transfer or card.') }]} />;

export const InPageNav: Sample = ({ t }) => (
  <div className="lz-tabs-beside">
    <Content.InPageNav label={t('أقسام الصفحة', 'Sections of the page')} items={[{ id: 'store', title: t('المتجر', 'Store'), items: [{ id: 'hours', title: t('مواعيد العمل', 'Opening hours') }] }, { id: 'tax', title: t('الضريبة', 'Tax') }]} />
    <div>
      <h2 id="store">{t('المتجر', 'Store')}</h2>
      <p>{t('الاسم والشعار والعنوان.', 'Name, logo and address.')}</p>
      <h3 id="hours">{t('مواعيد العمل', 'Opening hours')}</h3>
      <p>{t('من الأحد إلى الخميس.', 'From Sunday to Thursday.')}</p>
      <h2 id="tax">{t('الضريبة', 'Tax')}</h2>
      <p>{t('تُضاف إلى السعر عند الدفع.', 'Added to the price at payment.')}</p>
    </div>
  </div>
);

/* ---------- changed values ---------- */
export const ValueChange: Sample = ({ t }) => (
  <>
    <p><L.ValueChange before={t('مسودة', 'Draft')} after={t('متاح', 'On sale')} /></p>
    <p><L.ValueChange before={null} after={125} type="number" /></p>
    <p><L.ValueChange before={t('ملاحظة قديمة', 'An old note')} after="" /></p>
  </>
);

/* ---------- charts and figures ---------- */
export const KpiTile: Sample = ({ t }) => {
  const reader = L.useReader();
  return (
    <div className="lz-kpis">
      <Charts.KpiTile label={t('المبيعات', 'Sales')} value={formatMoney(125_000, 'SAR', reader)} change={0.12} note={t('عن الشهر السابق', 'against last month')} trend={[3, 5, 4, 7, 8]} href="#orders" action={t('عرض الطلبات', 'View orders')} />
      <Charts.KpiTile label={t('تكلفة الشحن', 'Shipping cost')} value={formatMoney(8400, 'SAR', reader)} change={-0.08} better="down" />
    </div>
  );
};

export const LineChart: Sample = ({ t }) => <Charts.LineChart title={t('الطلبات', 'Orders')} summary={t('ارتفعت الطلبات.', 'Orders went up.')} axis={t('اليوم', 'Day')} categories={['2026-12-18', '2026-12-19', '2026-12-20', '2026-12-21', '2026-12-22']} series={[{ id: 'now', name: t('هذا الأسبوع', 'This week'), values: [42, 51, null, 58, 72] }, { id: 'before', name: t('الأسبوع السابق', 'Last week'), values: [38, 40, 45, 44, 50] }]} />;

export const ColumnChart: Sample = ({ t }) => <Charts.ColumnChart stacked title={t('المبيعات حسب الفرع', 'Sales by branch')} summary={t('الرياض هي الأعلى.', 'Riyadh is the highest.')} axis={t('الفرع', 'Branch')} categories={[t('الرياض', 'Riyadh'), t('جدة', 'Jeddah'), t('الدمام', 'Dammam')]} series={[{ id: 'desks', name: t('مكاتب', 'Desks'), values: [120, 90, 60] }, { id: 'chairs', name: t('كراسي', 'Chairs'), values: [80, 70, 45] }]} target={{ value: 150, text: t('الهدف', 'Goal') }} />;

export const BarChart: Sample = ({ t }) => {
  const [opened, setOpened] = useState('');
  const reasons = [t('المنتج غير مطابق للوصف', 'Not as described'), t('وصل متأخرًا عن الموعد', 'Arrived later than promised'), t('تغليف تالف', 'Damaged packaging'), t('غيّر العميل رأيه', 'The customer changed their mind')];
  return (
    <>
      <Charts.BarChart title={t('المرتجعات حسب السبب', 'Returns by reason')} summary={t('أكثرها لأن المنتج غير مطابق للوصف.', 'Most are not as described.')} axis={t('السبب', 'Reason')} categories={reasons} series={[{ id: 'online', name: t('المتجر', 'Online'), values: [42, 31, 18, 9] }, { id: 'shops', name: t('الفروع', 'Shops'), values: [16, 4, 7, 12] }]} onSelect={place => setOpened(reasons[place]!)} />
      <output>{opened}</output>
    </>
  );
};

export const ChartLegend: Sample = ({ t }) => {
  const [hidden, setHidden] = useState('');
  return <Charts.ChartLegend kind="line" onToggle={id => setHidden(hidden === id ? '' : id)} items={[{ id: 'now', name: t('هذا العام', 'This year'), hidden: hidden === 'now' }, { id: 'before', name: t('العام السابق', 'Last year'), hidden: hidden === 'before' }]} />;
};

export const Sparkline: Sample = () => <p><bdi className="lz-num">125</bdi> <Charts.Sparkline values={[3, 5, 4, 7, 8]} /> <Charts.Sparkline type="columns" values={[3, 5, 4, 7, 8]} /></p>;

export const Meter: Sample = ({ t }) => (
  <div className="lib-form">
    <Charts.Meter label={t('مساحة الملفات', 'File storage')} value={45} max={100} limits={{ near: 80, past: 95 }} />
    <Charts.Meter label={t('المستخدمون', 'Users')} value={84} max={100} limits={{ near: 80, past: 95 }} />
    <Charts.Meter label={t('المخزون', 'Stock')} value={3} max={60} limits={{ near: 10, past: 5 }} />
  </div>
);

export const RankedList: Sample = ({ t }) => <Charts.RankedList label={t('الأكثر مبيعًا', 'Best sellers')} items={[{ id: '1', label: t('كرسي مكتب', 'Office chair'), value: 125, href: '#chair' }, { id: '2', label: t('مكتب خشبي', 'Wooden desk'), value: 61 }, { id: '3', label: t('مصباح', 'Lamp'), value: 0 }]} />;

/* ---------- advanced fields ---------- */
export const PhoneInput: Sample = ({ t }) => {
  const [phone, setPhone] = useState<string | null>('+966112345678');
  return <L.Field group label={t('هاتف العميل', 'Phone of the customer')}><Advanced.PhoneInput value={phone} onChange={setPhone} /></L.Field>;
};

export const MaskedInput: Sample = ({ t }) => {
  const [id, setId] = useState('10');
  return <L.Field label={t('رقم الهوية', 'National number')}><Advanced.MaskedInput mask="# ### ### ###" value={id} onChange={setId} /></L.Field>;
};

export const ColorInput: Sample = ({ t }) => {
  const [color, setColor] = useState<string | null>('#138296');
  return (
    <L.Field label={t('لون التصنيف', 'Color of the category')}>
      <Advanced.ColorInput value={color} onChange={setColor} presets={[{ value: '#138296', text: t('أزرق مخضر', 'Teal') }, { value: '#8f520a', text: t('بني', 'Brown') }, { value: '#ffda6a', text: t('أصفر', 'Yellow') }]} />
    </L.Field>
  );
};

export const Slider: Sample = ({ t }) => {
  const [discount, setDiscount] = useState(15);
  return <L.Field label={t('نسبة الخصم', 'Discount')}><Advanced.Slider value={discount} onChange={setDiscount} max={50} unit="%" /></L.Field>;
};

export const RangeSlider: Sample = ({ t }) => {
  const [price, setPrice] = useState<[number, number]>([200, 750]);
  return <L.Field group label={t('السعر', 'Price')}><Advanced.RangeSlider value={price} onChange={setPrice} max={1000} step={50} /></L.Field>;
};

export const IconPicker: Sample = ({ t }) => {
  const [icon, setIcon] = useState<IconName | null>('box');
  return <L.Field label={t('أيقونة التصنيف', 'Icon of the category')}><Advanced.IconPicker value={icon} onChange={setIcon} /></L.Field>;
};

export const TagInput: Sample = ({ t }) => {
  const [tags, setTags] = useState([t('مكاتب', 'Desks')]);
  return <L.Field label={t('وسوم المنتج', 'Tags of the product')}><Advanced.TagInput value={tags} onChange={setTags} suggestions={[t('كراسي', 'Chairs'), t('إضاءة', 'Lighting')]} /></L.Field>;
};

export const MultiDatePicker: Sample = ({ t }) => {
  const [days, setDays] = useState(['2026-12-25', '2026-12-31']);
  return <L.Field label={t('أيام العطلة', 'Days off')}><Advanced.MultiDatePicker value={days} onChange={setDays} /></L.Field>;
};

export const MonthPicker: Sample = ({ t }) => {
  const [month, setMonth] = useState<string | null>('2026-12');
  return <L.Field label={t('شهر التقرير', 'Month of the report')}><Advanced.MonthPicker value={month} onChange={setMonth} /></L.Field>;
};

export const InlineEdit: Sample = ({ t }) => {
  const [name, setName] = useState(t('عملاء الرياض', 'Customers in Riyadh'));
  return <Advanced.InlineEdit label={t('اسم القائمة', 'Name of the list')} value={name} onSave={setName} />;
};

/* ---------- advanced choices ---------- */
export const TreeSelect: Sample = ({ t }) => {
  const [value, setValue] = useState<string | null>('mesh');
  const items = [{ value: 'office', text: t('أثاث المكتب', 'Office furniture'), items: [{ value: 'chairs', text: t('كراسي', 'Chairs'), items: [{ value: 'mesh', text: t('ظهر شبكي', 'Mesh back') }] }, { value: 'desks', text: t('مكاتب', 'Desks') }] }, { value: 'light', text: t('إضاءة', 'Lighting') }];
  return <L.Field label={t('التصنيف', 'Category')}><Choices.TreeSelect items={items} value={value} onChange={setValue} /></L.Field>;
};

export const TreeMultiSelect: Sample = ({ t }) => {
  const [value, setValue] = useState(['mesh']);
  const items = [{ value: 'chairs', text: t('كراسي', 'Chairs'), items: [{ value: 'mesh', text: t('ظهر شبكي', 'Mesh back') }, { value: 'leather', text: t('جلد', 'Leather') }] }, { value: 'desks', text: t('مكاتب', 'Desks') }];
  return <L.Field label={t('يظهر في', 'Shown in')}><Choices.TreeMultiSelect items={items} value={value} onChange={setValue} /></L.Field>;
};

export const TransferList: Sample = ({ t }) => {
  const [value, setValue] = useState(['read']);
  const items = [{ value: 'read', text: t('عرض الطلبات', 'See orders') }, { value: 'write', text: t('تعديل الطلبات', 'Change orders') }, { value: 'audit', text: t('سجل التدقيق', 'Audit log') }];
  return <L.Field group label={t('صلاحيات الدور', 'Rights of the role')}><Choices.TransferList items={items} value={value} onChange={setValue} /></L.Field>;
};

export const FilterBuilder: Sample = ({ t }) => {
  const [filter, setFilter] = useState<Choices.FilterGroup>({ match: 'all', rules: [{ field: 'Total', operator: 'more', value: 500 }] });
  const fields: Choices.FilterField[] = [{ name: 'CustomerName', text: t('العميل', 'Customer'), type: 'text' }, { name: 'Total', text: t('الإجمالي', 'Total'), type: 'number' }, { name: 'OrderDate', text: t('التاريخ', 'Date'), type: 'date' }];
  return (
    <>
      <Choices.FilterBuilder fields={fields} value={filter} onChange={setFilter} />
      {/* For the server: request.Criteria */}
      <p><code className="lz-ltr">{Choices.isFilterComplete(filter) ? JSON.stringify(Choices.toCriteria(filter, fields)) : '...'}</code></p>
    </>
  );
};

/* ---------- formatted text ---------- */
export const RichTextEditor: Sample = ({ t }) => {
  const [text, setText] = useState(t('<p>ظهر <strong>شبكي</strong> وارتفاع قابل للتعديل.</p><p>Weight 12 kg</p>', '<p>A <strong>mesh</strong> back and an adjustable height.</p><p>الوزن 12 كجم</p>'));
  return <L.Field label={t('وصف المنتج', 'Description of the product')}><Rich.RichTextEditor value={text} onChange={setText} /></L.Field>;
};

/* ---------- event calendar ---------- */
export const EventCalendar: Sample = ({ t }) => {
  const [view, setView] = useState<Events.CalendarView>('month');
  const [date, setDate] = useState('2026-12-22');
  const events = [
    { id: '1', title: t('تسليم الطلب 1042', 'Deliver order 1042'), start: '2026-12-22T09:00:00Z', end: '2026-12-22T10:30:00Z', tone: 'info' as const },
    { id: '2', title: t('جرد المخزن', 'Count the stock'), start: '2026-12-27', end: '2026-12-28', tone: 'warning' as const },
  ];
  return <Events.EventCalendar label={t('التسليم', 'Deliveries')} events={events} view={view} onViewChange={setView} date={date} onDateChange={setDate} />;
};

/* ---------- advanced charts ---------- */
export const DonutChart: Sample = ({ t }) => <Figures.DonutChart label={t('الطلبات حسب الحالة', 'Orders by status')} parts={[{ id: 'done', name: t('مكتمل', 'Completed'), value: 640 }, { id: 'sent', name: t('مشحون', 'Shipped'), value: 210 }, { id: 'new', name: t('جديد', 'New'), value: 150 }]} />;

export const ShareBar: Sample = ({ t }) => <Figures.ShareBar label={t('المبيعات حسب القناة', 'Sales by channel')} parts={[{ id: 'web', name: t('الموقع', 'Website'), value: 62 }, { id: 'store', name: t('المتجر', 'Store'), value: 28 }, { id: 'phone', name: t('الهاتف', 'Phone'), value: 10 }]} />;

export const GaugeChart: Sample = ({ t }) => <Figures.GaugeChart label={t('امتلاء المخزن', 'Warehouse space used')} value={84} max={100} limits={{ near: 80, past: 95 }} />;

export const FunnelChart: Sample = ({ t }) => <Figures.FunnelChart label={t('من الزيارة إلى الطلب', 'From visit to order')} steps={[{ id: 'visit', name: t('زيارة', 'Visits'), value: 12_000 }, { id: 'cart', name: t('سلة', 'Carts'), value: 3000 }, { id: 'order', name: t('طلب', 'Orders'), value: 1800 }]} />;

export const StatusHistory: Sample = ({ t }) => <Figures.StatusHistory label={t('النسخ الاحتياطي', 'Backup')} runs={[{ id: '1', tone: 'success', text: '20/12/2026' }, { id: '2', tone: 'warning', text: t('21/12/2026، ملفان ناقصان', '21/12/2026, 2 files missing') }, { id: '3', tone: 'danger', text: '22/12/2026' }, { id: '4', tone: 'success', text: '23/12/2026' }]} />;

/* ---------- advanced records ---------- */
export const TreeView: Sample = ({ t }) => {
  const [chosen, setChosen] = useState<string | null>('chairs');
  return <Records.TreeView label={t('التصنيفات', 'Categories')} selected={chosen} onSelect={setChosen} nodes={[{ id: 'furniture', text: t('أثاث', 'Furniture'), nodes: [{ id: 'chairs', text: t('كراسي', 'Chairs'), note: '40' }, { id: 'desks', text: t('مكاتب', 'Desks'), note: '12' }] }, { id: 'lamps', text: t('إضاءة', 'Lamps'), note: '7' }]} />;
};

export const CommentThread: Sample = ({ t }) => {
  const [comments, setComments] = useState([{ id: '1', author: { name: 'Mona Ali' }, at: '2026-12-20T09:00:00Z', text: t('هل وصلت الشحنة؟', 'Has the shipment arrived?') }]);
  return <Records.CommentThread comments={comments} people={[{ id: 'mona', name: 'Mona Ali' }]} onAdd={async ({ text }) => setComments([...comments, { id: String(comments.length + 1), author: { name: 'Sami Omar' }, at: '2026-12-20T10:00:00Z', text }])} />;
};

export const HoverCard: Sample = ({ t }) => <p>{t('طلب للعميل', 'Order for')} <Records.HoverCard href="#customer" load={async () => t('12 طلبًا هذا العام', '12 orders this year')}>Mona Ali</Records.HoverCard></p>;

export const ImageViewer: Sample = ({ t }) => {
  const [open, setOpen] = useState<string | null>(null);
  return (
    <>
      <L.Button onClick={() => setOpen('front')}>{t('عرض الصور', 'Show the images')}</L.Button>
      <Records.ImageViewer title={t('كرسي مكتب', 'Office chair')} open={open} onOpen={setOpen} images={[{ id: 'front', src: pictures.chairFront, text: t('الكرسي من الأمام', 'The chair from the front') }, { id: 'side', src: pictures.chairSide, text: t('الكرسي من الجانب', 'The chair from the side') }, { id: 'back', src: pictures.chairBack, text: t('الكرسي من الخلف', 'The chair from the back') }]} />
    </>
  );
};

export const SessionNotice: Sample = ({ t }) => {
  const [endsAt, setEndsAt] = useState('2099-01-01T00:00:00Z');
  return (
    <>
      <L.Button onClick={() => setEndsAt(new Date(Date.now() + 90_000).toISOString())}>{t('اقتراب انتهاء الجلسة', 'Let the session end soon')}</L.Button>
      <Records.SessionNotice endsAt={endsAt} onStay={async () => setEndsAt('2099-01-01T00:00:00Z')} onLeave={() => setEndsAt('2099-01-01T00:00:00Z')} signInHref="#sign-in" />
    </>
  );
};

/* ---------- image manager ---------- */
export const ImageManager: Sample = ({ t }) => {
  const [images, setImages] = useState([{ id: 'front', url: pictures.chairFront, name: 'front.jpg', size: 240_000, width: 1200, height: 900 }, { id: 'side', url: pictures.chairSide, name: 'side.jpg', size: 310_000, width: 1200, height: 900 }, { id: 'back', url: pictures.chairBack, name: 'back.jpg', size: 280_000, width: 1200, height: 900 }]);
  return (
    <Images.ImageManager
      label={t('صور المنتج', 'Images of the product')}
      images={images}
      maxSize={5_242_880}
      maxImages={8}
      onAdd={async file => {
        await wait(600);
        setImages(now => [...now, { id: String(now.length + 1), url: URL.createObjectURL(file), name: file.name, size: file.size, width: 0, height: 0 }]);
      }}
      onMove={async ids => setImages(now => now.toSorted((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id)))}
      onRemove={async ids => setImages(now => now.filter(image => !ids.includes(image.id)))}
    />
  );
};

/* ---------- grid tools ---------- */
export const QueryBar: Sample = ({ t }) => {
  const fields: Grids.GridField[] = [
    { id: 'status', title: t('الحالة', 'Status'), kind: 'choice', options: [{ value: 'new', text: t('جديد', 'New') }, { value: 'done', text: t('مكتمل', 'Done') }] },
    { id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' },
  ];
  const [query, setQuery] = useState(t('الإجمالي>100', 'Total>100'));
  return <Grids.QueryBar fields={fields} value={query} onChange={setQuery} />;
};

export const ColumnFilter: Sample = ({ t }) => {
  const [filter, setFilter] = useState<Grids.GridFilter | null>(null);
  return <Grids.ColumnFilter field={{ id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' }} value={filter} onChange={setFilter} />;
};

export const SavedViews: Sample = ({ t }) => {
  const [views, setViews] = useState<Grids.SavedView[]>([{ id: 'today', name: t('طلبات اليوم', 'Orders of today') }]);
  const [current, setCurrent] = useState<string | null>('today');
  return (
    <Grids.SavedViews
      views={views}
      current={current}
      changed
      onOpen={setCurrent}
      onCreate={async view => {
        setViews([...views, { ...view, id: view.name }]);
        setCurrent(view.name);
      }}
      onSave={async () => {}}
      onRename={async (id, change) => setViews(views.map(view => (view.id === id ? { ...view, ...change } : view)))}
      onRemove={async id => setViews(views.filter(view => view.id !== id))}
    />
  );
};

export const GroupingBar: Sample = ({ t }) => {
  const [groups, setGroups] = useState<string[]>(['status']);
  return <Grids.GroupingBar columns={[{ id: 'status', title: t('الحالة', 'Status') }, { id: 'payment', title: t('الدفع', 'Payment') }]} value={groups} onChange={setGroups} canDrop={false} />;
};

/* ---------- import and summary ---------- */
export const ImportDialog: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <L.Button icon="upload" onClick={() => setOpen(true)}>{t('استيراد منتجات', 'Import products')}</L.Button>
      <Imports.ImportDialog
        open={isOpen}
        title={t('استيراد منتجات', 'Import products')}
        fields={[{ id: 'name', title: t('اسم المنتج', 'Product name'), required: true }, { id: 'price', title: t('السعر', 'Price') }]}
        onRead={async () => {
          await wait(400);
          return { token: 'file-1', columns: [t('اسم المنتج', 'Product name'), t('السعر', 'Price')], sample: [[t('كرسي', 'Chair'), '1250']], rows: 3 };
        }}
        onRun={async () => {
          await wait(400);
          return { added: 2, updated: 0, failed: 1, problems: [{ row: 3, field: 'price', message: t('السعر ليس رقمًا', 'The price is not a number') }] };
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
};

export const PivotTable: Sample = ({ t }) => {
  const [layout, setLayout] = useState<Pivots.PivotLayout>({ rows: ['status'], column: 'payment', measure: 'total' });
  return (
    <Pivots.PivotTable
      label={t('ملخص الطلبات', 'Summary of orders')}
      records={[{ status: 'new', payment: 'cash', total: 1250.5 }, { status: 'new', payment: 'card', total: 90 }, { status: 'done', payment: 'cash', total: 410 }]}
      fields={[
        { id: 'status', title: t('الحالة', 'Status'), kind: 'group', options: [{ value: 'new', text: t('جديد', 'New') }, { value: 'done', text: t('مكتمل', 'Done') }] },
        { id: 'payment', title: t('الدفع', 'Payment'), kind: 'group', options: [{ value: 'cash', text: t('نقدًا', 'Cash') }, { value: 'card', text: t('بطاقة', 'Card') }] },
        { id: 'total', title: t('الإجمالي', 'Total'), kind: 'number' },
      ]}
      value={layout}
      onChange={setLayout}
      onOpen={found => L.showToast(`${t('السجلات', 'Records')}: ${found.length}`)}
    />
  );
};

export const RecordPicker: Sample = ({ t }) => {
  const [open, setOpen] = useState(false);
  const [names, setNames] = useState<string[]>([]);
  const people = [{ id: '1', name: t('سارة أحمد', 'Sara Ahmed'), city: t('الرياض', 'Riyadh') }, { id: '2', name: t('خالد يوسف', 'Khaled Yousef'), city: t('جدة', 'Jeddah') }, { id: '3', name: t('منى علي', 'Mona Ali'), city: t('الدمام', 'Dammam') }];
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('اختيار أشخاص', 'Choose people')}</L.Button>
      <p>{names.join(t('، ', ', '))}</p>
      <Pickers.RecordPicker<(typeof people)[number]>
        open={open}
        title={t('اختيار أشخاص', 'Choose people')}
        columns={[{ id: 'name', title: t('الاسم', 'Name'), show: person => person.name }, { id: 'city', title: t('المدينة', 'City'), show: person => person.city }]}
        onLoad={({ search, skip, take }) => {
          const found = people.filter(person => person.name.includes(search));
          return Promise.resolve({ records: found.slice(skip, skip + take), total: found.length });
        }}
        keyOf={person => person.id}
        nameOf={person => person.name}
        blocked={person => (person.id === '3' ? t('في هذا الدور من قبل', 'Already in this role') : undefined)}
        onChoose={chosen => {
          setNames(chosen.map(person => person.name));
          setOpen(false);
        }}
        onClose={() => setOpen(false)}
      />
    </>
  );
};
