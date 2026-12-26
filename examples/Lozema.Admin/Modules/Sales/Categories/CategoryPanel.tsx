/** @jsxImportSource react */
import { Button, Combobox, ErrorSummary, Field, showToast, SidePanel, TextInput, type FormError } from '@lozema/react';
import { useState } from 'react';
import { ask, reader, Refusal, say } from '../../Shared/page.tsx';
import { name, nameOf, page, text, treeOf, type Category } from './categories.ts';

interface Form { ArabicName: string; EnglishName: string; ParentId: string | null }

/** Where a category can stand: not within itself, and not below one that has the last level already. */
function placesFor(one: Category | null, rows: readonly Category[]) {
  const { first, below } = treeOf(rows);
  const heightOf = (row: Category): number => 1 + Math.max(0, ...below(row).map(heightOf));
  const height = one ? heightOf(one) : 1;
  const places: { value: string; text: string; detail?: string; other?: string }[] = [];
  const add = (row: Category, above: string[]) => {
    if (row.CategoryId === one?.CategoryId || above.length + 1 + height > page.MostLevels) return;
    const other = reader.language === 'en' ? row.ArabicName : row.EnglishName;
    places.push({ value: String(row.CategoryId), text: nameOf(row), ...(above.length ? { detail: above.join(' / ') } : {}), ...(other ? { other } : {}) });
    for (const child of below(row)) add(child, [...above, nameOf(row)]);
  };
  for (const row of first) add(row, []);
  return places;
}

/** Without a category it adds one. */
export function CategoryPanel({ one, rows, onSaved, onClose }: { one: Category | null; rows: readonly Category[]; onSaved: () => void; onClose: () => void }) {
  const [saved] = useState<Form>({ ArabicName: one?.ArabicName ?? '', EnglishName: one?.EnglishName ?? '', ParentId: one?.ParentId === undefined ? null : String(one.ParentId) });
  const [places] = useState(() => placesFor(one, rows));
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const change = (part: Partial<Form>) => setForm(now => ({ ...now, ...part }));
  const isDirty = (Object.keys(form) as (keyof Form)[]).some(field => form[field] !== saved[field]);
  const fail = (found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); };
  const errorOf = (field: string) => errors.find(error => error.fieldId === `category-${field}`)?.message;

  const save = async () => {
    if (!form.ArabicName.trim()) return fail([{ fieldId: 'category-ArabicName', message: say('Site.Products.Needed').replace('{0}', name('ArabicName')) }]);
    setBusy(true);
    const Entity = { ...form, ParentId: form.ParentId === null ? null : Number(form.ParentId) };
    try {
      await (one ? ask('Sales/Category/Update', { EntityId: one.CategoryId, Entity: { ...Entity, Version: one.Version } }) : ask('Sales/Category/Create', { Entity }));
      showToast(text('Saved'));
      onSaved();
      onClose();
    } catch (error) {
      const field = error instanceof Refusal && error.field && error.field in form ? error.field : undefined;
      fail([{ message: (error as Error).message, fieldId: field && `category-${field}` }]);
      setBusy(false);
    }
  };
  return (
    <SidePanel open title={one ? nameOf(one) : text('Add')} dirty={isDirty} onClose={onClose} footer={<Button variant="main" busy={isBusy} disabled={!isDirty} onClick={save}>{text('Save')}</Button>}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        <Field id="category-ArabicName" label={name('ArabicName')} required error={errorOf('ArabicName')}><TextInput lang="ar" dir="rtl" maxLength={100} value={form.ArabicName} onChange={ArabicName => change({ ArabicName })} /></Field>
        <Field id="category-EnglishName" label={name('EnglishName')} hint={text('EnglishNameHint')} error={errorOf('EnglishName')}><TextInput lang="en" dir="ltr" maxLength={100} value={form.EnglishName} onChange={EnglishName => change({ EnglishName })} /></Field>
        <Field id="category-ParentId" label={name('ParentId')} hint={one ? text('ParentHint') : undefined} error={errorOf('ParentId')}><Combobox items={places} value={form.ParentId} clearable placeholder={text('FirstLevel')} onChange={ParentId => change({ ParentId })} /></Field>
      </div>
    </SidePanel>
  );
}
