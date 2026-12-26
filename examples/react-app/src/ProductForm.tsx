import { Button, DatePicker, ErrorSummary, Field, MoneyInput, NumberInput, showToast, TextInput, useReader, type FormError } from '@lozema/react';
import { useState, type FormEvent } from 'react';
import type { Product } from './products';

/** A form whose errors stand at their fields and in a list above them. */
export function ProductForm({ onSave }: { onSave: (product: Omit<Product, 'id'>) => void }) {
  const { language } = useReader();
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  const [name, setName] = useState('');
  const [price, setPrice] = useState<number | null>(null);
  const [stock, setStock] = useState<number | null>(0);
  const [added, setAdded] = useState<string | null>('2026-12-24');
  const [attempt, setAttempt] = useState(0);
  const wrong = {
    name: name.trim() ? null : t('اكتب اسم المنتج', 'Enter the name of the product'),
    price: price === null ? t('اكتب السعر', 'Enter the price') : null,
  };
  const errors: FormError[] = attempt ? Object.entries(wrong).flatMap(([fieldId, message]) => (message ? [{ fieldId, message }] : [])) : [];
  const errorOf = (id: string) => errors.find(error => error.fieldId === id)?.message;

  function save(event: FormEvent) {
    event.preventDefault();
    if (wrong.name || price === null) return setAttempt(attempt + 1);
    onSave({ ar: name, en: name, price, stock: stock ?? 0, added: added ?? '2026-12-24' });
    showToast(t('حُفظ المنتج', 'Product saved'));
    setName('');
    setPrice(null);
    setAttempt(0);
  }

  return (
    <form onSubmit={save} noValidate className="app-form">
      <ErrorSummary errors={errors} attempt={attempt} />
      <div className="app-fields">
        <Field id="name" label={t('الاسم', 'Name')} error={errorOf('name')} required><TextInput value={name} onChange={setName} /></Field>
        <Field id="price" label={t('السعر', 'Price')} error={errorOf('price')} required><MoneyInput currency="SAR" min={0} value={price} onChange={setPrice} /></Field>
        <Field id="stock" label={t('المخزون', 'Stock')}><NumberInput min={0} decimals={0} value={stock} onChange={setStock} /></Field>
        <Field id="added" label={t('أضيف في', 'Added on')}><DatePicker value={added} onChange={setAdded} /></Field>
      </div>
      <Button type="submit" variant="main" icon="check">{t('حفظ', 'Save')}</Button>
    </form>
  );
}
