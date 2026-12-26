/** @jsxImportSource react */
import { Badge, Button, Callout, EmptyState, ErrorSummary, Field, FormSection, MoneyInput, NumberInput, PageHeader, SaveBar, Select, showToast, Switch, Tabs, TextArea, TextInput, type FormError } from '@lozema/react';
import { ActivityFeed, Card, KeyValueList } from '@lozema/react/content';
import { useState } from 'react';
import { Moment, PageState, type State } from './PageState';
import { useNumber, wait, type Words } from './words';

interface Product { name: string; code: string; group: string; text: string; price: number | null; cost: number | null; stock: number | null; lowest: number | null; tracked: boolean }

/** One record on a page of its own. `tabbed` shows one part at a time, `classic` all parts below each other. */
export function RecordPage({ t, state = 'ready', layout = 'tabbed' }: { t: Words; state?: State | 'new' | undefined; layout?: 'tabbed' | 'classic' | undefined }) {
  const number = useNumber();
  const isNew = state === 'new';
  const [saved, setSaved] = useState<Product>(isNew ? { name: '', code: '', group: 'chairs', text: '', price: null, cost: null, stock: 0, lowest: 5, tracked: true } : { name: t('كرسي مكتب بظهر شبكي', 'Office chair with a mesh back'), code: 'LZ-10760', group: 'chairs', text: t('ارتفاع المقعد قابل للضبط، ومسند الذراع متحرك.', 'The height of the seat can be set, and the armrests move.'), price: 1250, cost: 830, stock: 12, lowest: 5, tracked: true });
  const [form, setForm] = useState(saved);
  const [errors, setErrors] = useState<FormError[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isSaving, setSaving] = useState(false);
  const [open, setOpen] = useState('main');
  /* What somebody else has saved since this page was opened. */
  const [theirs, setTheirs] = useState<Product | null>(null);
  const [isConflict, setConflict] = useState(false);
  const isDirty = JSON.stringify(form) !== JSON.stringify(saved);
  /* Without the right to change it, the record can still be read. */
  const readOnly = state === 'denied';
  const change = (part: Partial<Product>) => setForm({ ...form, ...part });
  const errorOf = (field: string) => errors.find(({ fieldId }) => fieldId === `product-${field}`)?.message;

  const save = async (over = false) => {
    const found = [
      form.name.trim() ? null : { tab: 'main', fieldId: 'product-name', message: t('اكتب اسم المنتج', 'Write the name of the product') },
      form.price ? null : { tab: 'price', fieldId: 'product-price', message: t('اكتب سعرًا أكبر من صفر', 'Write a price above zero') },
    ].filter(one => one !== null);
    setErrors(found);
    setAttempt(attempt + 1);
    if (found.length) return setOpen(found[0]!.tab);
    setSaving(true);
    await wait();
    setSaving(false);
    if (theirs && !over) return setConflict(true);
    setSaved(form);
    setTheirs(null);
    setConflict(false);
    showToast(t('حُفظ المنتج', 'The product is saved'));
  };

  const main = (
    <div className="pattern-fields">
      <Field id="product-name" label={t('اسم المنتج', 'Product name')} required error={errorOf('name')}><TextInput readOnly={readOnly} maxLength={80} value={form.name} onChange={name => change({ name })} /></Field>
      <Field label={t('الرمز', 'Code')} hint={t('لا يتغير بعد الحفظ الأول', 'Fixed after the first save')}><TextInput readOnly={!isNew} dir="ltr" value={form.code} onChange={code => change({ code })} /></Field>
      <Field label={t('التصنيف', 'Category')}><Select disabled={readOnly} value={form.group} onChange={group => change({ group: group ?? 'chairs' })} items={[{ value: 'chairs', text: t('كراسي', 'Chairs') }, { value: 'desks', text: t('مكاتب', 'Desks') }]} /></Field>
      <Field label={t('الوصف', 'Description')}><TextArea readOnly={readOnly} rows={3} value={form.text} onChange={text => change({ text })} /></Field>
    </div>
  );
  const price = (
    <div className="pattern-fields">
      <Field id="product-price" label={t('سعر البيع', 'Price')} required error={errorOf('price')}><MoneyInput currency="SAR" readOnly={readOnly} value={form.price} onChange={value => change({ price: value })} /></Field>
      <Field label={t('التكلفة', 'Cost')} hint={t('لا تظهر للعميل', 'Not shown to customers')}><MoneyInput currency="SAR" readOnly={readOnly} value={form.cost} onChange={cost => change({ cost })} /></Field>
    </div>
  );
  const stock = (
    <div className="pattern-fields">
      <Field label={t('الكمية', 'Quantity')}><NumberInput readOnly={readOnly} min={0} value={form.stock} onChange={value => change({ stock: value })} /></Field>
      <Switch label={t('تنبيه عند النقص', 'Warn when low')} disabled={readOnly} checked={form.tracked} onChange={tracked => change({ tracked })} />
      {form.tracked ? <Field label={t('أقل كمية', 'Lowest quantity')}><NumberInput readOnly={readOnly} min={0} value={form.lowest} onChange={lowest => change({ lowest })} /></Field> : null}
    </div>
  );
  const history = isNew ? <EmptyState kind="noData" title={t('لا تغييرات بعد', 'No changes yet')} /> : <ActivityFeed entries={[
    { id: '1', time: '2026-12-22T09:20:00Z', actor: t('عمر سالم', 'Omar Salem'), text: t('غيّر عمر سالم السعر', 'Omar Salem changed the price') },
    { id: '2', time: '2026-12-20T07:00:00Z', icon: 'plus', text: t('أُضيف المنتج من ملف', 'The product was added from a file') },
  ]} />;
  const parts = [
    { id: 'main', label: t('البيانات', 'Details'), content: main, errors: errorOf('name') ? 1 : undefined },
    { id: 'price', label: t('السعر', 'Price'), content: price, errors: errorOf('price') ? 1 : undefined },
    { id: 'stock', label: t('المخزون', 'Stock'), content: stock },
    { id: 'history', label: t('السجل', 'History'), content: history },
  ];
  return (
    <>
      <PageHeader title={saved.name || t('منتج جديد', 'New product')} crumbs={[{ text: t('المنتجات', 'Products'), href: '#products' }]} status={isNew && !saved.name ? <Badge>{t('لم يُحفظ بعد', 'Not saved yet')}</Badge> : <Badge tone="success">{t('متاح', 'Available')}</Badge>}
        actions={readOnly || state !== 'ready' ? undefined : <Button size="sm" disabled={theirs !== null} onClick={() => { setTheirs({ ...saved, price: 1190 }); showToast(t('حفظ عمر سالم سعرًا آخر. غيّر حقلًا واحفظ لترى التنبيه', 'Omar Salem has saved another price. Change a field and save to see the warning')); }}>{t('تجربة تعديل من شخص آخر', 'Try a change by somebody else')}</Button>} />
      <PageState t={t} state={state === 'denied' || isNew ? 'ready' : state} shape="record">
        <div className="pattern">
          {readOnly ? <Callout title={t('للقراءة فقط: لا تملك صلاحية تعديل المنتجات', 'Read only: you have no right to change products')} /> : null}
          <ErrorSummary errors={errors} attempt={attempt} />
          {isConflict && theirs ? (
            <Callout tone="warning" announce title={t('حفظ عمر سالم هذا المنتج بعد أن فتحته', 'Omar Salem saved this product after you opened it')} actions={(
              <>
                <Button size="sm" onClick={() => { setSaved(theirs); setForm(theirs); setTheirs(null); setConflict(false); }}>{t('أخذ ما حفظه', 'Take what was saved')}</Button>
                <Button size="sm" variant="danger" onClick={() => save(true)}>{t('حفظ تعديلاتي فوقه', 'Save mine over it')}</Button>
              </>
            )}>
              {t('السعر المحفوظ الآن:', 'The price saved now:')} <bdi className="lz-num">{theirs.price === null ? null : number(theirs.price)}</bdi>. {t('لم يُحفظ شيء من تعديلاتك بعد، وهي ما زالت في الصفحة.', 'None of your changes are saved yet, and they are still on the page.')}
            </Callout>
          ) : null}
          {layout === 'tabbed' ? <Tabs label={t('أجزاء المنتج', 'Parts of the product')} items={parts} selected={open} onSelect={setOpen} /> : (
            <div className="pattern-aside">
              <div>{parts.slice(0, 3).map(({ id, label, content }) => <FormSection key={id} title={label}>{content}</FormSection>)}</div>
              <div className="pattern">
                {isNew ? null : <Card title={t('عن السجل', 'About this record')}><KeyValueList items={[{ label: t('أُضيف', 'Added'), value: <Moment value="2026-12-20T07:00:00Z" /> }, { label: t('آخر تعديل', 'Last change'), value: <Moment value="2026-12-22T09:20:00Z" /> }]} /></Card>}
                <Card title={t('السجل', 'History')}>{history}</Card>
              </div>
            </div>
          )}
          {readOnly ? null : <SaveBar dirty={isDirty} saving={isSaving} onSave={() => save()} onDiscard={() => { setForm(saved); setErrors([]); }} />}
        </div>
      </PageState>
    </>
  );
}
