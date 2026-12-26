/** @jsxImportSource react */
import { formatDate, formatMoney } from '@lozema/core';
import { Badge, Button } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import type { ReactNode } from 'react';
import { momentText, reader, say } from '../../Shared/page.tsx';
import type { MoneyAsking } from './MoneyDialog.tsx';
import { REFUND_TONES, type MoneyBack, type MoneyRights, type Refund } from './money.ts';
import { CURRENCY } from './orders.ts';

const text = (key: string) => say(`Site.Refunds.${key}`);
export const moneyText = (amount: number) => <span className="lz-num">{formatMoney(amount, CURRENCY, reader)}</span>;
export const timeText = (moment: string) => <span className="lz-num lz-ltr">{momentText(moment)}</span>;
/** A day that somebody typed. It has no time and no zone. */
export const dayText = (day: string) => <span className="lz-num lz-ltr">{formatDate(day.slice(0, 10), reader)}</span>;

/** Names with their values below each other, without those that are left out. */
export const Facts = ({ items }: { items: readonly ([name: string, value: ReactNode] | false | null | undefined | '')[] }) => (
  <dl className="host-facts host-sums">{items.map(item => (item ? <div key={item[0]}><dt>{item[0]}</dt><dd>{item[1]}</dd></div> : null))}</dl>
);

/** What a customer gets back, before anybody confirms it. */
export const BackFacts = ({ back }: { back: MoneyBack }) => (
  <Facts items={[
    [text('Goods'), moneyText(back.Net)],
    back.Discount > 0 && [text('DiscountShare'), moneyText(-back.Discount)],
    [text('Tax'), moneyText(back.Tax)],
    back.Shipping > 0 && [text('Shipping'), moneyText(back.Shipping)],
    [text('LowersBy'), <strong key="amount">{moneyText(back.Amount)}</strong>],
    [text('WillRefund'), <strong key="refund">{moneyText(back.Refund)}</strong>],
  ]} />
);

/** A refund with its way so far, and the steps that the reader may take. */
export function RefundItem({ refund, page, onAsk }: { refund: Refund; page: MoneyRights; onAsk: (asking: MoneyAsking) => void }) {
  const { Status: status } = refund;
  const by = (moment: string | undefined, person: string | undefined) => (moment ? <>{timeText(moment)}{person ? <> · <bdi>{person}</bdi></> : null}</> : null);
  const step = (name: 'ApproveRefund' | 'RefuseRefund' | 'CompleteRefund', isMain = false) => <Button key={name} size="sm" variant={isMain ? 'main' : 'quiet'} onClick={() => onAsk({ step: name, refund })}>{text(name)}</Button>;
  const steps = [
    status === 'requested' && page.MayApproveRefunds && refund.MayDecide ? step('ApproveRefund', true) : null,
    status === 'approved' && page.MayCompleteRefunds ? step('CompleteRefund', true) : null,
    (status === 'requested' || status === 'approved') && page.MayApproveRefunds ? step('RefuseRefund') : null,
  ].filter(Boolean);
  return (
    <>
      <h3>{stringFormat(text('Refund'), refund.RefundId)} <Badge tone={REFUND_TONES[status]}>{page.RefundStatuses[status] ?? status}</Badge></h3>
      <Facts items={[
        [text('Amount'), <strong key="amount">{moneyText(refund.Amount)}</strong>],
        [text('Requested'), by(refund.RequestedDate, refund.RequestedBy)],
        refund.Reason && [text('Reason'), <bdi key="reason">{refund.Reason}</bdi>],
        refund.DecidedDate && [text(status === 'refused' ? 'RefusedOn' : 'ApprovedOn'), by(refund.DecidedDate, refund.DecidedBy)],
        refund.DecisionReason && [text('RefusalReason'), <bdi key="refusal">{refund.DecisionReason}</bdi>],
        refund.PaidOn && [text('PaidBackOn'), dayText(refund.PaidOn)],
        refund.Method && [text('PaidBackBy'), page.Payments[refund.Method] ?? refund.Method],
        refund.Reference && [text('Reference'), <bdi key="reference">{refund.Reference}</bdi>],
      ]} />
      {status === 'requested' && page.MayApproveRefunds && !refund.MayDecide ? <p>{say('Site.OrderMoney.NeedsSecondPerson')}</p> : null}
      {steps.length ? <div className="host-actions">{steps}</div> : null}
    </>
  );
}
