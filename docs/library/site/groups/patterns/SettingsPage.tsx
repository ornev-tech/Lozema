/** @jsxImportSource react */
import { Button, Callout, ErrorSummary, NumberInput, PageHeader, PasswordInput, SaveBar, Select, SettingRow, showToast, Switch, Tabs, TextInput, type FormError } from '@lozema/react';
import { useState } from 'react';
import { PageState, type PatternProps } from './PageState';
import { useNumber, wait } from './words';

const RETURN_DAYS = 14;
const defaults = { currency: 'SAR', returns: RETURN_DAYS as number | null, notify: true, sender: 'sales@example.com', key: null as string | null };

export function SettingsPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [saved, setSaved] = useState({ ...defaults, returns: 30 as number | null });
  const [form, setForm] = useState(saved);
  const [open, setOpen] = useState('store');
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setSaving] = useState(false);
  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);
  const change = (part: Partial<typeof form>) => setForm({ ...form, ...part });
  const save = async () => {
    const found = /^\S+@\S+\.\S+$/.test(form.sender) ? [] : [{ fieldId: 'settings-sender', message: t('اكتب عنوان بريد كاملًا، مثل sales@example.com', 'Write a whole mail address, such as sales@example.com') }];
    setErrors(found);
    setAttempt(attempt + 1);
    if (found.length) return setOpen('mail');
    setSaving(true);
    await wait();
    setSaving(false);
    /* The key goes to the server and never comes back. The page only learns that there is one. */
    const now = { ...form, key: null };
    setSaved(now);
    setForm(now);
    showToast(t('حُفظت الإعدادات', 'The settings are saved'));
  };
  return (
    <>
      <PageHeader title={t('الإعدادات', 'Settings')} />
      <PageState t={t} state={state === 'empty' ? 'ready' : state} shape="record">
        <div className="pattern">
          <ErrorSummary errors={errors} attempt={attempt} />
          <Tabs vertical label={t('أقسام الإعدادات', 'Groups of settings')} selected={open} onSelect={setOpen} items={[
            { id: 'store', label: t('المتجر', 'Store'), content: (
              <>
                <SettingRow label={t('العملة', 'Currency')} hint={t('للأسعار والتقارير الجديدة', 'For new prices and reports')} locked={t('لا تتغير بعد أول طلب', 'Fixed after the first order')}><Select disabled value={form.currency} onChange={currency => change({ currency: currency ?? 'SAR' })} items={[{ value: 'SAR', text: t('ريال سعودي', 'Saudi riyal') }, { value: 'EGP', text: t('جنيه مصري', 'Egyptian pound') }]} /></SettingRow>
                <SettingRow label={t('مدة الإرجاع بالأيام', 'Days to return')} defaultText={number(RETURN_DAYS)} onReset={form.returns === defaults.returns ? undefined : () => change({ returns: defaults.returns })}><NumberInput min={0} max={60} value={form.returns} onChange={returns => change({ returns })} /></SettingRow>
              </>
            ) },
            { id: 'mail', label: t('البريد', 'Mail'), errors: errors.length || undefined, content: (
              <>
                <SettingRow id="settings-sender" label={t('عنوان المرسل', 'Sender address')} error={errors[0]?.message}><TextInput type="email" value={form.sender} onChange={sender => change({ sender })} /></SettingRow>
                <SettingRow label={t('مفتاح خدمة البريد', 'Key of the mail service')} hint={t('المفتاح محفوظ ولا يُعرض. اكتب مفتاحًا جديدًا لتغييره.', 'A key is saved and never shown. Write a new one to replace it.')}>
                  {form.key === null ? <Button icon="key" onClick={() => change({ key: '' })}>{t('تغيير المفتاح', 'Replace the key')}</Button> : <PasswordInput autoComplete="new-password" value={form.key} onChange={key => change({ key })} />}
                </SettingRow>
              </>
            ) },
            { id: 'notices', label: t('الإشعارات', 'Notices'), content: <SettingRow label={t('تنبيه عند كل طلب جديد', 'A notice for each new order')}><Switch checked={form.notify} onChange={notify => change({ notify })} /></SettingRow> },
            { id: 'about', label: t('عن النظام', 'About'), content: <Callout title={t('هذه القيم من ملف الخادم ولا تتغير من هنا', 'These values come from the server and cannot be changed here')} /> },
          ]} />
          <SaveBar dirty={isDirty} saving={isSaving} onSave={save} onDiscard={() => { setForm(saved); setErrors([]); }} />
        </div>
      </PageState>
    </>
  );
}
