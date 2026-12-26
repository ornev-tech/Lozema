/** @jsxImportSource react */
import type { IconName } from '@lozema/core';
import { Field, LozemaProvider } from '@lozema/react';
import { ColorInput, IconPicker, InlineEdit, MaskedInput, MonthPicker, MultiDatePicker, PhoneInput, RangeSlider, Slider, TagInput } from '@lozema/react/advanced-forms';
import { useState } from 'react';
import type { Example } from './main';

type Words = Parameters<Example>[0];
const TEAL = '#138296';
interface Start {
  phone: string | null;
  number: string;
  color: string | null;
  icon: IconName | null;
  tags: string[];
  days: string[];
  month: string | null;
}

function Fields({ t, start }: { t: Words; start: Start }) {
  const [phone, setPhone] = useState(start.phone);
  const [number, setNumber] = useState(start.number);
  const [color, setColor] = useState(start.color);
  const [discount, setDiscount] = useState(15);
  const [price, setPrice] = useState<[number, number]>([200, 750]);
  const [icon, setIcon] = useState(start.icon);
  const [tags, setTags] = useState(start.tags);
  const [days, setDays] = useState(start.days);
  const [month, setMonth] = useState(start.month);
  const [name, setName] = useState(t('عملاء الرياض', 'Customers in Riyadh'));
  const presets = [{ value: TEAL, text: t('أزرق مخضر', 'Teal') }, { value: '#8f520a', text: t('بني', 'Brown') }, { value: '#ffda6a', text: t('أصفر', 'Yellow') }];
  return (
    <>
      <h1>{t('حقول متقدمة', 'Advanced fields')}</h1>
      <p><InlineEdit label={t('اسم القائمة', 'Name of the list')} value={name} check={text => (text.trim() ? null : t('اكتب اسمًا.', 'Write a name.'))} onSave={async text => {
        await Promise.resolve();
        if (text === 'fail') throw new Error('refused');
        setName(text);
      }} /></p>
      <div className="lib-cards">
        <Field group label={t('هاتف العميل', 'Phone of the customer')}><PhoneInput value={phone} onChange={setPhone} /></Field>
        <Field label={t('رقم الهوية', 'National number')} required><MaskedInput mask="# ### ### ###" value={number} onChange={setNumber} /></Field>
        <Field label={t('لون التصنيف', 'Color of the category')}><ColorInput value={color} onChange={setColor} presets={presets} /></Field>
        <Field label={t('أيقونة التصنيف', 'Icon of the category')}><IconPicker value={icon} onChange={setIcon} /></Field>
        <Field label={t('نسبة الخصم', 'Discount')}><Slider value={discount} onChange={setDiscount} max={50} unit="%" /></Field>
        <Field group label={t('السعر', 'Price')}><RangeSlider value={price} onChange={setPrice} max={1000} step={50} /></Field>
        <Field label={t('وسوم المنتج', 'Tags of the product')}><TagInput value={tags} onChange={setTags} suggestions={[t('كراسي', 'Chairs'), t('إضاءة', 'Lighting'), t('أرفف', 'Shelves')]} /></Field>
        <Field label={t('أيام العطلة', 'Days off')}><MultiDatePicker value={days} onChange={setDays} /></Field>
        <Field label={t('شهر التقرير', 'Month of the report')}><MonthPicker value={month} onChange={setMonth} max="2026-12" /></Field>
      </div>
      <output data-values={JSON.stringify({ phone, number, color, discount, price, icon, tags, days, month, name })} />
    </>
  );
}

const page = (t: Words, start: Start) => (
  <LozemaProvider language={t('ar', 'en') as 'ar' | 'en'} dates={{ now: '2026-12-22T12:00:00Z', timeZone: 'Asia/Riyadh' }}>
    <Fields t={t} start={start} />
  </LozemaProvider>
);
export const advancedForms: Example = t => page(t, { phone: '+966112345678', number: '1012345678', color: TEAL, icon: 'box', tags: [t('مكاتب', 'Desks'), t('خشب طبيعي', 'Solid wood')], days: ['2026-12-25', '2026-12-31'], month: '2026-12' });
/** Empty fields, for the tests that fill them. */
export const advancedFormsUsed: Example = t => page(t, { phone: null, number: '', color: null, icon: null, tags: [], days: [], month: null });
