/** @jsxImportSource react */
import { Button, Callout, Checkbox, CodeInput, ConfirmDialog, CopyButton, Field, PageHeader, showToast, StatusDot } from '@lozema/react';
import { Card, StatusTracker } from '@lozema/react/content';
import { useState } from 'react';
import { PageState, type PatternProps } from './PageState';
import { useNumber, wait } from './words';

/* The server makes the key and the codes. These are examples and open nothing. */
const KEY = 'EXAM PLEK EYNO TREA L234';
const CODES = ['1111-aaaa', '2222-bbbb', '3333-cccc', '4444-dddd', '5555-eeee', '6666-ffff', '7777-gggg', '8888-hhhh'];

export function SecondFactorPage({ t, state = 'ready' }: PatternProps) {
  const number = useNumber();
  const [step, setStep] = useState<'off' | 'key' | 'codes' | 'on'>('off');
  const [code, setCode] = useState('');
  const [problem, setProblem] = useState<string | undefined>();
  const [isKept, setKept] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const verify = async (typed = code) => {
    if (typed.length < 6) return setProblem(t('اكتب الأرقام الستة', 'Write all six digits'));
    setBusy(true);
    await wait();
    setBusy(false);
    /* In this example 000000 is the wrong code, and every other one is right. */
    if (typed === '000000') {
      setCode('');
      return setProblem(t('الرمز غير صحيح أو انتهت مدته. اكتب الرمز الظاهر الآن', 'The code is wrong or too old. Write the one that shows now'));
    }
    setProblem(undefined);
    setKept(false);
    setStep('codes');
  };
  const at = { off: 0, key: 0, codes: 1, on: 2 }[step];
  return (
    <>
      <PageHeader title={t('التحقق بخطوتين', 'Two-step verification')} crumbs={[{ text: t('حسابي', 'My account'), href: '#account' }]} status={<StatusDot tone={step === 'on' ? 'success' : 'neutral'}>{step === 'on' ? t('مفعّل', 'On') : t('غير مفعّل', 'Off')}</StatusDot>} />
      <PageState t={t} state={state === 'empty' ? 'ready' : state} shape="record">
        <div className="pattern pattern-narrow">
          {step === 'key' || step === 'codes' ? (
            <StatusTracker label={t('خطوات التفعيل', 'Steps to turn it on')} steps={[t('ربط التطبيق', 'Connect the app'), t('رموز الاسترداد', 'Recovery codes')].map((label, i) => ({ id: label, label, state: i < at ? 'done' : i === at ? 'current' : 'todo' }))} />
          ) : null}
          {step === 'off' ? (
            <Card title={t('حماية الحساب', 'Protect your account')} footer={<Button variant="main" onClick={() => { setCode(''); setStep('key'); }}>{t('بدء التفعيل', 'Turn it on')}</Button>}>
              {t('بعد كلمة المرور يطلب التطبيق رمزًا من هاتفك، فلا تكفي كلمة المرور وحدها لدخول حسابك.', 'After the password the application asks for a code from your phone, so the password alone does not open your account.')}
            </Card>
          ) : null}
          {step === 'key' ? (
            <Card title={t('ربط تطبيق التحقق', 'Connect your verification app')} footer={<div className="pattern-row"><Button variant="main" busy={isBusy} onClick={() => verify()}>{t('تحقق', 'Verify')}</Button><Button variant="quiet" onClick={() => setStep('off')}>{t('إلغاء', 'Cancel')}</Button></div>}>
              <div className="pattern">
                <p>{t('أضف هذا المفتاح في تطبيق التحقق على هاتفك، ثم اكتب الرمز الذي يظهر.', 'Add this key to the verification app on your phone, then write the code it shows.')}</p>
                <div className="pattern-row"><bdi><code>{KEY}</code></bdi><CopyButton value={KEY.replaceAll(' ', '')} label={t('نسخ المفتاح', 'Copy the key')} /></div>
                <Field label={t('الرمز', 'Code')} group error={problem}><CodeInput value={code} onChange={setCode} onComplete={verify} disabled={isBusy} /></Field>
              </div>
            </Card>
          ) : null}
          {step === 'codes' ? (
            <Card title={t('رموز الاسترداد', 'Recovery codes')} footer={<Button variant="main" disabled={!isKept} onClick={() => { setStep('on'); showToast(t('فُعّل التحقق بخطوتين', 'Two-step verification is on')); }}>{t('إنهاء', 'Finish')}</Button>}>
              <div className="pattern">
                <Callout tone="warning" title={t('تظهر هذه الرموز مرة واحدة فقط', 'These codes are shown only once')}>{t('كل رمز يفتح الحساب مرة واحدة إذا فقدت هاتفك.', 'Each one opens your account once if you lose your phone.')}</Callout>
                <ul className="pattern-codes">{CODES.map(one => <li key={one}><bdi><code>{one}</code></bdi></li>)}</ul>
                <div className="pattern-row"><CopyButton value={CODES.join('\n')} label={t('نسخ الرموز', 'Copy the codes')} /><Button icon="file" onClick={() => window.print()}>{t('طباعة', 'Print')}</Button></div>
                <Checkbox label={t('حفظت الرموز في مكان آمن', 'I have kept the codes in a safe place')} checked={isKept} onChange={setKept} />
              </div>
            </Card>
          ) : null}
          {step === 'on' ? (
            <Card title={t('التحقق بخطوتين مفعّل', 'Two-step verification is on')} footer={<div className="pattern-row"><Button onClick={() => { setKept(false); setStep('codes'); }}>{t('رموز استرداد جديدة', 'New recovery codes')}</Button><Button variant="danger" onClick={() => setAsking(true)}>{t('إيقاف', 'Turn off')}</Button></div>}>
              {t('رموز الاسترداد الباقية:', 'Recovery codes left:')} <bdi className="lz-num">{number(CODES.length)}</bdi>
            </Card>
          ) : null}
        </div>
      </PageState>
      <ConfirmDialog open={isAsking} danger title={t('إيقاف التحقق بخطوتين؟', 'Turn off two-step verification?')} confirmText={t('إيقاف', 'Turn off')} onCancel={() => setAsking(false)} onConfirm={() => { setAsking(false); setStep('off'); }}>
        {t('ستكفي كلمة المرور وحدها لدخول حسابك.', 'Your password alone will then open your account.')}
      </ConfirmDialog>
    </>
  );
}
