/** @jsxImportSource react */
import { fromMoment } from '@lozema/core';
import { Button, Callout, CloseButton, ConfirmDialog, DatePicker, Dialog, Field, MoneyInput, Select, TextArea, TextInput } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import { useState, type ReactNode } from 'react';
import { Refusal, say, zone } from '../../Shared/page.tsx';
import { moneyText } from './MoneyFacts.tsx';
import type { Payment, Refund } from './money.ts';
import { CURRENCY } from './orders.ts';

const text = (key: string) => say(`Site.Refunds.${key}`);

/** A step of the money of an order, and what it is about. */
export type MoneyAsking =
  | { step: 'Pay' | 'RequestRefund'; most: number }
  | { step: 'VoidPayment'; payment: Payment }
  | { step: 'ApproveRefund' | 'RefuseRefund' | 'CompleteRefund'; refund: Refund };
interface Answer { Amount?: number | null; Method?: string | null; PaidOn?: string | null; Reference?: string; Reason?: string; PaymentId?: number; RefundId?: number }
/** The fields that each step asks for. */
const FIELDS = {
  Pay: ['Amount', 'Method', 'PaidOn', 'Reference'], RequestRefund: ['Amount', 'Reason'], VoidPayment: ['Reason'], RefuseRefund: ['Reason'], CompleteRefund: ['Method', 'PaidOn', 'Reference'],
} as const;
type FieldName = (typeof FIELDS)[keyof typeof FIELDS][number];
const today = () => fromMoment(new Date().toISOString(), zone).date;

/** Asks for what a step of the money needs. Nothing here moves money, and the text of each step says so. */
export default function MoneyDialog({ asking, methods, usual, onSend, onClose }: {
  asking: MoneyAsking;
  methods: Record<string, string>;
  /** How the customer said to pay. */
  usual: string;
  /** Fails with a message for the person. */
  onSend: (step: string, answer: object) => Promise<unknown>;
  onClose: () => void;
}) {
  const { step } = asking;
  const [amount, setAmount] = useState<number | null>('most' in asking ? asking.most : null);
  const [method, setMethod] = useState<string | null>(usual);
  const [day, setDay] = useState<string | null>(today);
  const [reference, setReference] = useState('');
  const [reason, setReason] = useState('');
  /** Fields with something that is not an amount or a day. They say so themselves. */
  const [wrong, setWrong] = useState<readonly FieldName[]>([]);
  const [errors, setErrors] = useState<Partial<Record<FieldName, string | undefined>>>({});
  const [problem, setProblem] = useState<string | null>(null);
  const [isTouched, setTouched] = useState(false);
  const [isBusy, setBusy] = useState(false);
  const about = 'refund' in asking ? { RefundId: asking.refund.RefundId } : 'payment' in asking ? { PaymentId: asking.payment.PaymentId } : {};
  const title = stringFormat(text(`${step}Question`), ...Object.values(about));
  const amountOf = 'refund' in asking ? asking.refund.Amount : 'payment' in asking ? asking.payment.Amount : null;
  const meaning = <>{text(`${step}Meaning`)}{amountOf === null ? null : <> {text('Amount')}: <strong>{moneyText(amountOf)}</strong></>}</>;
  if (step === 'ApproveRefund') return <ConfirmDialog open title={title} confirmText={text(step)} onCancel={onClose} onConfirm={() => onSend(step, about)}>{meaning}</ConfirmDialog>;

  const fields: readonly FieldName[] = FIELDS[step];
  const touch = (field: FieldName, isWrong = false) => {
    setTouched(true);
    setProblem(null);
    setErrors(now => ({ ...now, [field]: undefined }));
    setWrong(now => (isWrong ? [...now.filter(one => one !== field), field] : now.filter(one => one !== field)));
  };
  const send = async () => {
    if (isBusy || wrong.length) return;
    const missing: Partial<Record<FieldName, string>> = {
      ...(amount ? {} : { Amount: say('Site.OrderMoney.InvalidAmount') }),
      ...(method ? {} : { Method: say('Site.Sales.PaymentNeeded') }),
      ...(day ? {} : { PaidOn: say('Site.OrderMoney.InvalidDay') }),
      ...(reference.trim() || step === 'Pay' ? {} : { Reference: say('Site.OrderMoney.ReferenceNeeded') }),
      ...(reason.trim() ? {} : { Reason: text('ReasonNeeded') }),
    };
    const found = Object.fromEntries(fields.flatMap(field => (missing[field] ? [[field, missing[field]]] : [])));
    if (Object.keys(found).length) return setErrors(found);
    setBusy(true);
    const all: Record<FieldName, string | number | null> = { Amount: amount, Method: method, PaidOn: day, Reference: reference.trim(), Reason: reason.trim() };
    const answer: Answer = { ...about, ...Object.fromEntries(fields.filter(field => all[field]).map(field => [field, all[field]])) };
    try {
      await onSend(step, answer);
    } catch (error) {
      const field = error instanceof Refusal ? fields.find(one => one === error.field) : undefined;
      if (field) setErrors({ [field]: (error as Error).message });
      else setProblem((error as Error).message);
      setBusy(false);
    }
  };
  const shown: Record<FieldName, ReactNode> = {
    Amount: <Field key="Amount" label={text('Amount')} required error={errors.Amount}><MoneyInput currency={CURRENCY} min={0.01} max={'most' in asking ? asking.most : undefined} value={amount} onChange={(value, found) => { setAmount(value); touch('Amount', found !== null); }} /></Field>,
    Method: <Field key="Method" label={text(step === 'Pay' ? 'PaidBy' : 'PaidBackBy')} required error={errors.Method}><Select items={Object.entries(methods).map(([value, name]) => ({ value, text: name }))} value={method} onChange={value => { setMethod(value ?? method); touch('Method'); }} /></Field>,
    PaidOn: <Field key="PaidOn" label={text(step === 'Pay' ? 'PaidOn' : 'PaidBackOn')} required error={errors.PaidOn}><DatePicker max={today()} value={day} onChange={(value, found) => { setDay(value); touch('PaidOn', found !== null); }} /></Field>,
    Reference: <Field key="Reference" label={text('Reference')} hint={text('ReferenceHint')} required={step !== 'Pay'} error={errors.Reference}><TextInput maxLength={100} autoComplete="off" value={reference} onChange={value => { setReference(value); touch('Reference'); }} /></Field>,
    Reason: <Field key="Reason" label={text('Reason')} required error={errors.Reason}><TextArea rows={2} maxLength={200} value={reason} onChange={value => { setReason(value); touch('Reason'); }} /></Field>,
  };
  return (
    <Dialog open title={title} dirty={isTouched} onClose={onClose} onSubmit={() => void send()}
      footer={<><CloseButton /><Button type="submit" variant={step === 'RefuseRefund' || step === 'VoidPayment' ? 'danger' : 'main'} busy={isBusy}>{text(step)}</Button></>}>
      <div className="host-ask">
        {problem ? <Callout tone="danger" title={problem} announce /> : null}
        <p>{meaning}</p>
        {fields.map(field => shown[field])}
      </div>
    </Dialog>
  );
}
