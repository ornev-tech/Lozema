/** @jsxImportSource react */
import { Button, Callout, CodeInput, Field, PasswordInput, showToast, TextInput } from '@lozema/react';
import { useRef, useState, type FormEvent } from 'react';
import { wait, type Words } from './words';

const TRIES = 5;

/** Sign-in with a name and a password, then a code from the phone. In this example every password from 8 characters on is right. */
export function SignInPage({ t, onLanguage, start = 'password' }: { t: Words; onLanguage?: (() => void) | undefined; start?: 'password' | 'wrong' | 'locked' | 'code' | undefined }) {
  const [step, setStep] = useState<'password' | 'code' | 'in'>(start === 'code' ? 'code' : 'password');
  const [name, setName] = useState('');
  const [password, setPassword] = useState('');
  const [code, setCode] = useState('');
  const [tries, setTries] = useState(start === 'locked' ? TRIES : 0);
  const [isWrong, setWrong] = useState(start === 'wrong');
  const [isBusy, setBusy] = useState(false);
  const field = useRef<HTMLDivElement>(null);
  const isLocked = tries >= TRIES;
  const enter = async (event: FormEvent) => {
    event.preventDefault();
    if (isLocked) return;
    setWrong(false);
    setBusy(true);
    await wait();
    setBusy(false);
    if (name.trim() && password.length >= 8) return setStep('code');
    setTries(tries + 1);
    setWrong(true);
    setPassword('');
    field.current?.querySelector('input')?.focus();
  };
  const check = async (typed: string) => {
    setBusy(true);
    await wait();
    setBusy(false);
    setStep('in');
    showToast(typed ? t('تم الدخول', 'You are signed in') : '');
  };
  return (
    <main className="pattern-sign" id="main">
      <div className="pattern-sign-box">
        {/* oxlint-disable-next-line jsx-a11y/prefer-tag-over-role -- the logo is drawn by the style sheet */}
        <span className="lz-logo" role="img" aria-label="Lozema" />
        {step === 'in' ? (
          <>
            <h1>{t('تم الدخول', 'You are signed in')}</h1>
            <p>{t('يعود التطبيق هنا إلى الصفحة التي طُلبت أولًا، بعد التأكد من أنها من صفحاته.', 'The application now goes to the page that was asked for, after a check that it is one of its own.')}</p>
            <Button onClick={() => { setStep('password'); setPassword(''); setCode(''); setTries(0); }}>{t('البدء من جديد', 'Start again')}</Button>
          </>
        ) : step === 'code' ? (
          <>
            <h1>{t('رمز التحقق', 'Verification code')}</h1>
            <Field label={t('الرمز من تطبيق التحقق', 'The code from your app')} group hint={t('ستة أرقام', 'Six digits')}><CodeInput value={code} onChange={setCode} onComplete={check} disabled={isBusy} /></Field>
            <Button variant="quiet" onClick={() => setStep('password')}>{t('الرجوع', 'Back')}</Button>
          </>
        ) : (
          <>
            <h1>{t('تسجيل الدخول', 'Sign in')}</h1>
            {isLocked ? <Callout tone="warning" announce title={t('محاولات كثيرة. حاول بعد 15 دقيقة', 'Too many tries. Try again in 15 minutes')} /> : isWrong ? <Callout tone="danger" announce title={t('الاسم أو كلمة المرور غير صحيحة', 'The name or the password is wrong')} /> : null}
            <form onSubmit={enter}>
              <Field label={t('اسم المستخدم', 'User name')}><TextInput dir="ltr" name="username" autoComplete="username" autoCapitalize="none" spellCheck={false} required value={name} onChange={setName} /></Field>
              <div ref={field}><Field label={t('كلمة المرور', 'Password')}><PasswordInput name="password" autoComplete="current-password" required value={password} onChange={setPassword} /></Field></div>
              <Button type="submit" variant="main" busy={isBusy} disabled={isLocked}>{t('دخول', 'Sign in')}</Button>
            </form>
            <a href="#forgot">{t('نسيت كلمة المرور؟', 'Forgot your password?')}</a>
          </>
        )}
      </div>
      {onLanguage ? <Button variant="quiet" icon="globe" lang={t('en', 'ar')} onClick={onLanguage}>{t('English', 'العربية')}</Button> : null}
    </main>
  );
}
