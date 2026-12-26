/** @jsxImportSource react */
import { formatMoney } from '@lozema/core';
import { Button, Callout, ConfirmDialog, DatePicker, ErrorSummary, Field, FormSection, MoneyInput, NumberInput, SaveBar, SegmentedControl, Select, showToast, Skeleton, Tabs, TextArea, TextInput, Toasts } from '@lozema/react';
import { stringFormat, type ListResponse, type RetrieveResponse, type SaveResponse, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { createPortal, flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import type { Names } from '../../Audit/entries.ts';
import { ask, inPage, momentText, pageData, reader, Refusal, say } from '../../Shared/page.tsx';
import { changedFields, changes, FIELDS, formOf, isField, mergeOver, missingFields, NEW_PRODUCT, priceWithTax, SECTION_NAMES, sectionOf, type FieldName, type ProductForm, type SectionName } from './productForm.ts';
import { StatusBadge } from './StatusBadge.tsx';
import { CURRENCY, nameIn, type Category, type Failure, type PageData, type Product } from './products.ts';

const RecordHistory = lazy(async () => ({ default: (await import('../../Audit/RecordHistory.tsx')).RecordHistory }));
const ProductStock = lazy(() => import('./ProductStock.tsx'));
type Layout = 'tabbed' | 'classic';
const ProductPictures = lazy(async () => ({ default: (await import('../Pictures/ProductPictures.tsx')).ProductPictures }));
type TabName = SectionName | 'pictures' | 'history';
interface Deleted extends ServiceResponse { Deleted: number[]; Failed: Failure[] }
const page = pageData<PageData & { ProductId?: number; History?: Names }>();
const text = (key: string) => say(`Site.Products.${key}`);
const label = (field: FieldName) => say(`Db.Sales.Product.${field}`);
const fieldId = (field: FieldName) => `product-${field}`;
interface Wrong { field?: FieldName | undefined; message: string }
const SECTION_TEXT: Record<SectionName, string> = { basics: 'Basics', price: 'Price', stock: 'Stock' };
/** The most that the database keeps. The fields do not name it, because nobody comes near it. */
const LARGEST = { money: 9_999_999_999.99, count: 2_147_483_647 };

const read = async (id: number) => (await ask<RetrieveResponse<Product>>('Sales/Product/Retrieve', { EntityId: id })).Entity!;

/** Shows an element that lives outside the layouts. */
function Place({ element }: { element: HTMLElement }) {
  const box = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => { box.current?.append(element); }, [element]);
  return <div ref={box} />;
}

function ProductEditor({ initial, categories }: { initial: Product | null; categories: readonly Category[] }) {
  const [product, setProduct] = useState(initial);
  const [saved, setSaved] = useState(() => (initial ? formOf(initial) : NEW_PRODUCT));
  const [form, setForm] = useState(saved);
  /** Fields that hold something which is not a number or a date. The form has null for them. */
  const [unread, setUnread] = useState<readonly FieldName[]>([]);
  /** Counts up to empty such fields, because only the field knows what was typed in it. */
  const [edition, setEdition] = useState(0);
  const [errors, setErrors] = useState<Wrong[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const [isAsking, setAsking] = useState(false);
  const [conflict, setConflict] = useState<{ by: string; both: FieldName[] } | null>(null);
  const [layout, setLayout] = useState<Layout>(document.documentElement.dataset['recordLayout'] === 'classic' ? 'classic' : 'tabbed');
  const [tab, setTab] = useState<TabName>(() => [...SECTION_NAMES, 'pictures' as const, ...(page.History ? ['history' as const] : [])].find(name => name === location.hash.slice(1)) ?? 'basics');
  /* Every section is made once and moved between the layouts, so nothing that was typed is lost when the layout changes. */
  const [places] = useState((): Record<SectionName | 'pictures', HTMLElement> => ({ pictures: document.createElement('div'), basics: document.createElement('div'), price: document.createElement('div'), stock: document.createElement('div') }));

  const isDirty = unread.length > 0 || changedFields(saved, form).length > 0;
  const change = (part: Partial<ProductForm>) => setForm(now => ({ ...now, ...part }));
  const typed = (field: FieldName, most = Infinity) => (value: number | string | null, found: string | null) => {
    const problem = found ?? (Number(value) > most ? 'tooLarge' : null);
    change({ [field]: value });
    setUnread(now => (Boolean(problem) === now.includes(field) ? now : problem ? [...now, field] : now.filter(one => one !== field)));
  };
  const errorOf = (field: FieldName) => errors.find(error => error.field === field)?.message;
  const open = (name: string) => { setTab(name as TabName); history.replaceState(history.state, '', `#${name}`); };
  /** What the server has now. What was typed after `sent` stays. */
  const show = (now: Product, sent: ProductForm) => { setProduct(now); setSaved(formOf(now)); setForm(typedNow => mergeOver(sent, typedNow, formOf(now)).form); };
  const fail = (...found: Wrong[]) => {
    setErrors(found);
    setAttempt(count => count + 1);
    if (found[0]?.field) open(sectionOf(found[0].field));
  };
  const discard = () => { setForm(saved); setUnread([]); setEdition(count => count + 1); setErrors([]); setConflict(null); };

  const save = async () => {
    const missing = missingFields(form);
    const wrong = FIELDS.filter(field => missing.includes(field) || unread.includes(field));
    if (wrong.length) return fail(...wrong.map(field => ({ field, message: stringFormat(text(unread.includes(field) ? 'NotReadable' : 'Needed'), label(field)) })));
    setBusy(true);
    try {
      const { EntityId } = product
        ? await ask<SaveResponse>('Sales/Product/Update', { EntityId: product.ProductId, Entity: { ...changes(saved, form), Version: product.Version } })
        : await ask<SaveResponse>('Sales/Product/Create', { Entity: Object.fromEntries(Object.entries(form).filter(([field, value]) => value !== null && (page.MayStock || sectionOf(field as FieldName) !== 'stock'))) });
      setErrors([]);
      setConflict(null);
      const now = await read(Number(EntityId));
      show(now, form);
      document.title = nameIn(reader.language, now);
      if (!product) history.replaceState(null, '', new URL(String(EntityId), location.href));
      showToast(text('Saved'));
    } catch (error) {
      if (product && error instanceof Refusal && error.code === 'ConcurrencyConflict') await takeOver(product);
      else fail({ message: (error as Error).message, field: error instanceof Refusal && isField(error.field) ? error.field : undefined });
    }
    setBusy(false);
  };
  const takeOver = async ({ ProductId }: Product) => {
    try {
      const now = await read(ProductId);
      const { both } = mergeOver(saved, form, formOf(now));
      show(now, saved);
      setErrors([]);
      setConflict({ by: now.LastChangedBy ?? '', both });
    } catch (error) {
      fail({ message: (error as Error).message });
    }
  };
  const chooseLayout = async (next: Layout) => {
    setLayout(next);
    try {
      await ask('Settings/Preference/Update', { Choices: { RecordLayout: next } });
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
  };
  const remove = async () => {
    const { Failed } = await ask<Deleted>('Sales/Product/Delete', { ProductIds: [product!.ProductId] });
    if (Failed[0]) throw new Error(Failed[0].Message);
    flushSync(discard);
    location.assign(new URL('../products', location.href));
  };

  const amount = (field: 'Price' | 'Cost') => <MoneyInput key={edition} currency={CURRENCY} min={0} readOnly={!page.MayPrice} value={form[field]} onChange={typed(field, LARGEST.money)} />;
  const count = (field: 'OpeningStock' | 'LowStockLimit') => <NumberInput key={edition} min={0} decimals={0} readOnly={!page.MayStock} value={form[field]} onChange={typed(field, LARGEST.count)} />;
  const box = (field: FieldName, control: ReactNode, rest: { required?: boolean; hint?: string; className?: string } = {}) => <Field id={fieldId(field)} label={label(field)} error={errorOf(field)} {...rest}>{control}</Field>;
  const total = priceWithTax(form);
  const sections: Record<SectionName, ReactNode> = {
    basics: (
      <FormSection title={text('Basics')}>
        {box('ArabicName', <TextInput lang="ar" dir="rtl" maxLength={200} value={form.ArabicName} onChange={ArabicName => change({ ArabicName })} />, { required: true })}
        {box('EnglishName', <TextInput lang="en" dir="ltr" maxLength={200} value={form.EnglishName} onChange={EnglishName => change({ EnglishName })} />, { hint: text('EnglishNameHint') })}
        {box('Code', <TextInput dir="ltr" maxLength={12} autoComplete="off" spellCheck={false} value={form.Code} onChange={Code => change({ Code })} />, { required: true, hint: text('CodeHint') })}
        {box('CategoryId', <Select items={categories.map(one => ({ value: String(one.CategoryId), text: nameIn(reader.language, one) }))} placeholder={text('ChooseCategory')} value={form.CategoryId === null ? null : String(form.CategoryId)} onChange={id => change({ CategoryId: id === null ? null : Number(id) })} />, { required: true })}
        {box('Status', <Select items={Object.entries(page.Statuses).map(([value, name]) => ({ value, text: name }))} value={form.Status} onChange={Status => change({ Status: Status ?? form.Status })} />)}
        {box('AvailableSince', <DatePicker key={edition} value={form.AvailableSince} onChange={(value, problem) => typed('AvailableSince')(value, problem)} />)}
        {box('Note', <TextArea maxLength={300} rows={3} value={form.Note} onChange={Note => change({ Note })} />, { className: 'lz-wide' })}
      </FormSection>
    ),
    price: (
      <FormSection title={text('Price')} description={page.MayPrice ? undefined : text('NoRight')}>
        {box('Price', amount('Price'), { required: true })}
        {page.MaySeeCost ? box('Cost', amount('Cost')) : null}
        {box('TaxRate', <Select disabled={!page.MayPrice} items={[{ value: '15', text: '15%' }, { value: '0', text: text('Exempt') }]} value={String(form.TaxRate)} onChange={rate => change({ TaxRate: Number(rate ?? form.TaxRate) })} />)}
        <dl className="host-facts lz-wide"><div><dt>{text('WithTax')}</dt><dd className="lz-num">{total === null ? '—' : formatMoney(total, CURRENCY, reader)}</dd></div></dl>
      </FormSection>
    ),
    stock: (
      <FormSection title={text('Stock')} description={page.MayStock ? undefined : text('NoRight')}>
        {product ? <div className="lz-wide"><Suspense fallback={<Skeleton />}><ProductStock product={product} mayChange={page.MayStock} maySeeMovements={page.MaySeeMovements} /></Suspense></div> : box('OpeningStock', count('OpeningStock'), { hint: text('OpeningHint') })}
        {box('LowStockLimit', count('LowStockLimit'), { hint: text('LimitHint') })}
      </FormSection>
    ),
  };
  const wrongIn = (name: SectionName) => errors.filter(({ field }) => field && sectionOf(field) === name).length || undefined;

  /* Read when it is looked at, and again after each save. */
  const pastOf = ({ ProductId, Version }: Product, names: Names) => <Suspense fallback={<Skeleton />}><RecordHistory names={names} type="Sales.Product" id={ProductId} version={Version} /></Suspense>;
  const past = product && page.History ? { product, names: page.History } : null;

  return (
    <>
      <header className="host-record-head">
        <div>
          <h1><bdi>{product ? nameIn(reader.language, product) : text('Add')}</bdi> {product ? <StatusBadge page={page} status={product.Status} /> : null}</h1>
          {product ? <p><span className="lz-num lz-ltr">{product.Code}</span> · {say('Db.Sales.Product.LastChanged')} <span className="lz-num lz-ltr">{momentText(product.LastChanged)}</span>{product.LastChangedBy ? <> · <bdi>{product.LastChangedBy}</bdi></> : null}</p> : null}
        </div>
        <div className="host-filter-ends">
          <SegmentedControl<Layout> label={say('Site.Settings.RecordLayout')} value={layout} onChange={next => void chooseLayout(next)} items={[{ value: 'tabbed', text: say('Site.Settings.Tabbed') }, { value: 'classic', text: say('Site.Settings.Classic') }]} />
          {product && page.MayDelete ? <Button onClick={() => setAsking(true)}>{text('Delete')}</Button> : null}
        </div>
      </header>
      {conflict ? (
        <Callout tone="warning" title={stringFormat(text('Conflict'), conflict.by)} announce>
          {conflict.both.length ? stringFormat(text('ConflictBoth'), conflict.both.map(label).join(reader.language === 'ar' ? '، ' : ', ')) : text('ConflictMerged')}
        </Callout>
      ) : null}
      <ErrorSummary errors={errors.map(({ field, message }) => ({ message, fieldId: field && fieldId(field) }))} attempt={attempt} />
      {layout === 'tabbed'
        ? <Tabs label={text('Product')} selected={tab} onSelect={open} items={[
          ...SECTION_NAMES.map(name => ({ id: name, label: text(SECTION_TEXT[name]), errors: wrongIn(name), content: <Place element={places[name]} /> })),
          { id: 'pictures', label: text('Pictures'), content: <Place element={places.pictures} /> },
          ...(past ? [{ id: 'history', label: say('Site.Audit.History'), content: tab === 'history' ? pastOf(past.product, past.names) : null }] : []),
        ]} />
        : <div className="host-fields">{SECTION_NAMES.map(name => <Place key={name} element={places[name]} />)}<Place element={places.pictures} />{past ? <FormSection title={say('Site.Audit.History')}><div className="lz-wide">{pastOf(past.product, past.names)}</div></FormSection> : null}</div>}
      {SECTION_NAMES.map(name => createPortal(sections[name], places[name], name))}
      {createPortal(
        <FormSection title={text('Pictures')} description={text(product ? 'PicturesHelp' : 'PicturesLater')}>
          {product ? <div className="lz-wide"><Suspense fallback={<Skeleton />}><ProductPictures productId={product.ProductId} name={nameIn(reader.language, product)} /></Suspense></div> : null}
        </FormSection>,
        places.pictures,
      )}
      <SaveBar dirty={isDirty} saving={isBusy} onSave={() => void save()} onDiscard={discard} />
      <ConfirmDialog open={isAsking} danger title={stringFormat(text('DeleteOne'), product ? nameIn(reader.language, product) : '')} confirmText={text('Delete')} cancelText={text('KeepOne')} onCancel={() => setAsking(false)} onConfirm={remove}>
        {text('DeleteMeaning')}
      </ConfirmDialog>
      <Toasts />
    </>
  );
}

const [{ Entities: categories = [] }, initial] = await Promise.all([
  ask<ListResponse<Category>>('Sales/Category/List', { Sort: [reader.language === 'en' ? 'EnglishName' : 'ArabicName'] }),
  page.ProductId === undefined ? null : read(page.ProductId),
]);
createRoot(document.getElementById('product')!).render(inPage(<ProductEditor initial={initial} categories={categories} />));
