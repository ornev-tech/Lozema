/** @jsxImportSource react */
import { Checkbox, CheckboxGroup, Combobox, Field, MultiSelect, RadioGroup, Select, Switch, type ComboItem } from '@lozema/react';
import { useEffect, useRef, useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];

const wait = (ms: number, signal?: AbortSignal) =>
  new Promise<void>((done, stop) => {
    signal?.addEventListener('abort', stop);
    setTimeout(done, ms);
  });

function Checks({ t }: { t: Words }) {
  const [active, setActive] = useState(true);
  const [days, setDays] = useState<string[]>(['sun', 'mon']);
  const [kind, setKind] = useState<string | null>('company');
  const [scope, setScope] = useState<string | null>('page');
  const [notices, setNotices] = useState(false);
  const [status, setStatus] = useState<string | null>(null);
  const kinds = [
    { value: 'person', text: t('فرد', 'Person') },
    { value: 'company', text: t('شركة', 'Company') },
    { value: 'agent', text: t('وكيل', 'Agent'), disabled: true },
    { value: 'state', text: t('جهة حكومية', 'Public body') },
  ];
  return (
    <>
      <h1>{t('الاختيار', 'Choices')}</h1>
      <Part title={t('مربعات الاختيار', 'Check boxes')} wide>
        <div className="lib-form">
          <div>
            <Checkbox label={t('نشط', 'Active')} hint={t('يظهر في المتجر.', 'Shown in the store.')} checked={active} onChange={setActive} />
            <br />
            <Checkbox label={t('مؤرشف', 'Archived')} checked disabled onChange={() => {}} />
          </div>
          <Field label={t('أيام العمل', 'Working days')} group>
            <CheckboxGroup
              selectAll
              value={days}
              onChange={setDays}
              items={[
                { value: 'sun', text: t('الأحد', 'Sunday') },
                { value: 'mon', text: t('الاثنين', 'Monday') },
                { value: 'tue', text: t('الثلاثاء', 'Tuesday') },
                { value: 'fri', text: t('الجمعة', 'Friday'), disabled: true },
              ]}
            />
          </Field>
          <Field label={t('شروط الشحن', 'Shipping terms')} group error={t('وافق على الشروط.', 'Accept the terms.')}>
            <CheckboxGroup value={[]} onChange={() => {}} items={[{ value: 'terms', text: t('أوافق على الشروط', 'I accept the terms') }]} />
          </Field>
        </div>
      </Part>
      <Part title={t('خيار واحد', 'One choice')} wide>
        <div className="lib-form">
          <Field label={t('نوع العميل', 'Customer type')} group>
            <RadioGroup row value={kind} onChange={setKind} items={kinds} />
          </Field>
          <Field label={t('الحالة', 'Status')}>
            <Select
              value={status}
              onChange={setStatus}
              placeholder={t('كل الحالات', 'All statuses')}
              items={[
                { value: 'new', text: t('جديد', 'New') },
                { value: 'sent', text: t('شُحن', 'Shipped') },
                { value: 'long', text: t('في انتظار موافقة مدير المخزن الرئيسي على صرف الكمية المطلوبة كاملة', 'Waiting for the main store manager to release the whole quantity') },
              ]}
            />
          </Field>
        </div>
        <p className="lz-muted" data-test="choices">
          {JSON.stringify([days, kind, scope, status])}
        </p>
      </Part>
      <Part title={t('بطاقات الاختيار', 'Cards')} wide>
        <Field label={t('نطاق التصدير', 'Export range')} group>
          <RadioGroup
            cards
            value={scope}
            onChange={setScope}
            items={[
              { value: 'page', text: t('هذه الصفحة', 'This page'), hint: t('25 طلبًا', '25 orders'), icon: 'file' },
              { value: 'all', text: t('كل النتائج', 'All results'), hint: t('1,204 طلبات', '1,204 orders'), icon: 'box' },
            ]}
          />
        </Field>
      </Part>
      <Part title={t('المفاتيح', 'Switches')} wide>
        <div className="lib-form">
          <Switch
            label={t('الإشعارات', 'Notices')}
            hint={t('رسالة عند كل طلب جديد.', 'A message for every new order.')}
            checked={notices}
            onChange={async next => {
              await wait(150);
              setNotices(next);
            }}
          />
          <Switch
            label={t('النسخ الاحتياطي', 'Backup')}
            checked
            onChange={async () => {
              await wait(150);
              throw new Error(t('لا تملك صلاحية إيقاف النسخ.', 'You may not turn off the backup.'));
            }}
          />
          <Switch label={t('الوضع التجريبي', 'Test mode')} checked disabled onChange={() => {}} />
        </div>
      </Part>
    </>
  );
}

const customers = (t: Words): ComboItem[] => [
  { value: 'c1', text: t('أحمد سعيد', 'Ahmed Saeed'), other: t('Ahmed Saeed', 'أحمد سعيد'), detail: 'C-1001' },
  { value: 'c2', text: t('مدرسة النور', 'Al Noor School'), other: t('Al Noor School', 'مدرسة النور'), detail: 'C-1002' },
  { value: 'c3', text: t('على الطريق للنقل', 'On The Road Transport'), other: t('On The Road Transport', 'على الطريق للنقل'), detail: 'C-1003' },
  { value: 'c4', text: t('شركة الأفق', 'Horizon Company'), detail: 'C-1004', disabled: true },
  { value: 'c5', text: t('مؤسسة الرياض للتكييف', 'Riyadh Cooling'), detail: 'C-1005' },
];
const cities = (t: Words): ComboItem[] =>
  [['الرياض', 'Riyadh'], ['جدة', 'Jeddah'], ['مكة', 'Makkah'], ['المدينة', 'Madinah'], ['الدمام', 'Dammam'], ['أبها', 'Abha'], ['تبوك', 'Tabuk'], ['حائل', 'Hail']].map(([ar, en]) => ({ value: en!, text: t(ar!, en!), other: t(en!, ar!) }));

function Searching({ t, isOpen }: { t: Words; isOpen: boolean }) {
  const [customer, setCustomer] = useState<string | null>(isOpen ? 'c2' : null);
  const [list, setList] = useState(() => customers(t));
  const [towns, setTowns] = useState<string[]>(isOpen ? ['Riyadh', 'Jeddah', 'Makkah', 'Abha', 'Hail'] : ['Riyadh']);
  const [product, setProduct] = useState<string | null>('p7');
  const [townList] = useState(() => cities(t));
  const page = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (isOpen) page.current?.querySelector('input')?.click();
  }, [isOpen]);
  /* A service with 300 products. The word "fail" makes it fail. */
  const load = async (query: string, signal: AbortSignal) => {
    await wait(60, signal);
    if (query === 'fail') throw new Error('down');
    return Array.from({ length: 300 }, (_, i) => ({ value: `p${i + 1}`, text: `${t('منتج', 'Product')} ${i + 1}` })).filter(p => p.text.includes(query));
  };
  return (
    <>
      <h1>{t('البحث والاختيار', 'Search and choose')}</h1>
      <div className="lib-form" ref={page}>
        <Field label={t('العميل', 'Customer')} hint={t('بالاسم أو الرقم.', 'By name or number.')}>
          <Combobox
            clearable
            items={list}
            value={customer}
            onChange={setCustomer}
            create={{
              label: t('إضافة عميل', 'Add customer'),
              run: async typed => {
                await wait(50);
                const added = { value: 'c9', text: typed || t('عميل جديد', 'New customer') };
                setList([...list, added]);
                return added;
              },
            }}
          />
        </Field>
        <Field label={t('المدن', 'Cities')}>
          <MultiSelect items={townList} value={towns} onChange={setTowns} />
        </Field>
        <Field label={t('المنتج', 'Product')} required>
          <Combobox load={load} value={product} selected={product === 'p7' ? { value: 'p7', text: t('منتج 7', 'Product 7') } : null} onChange={setProduct} />
        </Field>
        <Field label={t('المندوب', 'Agent')}>
          <Combobox items={[]} value={null} onChange={() => {}} disabled placeholder={t('اختر المدينة أولًا', 'Choose the city first')} />
        </Field>
      </div>
      <p className="lz-muted" data-test="choices">
        {JSON.stringify([customer, towns, product])}
      </p>
    </>
  );
}

export const choices: Example = t => <Checks t={t} />;
export const searching: Example = t => <Searching t={t} isOpen={false} />;
export const searchingFull: Example = t => <Searching t={t} isOpen />;
