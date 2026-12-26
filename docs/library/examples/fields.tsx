/** @jsxImportSource react */
import { CodeInput, EmailInput, Field, FileUpload, MoneyInput, NumberInput, PasswordInput, PasswordStrength, TextArea, TextInput, UrlInput } from '@lozema/react';
import { useState } from 'react';
import type { Example } from './main';
import { Part } from './Part';

type Words = Parameters<Example>[0];

/* A file with "fail" in its name fails once. One with "slow" stays half way until it is stopped. */
const failed = new Set<string>();
const upload = (t: Words) => async (file: File, { signal, onProgress }: { signal: AbortSignal; onProgress: (part: number) => void }) => {
  onProgress(0.5);
  await new Promise((done, stop) => {
    signal.addEventListener('abort', stop);
    if (!file.name.includes('slow')) setTimeout(done, 50);
  });
  if (!file.name.includes('fail') || failed.has(file.name)) return file.size;
  failed.add(file.name);
  throw new Error(t('انقطع الاتصال. حاول مرة أخرى.', 'The connection was lost. Try again.'));
};

function Fields({ t }: { t: Words }) {
  const [name, setName] = useState(t('مكيف جري 18000 وحدة', 'Gree split AC 18000 BTU'));
  const [notes, setNotes] = useState(t('التسليم من الباب الخلفي.', 'Deliver to the back door.'));
  const [weight, setWeight] = useState<number | null>(12.5);
  const [stock, setStock] = useState<number | null>(40);
  const [price, setPrice] = useState<number | null>(1250);
  const [fils, setFils] = useState<number | null>(3.25);
  return (
    <>
      <h1>{t('الحقول', 'Fields')}</h1>
      <Part title={t('النص', 'Text')} wide>
        <div className="lib-form">
          <Field label={t('اسم المنتج', 'Product name')} required hint={t('كما يظهر في الفاتورة.', 'As it appears on the invoice.')}>
            <TextInput value={name} onChange={setName} />
          </Field>
          <Field label={t('اسم المورد', 'Supplier name')} error={t('اكتب اسم المورد.', 'Enter the supplier name.')}>
            <TextInput defaultValue="" />
          </Field>
          <Field label={t('البريد', 'Email')}>
            <EmailInput />
          </Field>
          <Field label={t('الموقع', 'Website')}>
            <UrlInput defaultValue="https://example.com/products" />
          </Field>
          <Field label={t('ملاحظات', 'Notes')} hint={t('يراها السائق.', 'The driver sees them.')}>
            <TextArea value={notes} onChange={setNotes} maxLength={60} maxRows={6} />
          </Field>
          <Field label={t('رقم الصنف', 'Item number')} layout="start">
            <TextInput defaultValue="18" dir="ltr" start="GWC-" />
          </Field>
        </div>
      </Part>
      <Part title={t('الأرقام والمبالغ', 'Numbers and amounts')} wide>
        <div className="lib-form">
          <Field label={t('الوزن', 'Weight')}>
            <NumberInput value={weight} onChange={setWeight} min={0} max={500} decimals={2} unit={t('كجم', 'kg')} />
          </Field>
          <Field label={t('الكمية', 'Quantity')}>
            <NumberInput value={stock} onChange={setStock} min={1} max={100} decimals={0} steps />
          </Field>
          <Field label={t('السعر', 'Price')}>
            <MoneyInput value={price} onChange={setPrice} currency="SAR" min={0} />
          </Field>
          <Field label={t('السعر في الكويت', 'Price in Kuwait')}>
            <MoneyInput value={fils} onChange={setFils} currency="KWD" />
          </Field>
        </div>
        <p className="lz-muted">
          <bdi className="lz-num lz-ltr" data-test="values">
            {JSON.stringify([weight, stock, price, fils])}
          </bdi>
        </p>
      </Part>
      <Part title={t('معطل وللقراءة فقط', 'Disabled and read-only')} wide>
        <div className="lib-form">
          <Field label={t('المخزن', 'Store')}>
            <TextInput value={t('مخزن جدة', 'Jeddah store')} disabled />
          </Field>
          <Field label={t('الخصم', 'Discount')}>
            <NumberInput value={15} onChange={() => {}} unit="%" disabled />
          </Field>
          <Field label={t('رقم الطلب', 'Order number')}>
            <TextInput value="11077" readOnly dir="ltr" />
          </Field>
        </div>
      </Part>
    </>
  );
}

function Secrets({ t }: { t: Words }) {
  const [password, setPassword] = useState('Haly2026');
  const [code, setCode] = useState('');
  const [complete, setComplete] = useState('');
  return (
    <>
      <h1>{t('كلمة المرور والرمز والملفات', 'Password, code and files')}</h1>
      <Part title={t('كلمة المرور', 'Password')} wide>
        <div className="lib-form">
          <Field label={t('كلمة المرور الجديدة', 'New password')}>
            <PasswordInput autoComplete="new-password" value={password} onChange={setPassword} />
            <PasswordStrength value={password} />
          </Field>
        </div>
      </Part>
      <Part title={t('رمز التحقق', 'Verification code')} wide>
        <Field label={t('الرمز المرسل إلى جوالك', 'The code sent to your phone')} group error={complete && complete !== '123456' ? t('الرمز غير صحيح.', 'This code is not correct.') : null}>
          <CodeInput value={code} onChange={setCode} onComplete={setComplete} />
        </Field>
        <bdi className="lz-num lz-muted" data-test="code">
          {complete}
        </bdi>
      </Part>
      <Part title={t('الملفات', 'Files')} wide>
        <Field label={t('مرفقات الطلب', 'Order attachments')} hint={t('ملفات PDF أو صور، حتى 1 م.ب.', 'PDF files or pictures, up to 1 MB.')}>
          <FileUpload accept=".pdf,image/*" maxSize={1_048_576} multiple upload={upload(t)} />
        </Field>
      </Part>
    </>
  );
}

export const fields: Example = t => <Fields t={t} />;
export const secrets: Example = t => <Secrets t={t} />;
