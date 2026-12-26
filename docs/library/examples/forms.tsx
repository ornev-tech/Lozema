/** @jsxImportSource react */
import { Button, ErrorSummary, Field, FormSection, NumberInput, PageHeader, SaveBar, Select, SettingRow, Switch, Tabs, TextInput, Toasts, TranslationFields, Wizard, type FormError } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const wait = (ms: number) => new Promise(done => setTimeout(done, ms));

interface Product {
  names: Record<string, string>;
  code: string;
  weight: number | null;
  note: string;
}

function ProductForm({ t }: { t: Words }) {
  const [saved, setSaved] = useState<Product>({ names: { ar: 'كرسي مكتب', en: '' }, code: '', weight: 12, note: '' });
  const [now, setNow] = useState(saved);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setSaving] = useState(false);
  const [tab, setTab] = useState('general');
  const change = (part: Partial<Product>) => setNow({ ...now, ...part });
  const errorOf = (id: string) => errors.find(error => error.fieldId === id)?.message;
  const save = async () => {
    const found: FormError[] = [];
    if (!now.names['ar']) found.push({ fieldId: 'name-ar', message: t('اكتب الاسم بالعربية', 'Enter the Arabic name') });
    if (!now.code) found.push({ fieldId: 'code', message: t('اكتب رمز المنتج', 'Enter the product code') });
    if (!found.length) {
      setSaving(true);
      await wait(400);
      setSaving(false);
      /* The server knows more than the browser. */
      if (now.code === 'A-1') found.push({ fieldId: 'code', message: t('الرمز A-1 مستخدم في منتج آخر', 'The code A-1 belongs to another product') });
    }
    if (now.note === 'x') found.push({ fieldId: 'note', message: t('الملاحظة قصيرة جدًا', 'The note is too short') });
    setErrors(found);
    if (found.length) setAttempt(attempt + 1);
    else setSaved(now);
  };
  return (
    <>
      <ErrorSummary errors={errors} attempt={attempt} />
      <Tabs
        label={t('أجزاء المنتج', 'Parts of the product')}
        selected={tab}
        onSelect={setTab}
        items={[
          {
            id: 'general',
            label: t('عام', 'General'),
            errors: errors.filter(error => error.fieldId !== 'note').length || undefined,
            content: (
              <>
                <FormSection title={t('البيانات الأساسية', 'Main details')} description={t('تظهر للعميل في المتجر.', 'Customers see them in the store.')}>
                  <TranslationFields id="name" label={t('الاسم', 'Name')} languages={[{ id: 'ar', name: 'العربية', required: true }, { id: 'en', name: 'English' }]} values={now.names} errors={{ ar: errorOf('name-ar') }} onChange={(language, value) => change({ names: { ...now.names, [language]: value } })} />
                </FormSection>
                <FormSection title={t('الشحن', 'Shipping')} collapsible defaultOpen={false}>
                  <Field id="code" label={t('رمز المنتج', 'Product code')} error={errorOf('code')} required>
                    <TextInput value={now.code} onChange={code => change({ code })} />
                  </Field>
                  <Field label={t('الوزن', 'Weight')}>
                    <NumberInput value={now.weight} onChange={weight => change({ weight })} unit={t('كجم', 'kg')} />
                  </Field>
                </FormSection>
              </>
            ),
          },
          { id: 'notes', label: t('ملاحظات', 'Notes'), errors: errorOf('note') ? 1 : undefined, content: <Field id="note" label={t('ملاحظة', 'Note')} error={errorOf('note')}><TextInput value={now.note} onChange={note => change({ note })} /></Field> },
        ]}
      />
      <SaveBar dirty={now !== saved} saving={isSaving} onSave={() => void save()} onDiscard={() => { setNow(saved); setErrors([]); }} />
    </>
  );
}

export const form: Example = t => (
  <>
    <PageHeader title={t('كرسي مكتب', 'Office chair')} crumbs={[{ text: t('المنتجات', 'Products'), href: '?page=products' }]} actions={<Button data-lz-back="/">{t('إغلاق', 'Close')}</Button>} />
    <ProductForm t={t} />
    <Toasts />
  </>
);

function Settings({ t }: { t: Words }) {
  const [time, setTime] = useState<number | null>(45);
  const [mail, setMail] = useState(true);
  return (
    <FormSection title={t('الأمان', 'Security')}>
      <SettingRow label={t('مهلة الجلسة', 'Session timeout')} hint={t('يخرج المستخدم بعد هذه المدة بلا نشاط.', 'People are signed out after this time without activity.')} defaultText={time === 30 ? undefined : t('30 دقيقة', '30 minutes')} onReset={() => setTime(30)}>
        <NumberInput value={time} onChange={setTime} min={5} max={480} unit={t('دقيقة', 'minutes')} />
      </SettingRow>
      <SettingRow label={t('رسالة عند كل دخول جديد', 'A message for each new sign-in')}>
        <Switch checked={mail} onChange={setMail} />
      </SettingRow>
      <SettingRow label={t('قوة كلمة المرور', 'Strength of passwords')} locked={t('يحددها مدير النظام', 'Set by the administrator of the system')}>
        <Select disabled value="high" onChange={() => {}} items={[{ value: 'high', text: t('قوية', 'Strong') }]} />
      </SettingRow>
    </FormSection>
  );
}
export const settingRows: Example = t => (
  <>
    <PageHeader title={t('الإعدادات', 'Settings')} />
    <Settings t={t} />
  </>
);

function Import({ t }: { t: Words }) {
  const [current, setCurrent] = useState(1);
  const [name, setName] = useState(t('أسعار الشتاء', 'Winter prices'));
  const [count, setCount] = useState<number | null>(null);
  const [isWrong, setWrong] = useState(false);
  const [isDone, setDone] = useState(false);
  if (isDone) return <output>{t('بدأ الاستيراد', 'The import has started')}</output>;
  return (
    <Wizard
      label={t('استيراد الأسعار', 'Import prices')}
      current={current}
      onStep={setCurrent}
      onNext={index => {
        const bad = index === 1 && count === null;
        setWrong(bad);
        return !bad;
      }}
      onFinish={() => setDone(true)}
      finishText={t('بدء الاستيراد', 'Start the import')}
      steps={[
        { id: 'file', title: t('الملف', 'File'), content: <Field label={t('اسم القائمة', 'Name of the list')}><TextInput value={name} onChange={setName} /></Field> },
        { id: 'columns', title: t('الأعمدة', 'Columns'), hasError: isWrong, content: <Field label={t('عمود السعر', 'Price column')} error={isWrong ? t('اختر رقم العمود', 'Enter the number of the column') : undefined} required><NumberInput value={count} onChange={setCount} /></Field> },
        { id: 'notes', title: t('إشعارات', 'Notices'), canSkip: true, content: <p>{t('تصلك رسالة عند الانتهاء.', 'You get a message when it is done.')}</p> },
        { id: 'check', title: t('المراجعة', 'Review'), content: <p>{name}</p> },
      ]}
    />
  );
}
export const wizard: Example = t => (
  <>
    <PageHeader title={t('استيراد الأسعار', 'Import prices')} />
    <Import t={t} />
  </>
);
