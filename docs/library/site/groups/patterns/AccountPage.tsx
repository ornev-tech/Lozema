/** @jsxImportSource react */
import { Badge, Button, ConfirmDialog, EmailInput, ErrorSummary, Field, Icon, PageHeader, PasswordInput, PasswordStrength, RelativeTime, SaveBar, Select, SettingRow, showToast, Tabs, TextInput, type FormError } from '@lozema/react';
import { Card, ItemList, Person } from '@lozema/react/content';
import { useState, type FormEvent } from 'react';
import { PageState, type PatternProps } from './PageState';
import { wait } from './words';

const devices = [
  { id: 'here', name: 'Chrome, Windows', icon: 'panel', address: '192.0.2.10', seen: '2026-12-22T11:58:00Z' },
  { id: 'phone', name: 'Safari, iPhone', icon: 'phone', address: '198.51.100.7', seen: '2026-12-22T07:20:00Z' },
  { id: 'old', name: 'Firefox, Linux', icon: 'panel', address: '203.0.113.24', seen: '2026-12-19T18:00:00Z' },
] as const;

export function AccountPage({ t, state = 'ready' }: PatternProps) {
  const [saved, setSaved] = useState({ name: t('منى أحمد', 'Mona Ahmed'), phone: '+966 50 000 0000' });
  const [form, setForm] = useState(saved);
  const [isSaving, setSaving] = useState(false);
  const [open, setOpen] = useState('profile');
  const [sessions, setSessions] = useState<readonly (typeof devices)[number][]>(devices);
  const [isAsking, setAsking] = useState(false);
  const [now, setNow] = useState('');
  const [next, setNext] = useState('');
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [language, setLanguage] = useState(t('ar', 'en'));
  const [theme, setTheme] = useState('device');
  /* A preference counts at once. The next page arrives in the chosen language and theme. */
  const prefer = (value: string | null, set: (value: string) => void) => {
    if (!value) return;
    set(value);
    showToast(t('حُفظ اختيارك، ويظهر من الصفحة التالية', 'Your choice is saved and shows from the next page on'));
  };
  const isDirty = form.name !== saved.name || form.phone !== saved.phone;
  const save = async () => {
    setSaving(true);
    await wait();
    setSaving(false);
    setSaved(form);
    showToast(t('حُفظت بياناتك', 'Your details are saved'));
  };
  const changePassword = (event: FormEvent) => {
    event.preventDefault();
    const found = [
      now ? null : { fieldId: 'account-now', message: t('اكتب كلمة المرور الحالية', 'Write your current password') },
      next.length >= 10 ? null : { fieldId: 'account-next', message: t('اكتب 10 أحرف على الأقل', 'Write at least 10 characters') },
    ].filter(one => one !== null);
    setErrors(found);
    setAttempt(attempt + 1);
    if (found.length) return;
    setNow('');
    setNext('');
    setSessions(sessions.filter(({ id }) => id === 'here'));
    showToast(t('تغيرت كلمة المرور، وانتهت الجلسات الأخرى', 'The password has changed, and the other sessions have ended'));
  };
  const end = (ids: readonly string[]) => {
    setSessions(sessions.filter(({ id }) => !ids.includes(id)));
    showToast(t('انتهت الجلسة. يخرج الجهاز عند طلبه التالي', 'The session has ended. The device is signed out at its next request'));
  };
  const others = sessions.filter(({ id }) => id !== 'here').map(({ id }) => id);
  const errorOf = (id: string) => errors.find(({ fieldId }) => fieldId === id)?.message;
  return (
    <>
      <PageHeader title={t('حسابي', 'My account')} />
      <PageState t={t} state={state === 'empty' ? 'ready' : state} shape="record">
        <div className="pattern">
          <Tabs label={t('أجزاء الحساب', 'Parts of the account')} selected={open} onSelect={setOpen} items={[
            { id: 'profile', label: t('البيانات', 'Profile'), content: (
              <div className="pattern pattern-narrow">
                <Person name={saved.name} size="lg" detail={t('مدير النظام', 'Administrator')} />
                <Field label={t('الاسم', 'Name')} required><TextInput autoComplete="name" value={form.name} onChange={name => setForm({ ...form, name })} /></Field>
                <Field label={t('البريد', 'Mail')} hint={t('يغيره مدير النظام', 'An administrator can change it')}><EmailInput readOnly value="mona@example.com" /></Field>
                <Field label={t('الهاتف', 'Phone')}><TextInput type="tel" autoComplete="tel" value={form.phone} onChange={phone => setForm({ ...form, phone })} /></Field>
                <SaveBar dirty={isDirty} saving={isSaving} onSave={save} onDiscard={() => setForm(saved)} />
              </div>
            ) },
            { id: 'preferences', label: t('التفضيلات', 'Preferences'), content: (
              <>
                <SettingRow label={t('لغة التطبيق', 'Language')} hint={t('للصفحات والرسائل التي تصلك', 'For the pages and the messages you get')}><Select value={language} onChange={value => prefer(value, setLanguage)} items={[{ value: 'ar', text: 'العربية' }, { value: 'en', text: 'English' }]} /></SettingRow>
                <SettingRow label={t('المظهر', 'Theme')}><Select value={theme} onChange={value => prefer(value, setTheme)} items={[{ value: 'device', text: t('مثل الجهاز', 'Same as the device') }, { value: 'light', text: t('فاتح', 'Light') }, { value: 'dark', text: t('داكن', 'Dark') }]} /></SettingRow>
              </>
            ) },
            { id: 'security', label: t('الأمان', 'Security'), errors: errors.length || undefined, content: (
              <div className="pattern pattern-narrow">
                <Card title={t('كلمة المرور', 'Password')}>
                  <form className="pattern" onSubmit={changePassword} noValidate>
                    <ErrorSummary errors={errors} attempt={attempt} />
                    <Field id="account-now" label={t('كلمة المرور الحالية', 'Current password')} error={errorOf('account-now')}><PasswordInput autoComplete="current-password" value={now} onChange={setNow} /></Field>
                    <Field id="account-next" label={t('كلمة المرور الجديدة', 'New password')} error={errorOf('account-next')}><PasswordInput autoComplete="new-password" value={next} onChange={setNext} /></Field>
                    <PasswordStrength value={next} />
                    <div><Button type="submit" variant="main">{t('تغيير كلمة المرور', 'Change password')}</Button></div>
                  </form>
                </Card>
                <Card title={t('التحقق بخطوتين', 'Two-step verification')}><a href="#second-factor">{t('إعداد التحقق بخطوتين', 'Set up two-step verification')}</a></Card>
              </div>
            ) },
            { id: 'sessions', label: t('الجلسات', 'Sessions'), count: sessions.length, content: (
              <div className="pattern">
                <ItemList label={t('الأجهزة التي دخلت بحسابك', 'Devices signed in to your account')} items={sessions.map(({ id, name, icon, address, seen }) => ({
                  id, media: <Icon name={icon} />, title: name, text: <><bdi className="lz-num lz-ltr">{address}</bdi> · <RelativeTime value={seen} /></>,
                  actions: id === 'here' ? <Badge tone="success">{t('هذا الجهاز', 'This device')}</Badge> : <Button size="sm" aria-label={`${t('إنهاء جلسة', 'End the session of')} ${name}`} onClick={() => end([id])}>{t('إنهاء', 'End')}</Button>,
                }))} />
                <div><Button variant="danger" disabled={!others.length} onClick={() => setAsking(true)}>{t('إنهاء كل الجلسات الأخرى', 'End all other sessions')}</Button></div>
              </div>
            ) },
          ]} />
        </div>
      </PageState>
      <ConfirmDialog open={isAsking} danger title={t('إنهاء كل الجلسات الأخرى؟', 'End all other sessions?')} confirmText={t('إنهاء', 'End')} onCancel={() => setAsking(false)} onConfirm={() => { end(others); setAsking(false); }}>
        {t('تبقى هذه الجلسة وحدها. على كل جهاز آخر يلزم الدخول من جديد.', 'Only this session stays. Every other device has to sign in again.')}
      </ConfirmDialog>
    </>
  );
}
