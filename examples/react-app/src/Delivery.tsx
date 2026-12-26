import { Field, useReader } from '@lozema/react';
import { AddressEditor, addressLines, BarcodeInput, QuantityInput, TimeRangePicker, type Address, type TimeRange } from '@lozema/react/combined-fields';
import { AvatarGroup, CodeBlock, ShortText } from '@lozema/react/reading';
import { useState } from 'react';

/** Where and when a parcel arrives, and what the shipping company would be sent. */
export function Delivery() {
  const { language } = useReader();
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [address, setAddress] = useState<Address>({ country: 'SA', city: t('الرياض', 'Riyadh') });
  const [hours, setHours] = useState<TimeRange>({ from: '09:00', to: '17:00' });
  const [weight, setWeight] = useState<{ value: number | null; unit: string }>({ value: 1.5, unit: 'kg' });
  const [barcode, setBarcode] = useState<string | null>(null);
  return (
    <div className="delivery">
      <Field label={t('الباركود', 'Barcode')}><BarcodeInput value={barcode} onChange={setBarcode} /></Field>
      <Field label={t('الوزن', 'Weight')}>
        <QuantityInput value={weight.value} unit={weight.unit} units={[{ id: 'g', text: t('جم', 'g'), factor: 1 }, { id: 'kg', text: t('كجم', 'kg'), factor: 1000 }]} onChange={(value, unit) => setWeight({ value, unit })} />
      </Field>
      <Field group label={t('وقت الاستلام', 'Time of arrival')}><TimeRangePicker value={hours} onChange={setHours} /></Field>
      <Field group label={t('عنوان التسليم', 'Delivery address')}><AddressEditor value={address} onChange={setAddress} /></Field>
      <CodeBlock label={t('ما يُرسل إلى شركة الشحن', 'What the shipping company is sent')} title="parcel.json" code={JSON.stringify({ barcode, weight, hours, to: addressLines(address, language) }, null, 2)} />
      <AvatarGroup label={t('فريق التوصيل', 'Delivery team')} people={[{ id: '1', name: t('يوسف سالم', 'Yousef Salem') }, { id: '2', name: t('هند ناصر', 'Hind Nasser') }]} />
      <ShortText lines={2} text={t('يتصل السائق قبل الوصول بساعة. إن لم يرد أحد يعود الطرد إلى أقرب فرع ويبقى فيه ثلاثة أيام، ثم يرجع إلى المستودع وتُعاد قيمته بلا رسوم الشحن.', 'The driver calls an hour before arriving. When nobody answers, the parcel goes to the nearest branch and stays there for three days. Then it returns to the warehouse and its price is paid back without the shipping fee.')} />
    </div>
  );
}
