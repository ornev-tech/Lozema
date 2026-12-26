/** @jsxImportSource react */
import { Button, Checkbox, ErrorSummary, Field, showToast, SidePanel, TextInput, type FormError } from '@lozema/react';
import { useState } from 'react';
import { ask, Refusal, say } from '../Shared/page.tsx';
import { name, nameOf, text, type Warehouse } from './warehouses.ts';

interface Form { Code: string; ArabicName: string; EnglishName: string; IsDefault: boolean; IsActive: boolean }

/** Without a warehouse it adds one. */
export function WarehousePanel({ one, onSaved, onClose }: { one: Warehouse | null; onSaved: () => void; onClose: () => void }) {
  const [saved] = useState<Form>({ Code: one?.Code ?? '', ArabicName: one?.ArabicName ?? '', EnglishName: one?.EnglishName ?? '', IsDefault: one?.IsDefault ?? false, IsActive: one ? one.IsActive === 1 : true });
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const change = (part: Partial<Form>) => setForm(now => ({ ...now, ...part }));
  const isDirty = (Object.keys(form) as (keyof Form)[]).some(field => form[field] !== saved[field]);
  const fail = (found: FormError[]) => { setErrors(found); setAttempt(count => count + 1); };
  const errorOf = (field: string) => errors.find(error => error.fieldId === `warehouse-${field}`)?.message;

  const save = async () => {
    const missing = (['ArabicName', 'Code'] as const).filter(field => !form[field].trim());
    if (missing.length) return fail(missing.map(field => ({ fieldId: `warehouse-${field}`, message: say('Site.Products.Needed').replace('{0}', name(field)) })));
    setBusy(true);
    const Entity = { ...form, IsActive: form.IsActive ? 1 : 0 };
    try {
      await (one ? ask('Inventory/Warehouse/Update', { EntityId: one.WarehouseId, Entity: { ...Entity, Version: one.Version } }) : ask('Inventory/Warehouse/Create', { Entity }));
      showToast(text('WarehouseSaved'));
      onSaved();
      onClose();
    } catch (error) {
      const field = error instanceof Refusal && error.field && error.field in form ? error.field : undefined;
      fail([{ message: (error as Error).message, fieldId: field && `warehouse-${field}` }]);
      setBusy(false);
    }
  };
  return (
    <SidePanel open title={one ? nameOf(one) : text('Add')} dirty={isDirty} onClose={onClose} footer={<Button variant="main" busy={isBusy} disabled={!isDirty} onClick={save}>{text('Save')}</Button>}>
      <div className="host-fields">
        <ErrorSummary errors={errors} attempt={attempt} />
        <Field id="warehouse-ArabicName" label={name('ArabicName')} required error={errorOf('ArabicName')}><TextInput lang="ar" dir="rtl" maxLength={100} value={form.ArabicName} onChange={ArabicName => change({ ArabicName })} /></Field>
        <Field id="warehouse-EnglishName" label={name('EnglishName')} hint={text('EnglishNameHint')} error={errorOf('EnglishName')}><TextInput lang="en" dir="ltr" maxLength={100} value={form.EnglishName} onChange={EnglishName => change({ EnglishName })} /></Field>
        <Field id="warehouse-Code" label={name('Code')} required hint={text('CodeHint')} error={errorOf('Code')}><TextInput dir="ltr" maxLength={12} autoComplete="off" spellCheck={false} value={form.Code} onChange={Code => change({ Code })} /></Field>
        <Checkbox id="warehouse-IsDefault" label={text('MakeDefault')} hint={text('DefaultHint')} checked={form.IsDefault} onChange={IsDefault => change({ IsDefault })} />
        <Checkbox id="warehouse-IsActive" label={text('InUse')} hint={text('CloseHint')} checked={form.IsActive} onChange={IsActive => change({ IsActive })} />
      </div>
    </SidePanel>
  );
}
