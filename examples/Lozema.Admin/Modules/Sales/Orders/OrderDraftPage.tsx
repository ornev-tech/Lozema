/** @jsxImportSource react */
import { formatMoney, formatNumber } from '@lozema/core';
import { Button, Callout, EmptyState, ErrorSummary, Field, FormSection, Icon, IconButton, MoneyInput, NumberInput, SaveBar, Select, TextInput } from '@lozema/react';
import type { PickerColumn, RecordPickerProps } from '@lozema/react/record-picker';
import { stringFormat, type ListResponse, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useState } from 'react';
import { flushSync } from 'react-dom';
import { createRoot } from 'react-dom/client';
import { ask, inPage, pageData, reader, Refusal, say } from '../../Shared/page.tsx';
import { draftOf, draftSums, withChosen, type DraftForm, type DraftLine } from './drafts.ts';
import { CURRENCY, type OrderState, type PageData } from './orders.ts';
import { nameIn, type Product } from '../Products/products.ts';

const RecordPicker = lazy(async () => ({ default: (await import('@lozema/react/record-picker')).RecordPicker<Product | DraftLine> }));
const page = pageData<PageData>();
const text = (key: string) => say(`Site.Orders.${key}`);
const refusal = (key: string, ...parts: unknown[]) => stringFormat(say(`Site.Sales.${key}`), ...parts);
const money = (amount: number) => <span className="lz-num">{formatMoney(amount, CURRENCY, reader)}</span>;
const name = (one: Product | DraftLine) => nameIn(reader.language, one);
const FIELDS = ['CustomerName', 'CustomerEmail', 'CustomerLanguage', 'Payment', 'Lines', 'Discount', 'Shipping'] as const;
interface Wrong { fieldId?: string | undefined; message: string }
const quantityId = (product: number) => `quantity-${product}`;
/** As the server has them. */
const MOST = { name: 200, email: 100, lines: 100 };

const COLUMNS: PickerColumn<Product | DraftLine>[] = [
  { id: 'name', title: text('Product'), show: one => <bdi>{name(one)}</bdi> },
  { id: 'available', title: say('Db.Sales.Product.Available'), show: one => <bdi className="lz-num">{formatNumber(one.Available, reader)}</bdi>, atEnd: true },
  { id: 'price', title: say('Db.Sales.Product.Price'), show: one => money(one.Price), atEnd: true },
];
/** What can be sold now. A stopped product that is in the draft already stays chosen. */
const loadProducts: RecordPickerProps<Product | DraftLine>['onLoad'] = async ({ search, skip, take }) => {
  const { Entities = [], TotalCount = 0 } = await ask<ListResponse<Product>>('Sales/Product/List', { ContainsText: search, Skip: skip, Take: take, EqualityFilter: { Status: 'active' }, Sort: [reader.language === 'en' ? 'EnglishName' : 'ArabicName'] });
  return { records: Entities, total: TotalCount };
};

/* A try that is repeated carries the same number, so the same draft is never made twice. */
const requests = new Map<string, string>();
const requestFor = (content: string): string => { if (!requests.has(content)) requests.set(content, crypto.randomUUID()); return requests.get(content)!; };

function DraftEditor({ initial, version, hasDeleted }: { initial: DraftForm; version: number | undefined; hasDeleted: boolean }) {
  const [form, setForm] = useState(initial);
  /** Counts up to empty the fields that hold something which is not a number. */
  const [edition, setEdition] = useState(0);
  const [isChoosing, setChoosing] = useState(false);
  const [errors, setErrors] = useState<Wrong[]>([]);
  const [attempt, setAttempt] = useState(0);
  const [isBusy, setBusy] = useState(false);
  const { CustomerName: customer, CustomerEmail: email, CustomerLanguage: language, Payment: payment, Lines: lines, Discount: discount, Shipping: shipping } = form;
  const change = (part: Partial<DraftForm>) => setForm(now => ({ ...now, ...part }));
  const setLine = (id: number, Quantity: number | null) => setForm(now => ({ ...now, Lines: now.Lines.map(line => (line.ProductId === id ? { ...line, Quantity } : line)) }));
  const errorOf = (id: string) => errors.find(error => error.fieldId === id)?.message;
  const fail = (...found: Wrong[]) => { setErrors(found); setAttempt(count => count + 1); };
  const discard = () => { setForm(initial); setEdition(count => count + 1); setErrors([]); setUnread([]); };
  const sum = draftSums(lines, discount, shipping);
  /** Amounts that hold something which is not one. The fields say so themselves. */
  const [unread, setUnread] = useState<readonly string[]>([]);
  const setAmount = (field: 'Discount' | 'Shipping', value: number | null, isWrong: boolean) => {
    change({ [field]: value });
    setUnread(now => [...now.filter(one => one !== field), ...(isWrong ? [field] : [])]);
  };

  const save = async () => {
    const wrong: Wrong[] = [
      ...(customer.trim() ? [] : [{ fieldId: 'CustomerName', message: refusal('CustomerNeeded', MOST.name) }]),
      ...(payment ? [] : [{ fieldId: 'Payment', message: refusal('PaymentNeeded') }]),
      ...(lines.length > 0 && lines.length <= MOST.lines ? [] : [{ fieldId: 'Lines', message: refusal('InvalidDraftLines', MOST.lines) }]),
      ...lines.filter(line => !line.Quantity).map(line => ({ fieldId: quantityId(line.ProductId), message: stringFormat(text('NoQuantity'), name(line)) })),
      ...(unread.includes('Discount') || (discount ?? 0) > sum.net ? [{ fieldId: 'Discount', message: say('Site.OrderMoney.InvalidDiscount') }] : []),
      ...(unread.includes('Shipping') ? [{ fieldId: 'Shipping', message: say('Site.OrderMoney.InvalidShipping') }] : []),
    ];
    if (wrong.length) return fail(...wrong);
    setBusy(true);
    try {
      const request = { OrderId: page.OrderId, Version: version, CustomerName: customer.trim(), CustomerEmail: email.trim(), CustomerLanguage: language, Payment: payment, Lines: lines.map(({ ProductId, Quantity }) => ({ ProductId, Quantity })), Discount: discount ?? 0, Shipping: shipping ?? 0 };
      const { OrderId } = await ask<ServiceResponse & { OrderId: number }>('Sales/Order/SaveDraft', { ...request, RequestId: requestFor(JSON.stringify(request)) });
      /* Nothing is unsaved any more, so leaving does not ask. */
      flushSync(discard);
      location.assign(new URL(page.OrderId ? `../${OrderId}` : String(OrderId), location.href));
    } catch (error) {
      fail({ message: (error as Error).message, fieldId: error instanceof Refusal ? FIELDS.find(field => field === error.field) : undefined });
      setBusy(false);
    }
  };

  return (
    <>
      <header className="host-record-head">
        <div>
          <h1>{page.OrderId ? <>{text('EditDraft')} <bdi className="lz-num">{page.OrderId}</bdi></> : text('Add')}</h1>
          <p>{text('DraftMeaning')}</p>
        </div>
      </header>
      {hasDeleted ? <Callout tone="warning" title={text('DeletedLines')} /> : null}
      <ErrorSummary errors={errors} attempt={attempt} />
      <div className="host-fields">
        <FormSection title={text('Order')}>
          <Field id="CustomerName" label={say('Db.Sales.Order.CustomerName')} required error={errorOf('CustomerName')}><TextInput maxLength={MOST.name} autoComplete="off" value={customer} onChange={CustomerName => change({ CustomerName })} /></Field>
          <Field id="CustomerEmail" label={say('Db.Sales.Order.CustomerEmail')} hint={text('EmailHint')} error={errorOf('CustomerEmail')}><TextInput type="email" dir="ltr" maxLength={MOST.email} autoComplete="off" value={email} onChange={CustomerEmail => change({ CustomerEmail })} /></Field>
          <Field id="CustomerLanguage" label={say('Db.Sales.Order.CustomerLanguage')} error={errorOf('CustomerLanguage')}><Select items={Object.entries(page.Languages).map(([value, one]) => ({ value, text: one }))} value={language} onChange={chosen => change({ CustomerLanguage: chosen ?? 'ar' })} /></Field>
          <Field id="Payment" label={say('Db.Sales.Order.Payment')} required error={errorOf('Payment')}><Select items={Object.entries(page.Payments).map(([value, one]) => ({ value, text: one }))} placeholder={text('ChoosePayment')} value={payment} onChange={Payment => change({ Payment })} /></Field>
        </FormSection>
        <div className="host-card">
          <div className="host-card-head"><h2 id="lines">{say('Db.Sales.Order.Lines')}</h2><Button id="Lines" onClick={() => setChoosing(true)}><Icon name="plus" />{text('ChooseProducts')}</Button></div>
          {lines.length ? (
            // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a table wider than a phone must scroll with the keyboard
            <section className="host-scroll" aria-labelledby="lines" tabIndex={0}>
              <table className="host-changes">
                <thead><tr><th scope="col">{text('Product')}</th><th scope="col">{say('Db.Sales.OrderLine.Quantity')}</th><th scope="col">{say('Db.Sales.Product.Available')}</th><th scope="col">{say('Db.Sales.OrderLine.Price')}</th><th scope="col">{text('LineTotal')}</th><th scope="col"><span className="lz-sr">{stringFormat(text('Remove'), '')}</span></th></tr></thead>
                <tbody>
                  {lines.map(line => (
                    <tr key={line.ProductId}>
                      <th scope="row"><bdi>{name(line)}</bdi></th>
                      <td className="host-quantity">
                        <Field id={quantityId(line.ProductId)} label={<span className="lz-sr">{stringFormat(text('QuantityOf'), name(line))}</span>} error={errorOf(quantityId(line.ProductId))}
                          hint={(line.Quantity ?? 0) > line.Available ? stringFormat(text('OverAvailable'), formatNumber(line.Available, reader)) : undefined}>
                          <NumberInput key={edition} min={0} decimals={0} steps value={line.Quantity} onChange={(value, problem) => setLine(line.ProductId, problem ? null : value)} />
                        </Field>
                      </td>
                      <td><span className="lz-num">{formatNumber(line.Available, reader)}</span></td>
                      <td>{money(line.Price)}</td>
                      <td>{money(draftSums([line]).net)}</td>
                      <td><IconButton icon="trash" label={stringFormat(text('Remove'), name(line))} onClick={() => change({ Lines: lines.filter(one => one !== line) })} /></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          ) : <EmptyState kind="noData" title={text('NoProducts')} text={text('NoProductsText')} level={3} />}
        </div>
        <FormSection title={say('Site.Refunds.DiscountAndShipping')}>
          <Field id="Discount" label={say('Db.Sales.Order.Discount')} hint={say('Site.Refunds.DiscountHint')} error={errorOf('Discount')}><MoneyInput key={edition} currency={CURRENCY} min={0} value={discount} onChange={(value, problem) => setAmount('Discount', value, problem !== null)} /></Field>
          <Field id="Shipping" label={say('Db.Sales.Order.Shipping')} error={errorOf('Shipping')}><MoneyInput key={edition} currency={CURRENCY} min={0} value={shipping} onChange={(value, problem) => setAmount('Shipping', value, problem !== null)} /></Field>
        </FormSection>
        <section className="host-card" aria-labelledby="summary">
          <h2 id="summary">{text('Summary')}</h2>
          <dl className="host-facts">
            <div><dt>{text('Subtotal')}</dt><dd>{money(sum.net)}</dd></div>
            {sum.discount ? <div><dt>{say('Db.Sales.Order.Discount')}</dt><dd>{money(-sum.discount)}</dd></div> : null}
            <div><dt>{text('Tax')}</dt><dd>{money(sum.tax)}</dd></div>
            {sum.shipping ? <div><dt>{say('Db.Sales.Order.Shipping')}</dt><dd>{money(sum.shipping)}</dd></div> : null}
            <div><dt>{say('Db.Sales.Order.Total')}</dt><dd><strong>{money(sum.total)}</strong></dd></div>
          </dl>
        </section>
      </div>
      <SaveBar dirty={JSON.stringify(form) !== JSON.stringify(initial)} saving={isBusy} saveText={text('SaveDraft')} onSave={() => void save()} onDiscard={discard} />
      <Suspense>
        {isChoosing ? (
          <RecordPicker open title={text('ChooseProducts')} chosen={lines} keyOf={one => String(one.ProductId)} nameOf={name}
            columns={COLUMNS} onLoad={loadProducts}
            onChoose={chosen => { change({ Lines: withChosen(lines, chosen) }); setChoosing(false); }} onClose={() => setChoosing(false)} />
        ) : null}
      </Suspense>
    </>
  );
}

const stored = page.OrderId ? (await ask<OrderState & ServiceResponse>('Sales/Order/State', { OrderId: page.OrderId })).Order : null;
const ids = (stored?.Lines ?? []).flatMap(line => line.ProductId ?? []);
const products = ids.length ? (await ask<ListResponse<Product>>('Sales/Product/List', { EqualityFilter: { ProductId: ids } })).Entities ?? [] : [];
createRoot(document.getElementById('draft')!).render(inPage(
  <DraftEditor initial={stored ? draftOf(stored, products) : { CustomerName: '', CustomerEmail: '', CustomerLanguage: 'ar', Payment: null, Lines: [], Discount: null, Shipping: null }} version={stored?.Version} hasDeleted={stored?.Lines?.some(line => !line.ProductId) ?? false} />,
));
