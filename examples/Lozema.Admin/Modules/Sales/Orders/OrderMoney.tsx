/** @jsxImportSource react */
import { Badge, Button, Callout } from '@lozema/react';
import { ItemList } from '@lozema/react/content';
import { lazy, Suspense, useState } from 'react';
import { say } from '../../Shared/page.tsx';
import type { MoneyAsking } from './MoneyDialog.tsx';
import { dayText, Facts, moneyText, RefundItem, timeText } from './MoneyFacts.tsx';
import { sums, type MoneyEntry } from './money.ts';
import type { OrderState, PageData } from './orders.ts';
import { takeStep } from './steps.ts';

const MoneyDialog = lazy(() => import('./MoneyDialog.tsx'));
const text = (key: string) => say(`Site.Refunds.${key}`);

/** What the order costs, what changed it, what was paid and what goes back. The amount that was agreed never changes; everything after it stands apart. */
export function OrderMoney({ state, page, onState }: { state: OrderState; page: PageData; onState: (now: OrderState) => void }) {
  const [asking, setAsking] = useState<MoneyAsking | null>(null);
  const { Order: order, Money: money } = state;
  const { net, discount, tax, shipping } = sums(order);
  const isDraft = order.Status === 'new';
  const hasChanged = money.Adjusted !== money.Original;
  const open = page.MayRecordPayments && !isDraft;
  const payments = money.Payments;
  const nameOf = ({ Kind, Id, ReturnId }: MoneyEntry) => {
    const kind = page.MoneyKinds[Kind] ?? Kind;
    return ReturnId ? `${kind} ${ReturnId}` : Kind === 'cancel' ? kind : `${kind} ${Id}`;
  };
  return (
    <>
      <section className="host-card" aria-labelledby="summary">
        <h2 id="summary">{text('Title')}</h2>
        <Facts items={[
          [say('Site.Orders.Subtotal'), moneyText(net)],
          discount > 0 && [say('Db.Sales.Order.Discount'), moneyText(-discount)],
          [text('Tax'), moneyText(tax)],
          shipping > 0 && [say('Db.Sales.Order.Shipping'), moneyText(shipping)],
          [text(isDraft ? 'Total' : 'Original'), <strong key="original">{moneyText(money.Original)}</strong>],
        ]} />
        {hasChanged ? (
          <Facts items={[
            money.Cancelled > 0 && [text('Cancelled'), moneyText(-money.Cancelled)],
            money.Returned > 0 && [text('Returned'), moneyText(-money.Returned)],
            money.ShippingBack > 0 && [text('ShippingBack'), moneyText(-money.ShippingBack)],
            [text('Adjusted'), <strong key="adjusted">{moneyText(money.Adjusted)}</strong>],
          ]} />
        ) : null}
        <Facts items={[
          [say('Db.Sales.Order.Payment'), page.Payments[order.Payment] ?? order.Payment],
          !isDraft && [text('Paid'), moneyText(money.Paid)],
          money.Refunded > 0 && [text('Refunded'), moneyText(money.Refunded)],
          money.Requested > 0 && [text('WaitsForApproval'), moneyText(money.Requested)],
          money.Approved > 0 && [text('WaitsForPaying'), moneyText(money.Approved)],
          !isDraft && [text('Outstanding'), <strong key="outstanding">{moneyText(money.Outstanding)}</strong>],
        ]} />
        {money.Unclaimed > 0 ? (
          <Callout tone="warning" title={text('Unclaimed')} actions={open ? <Button size="sm" onClick={() => setAsking({ step: 'RequestRefund', most: money.Unclaimed })}>{text('RequestRefund')}</Button> : undefined}>{moneyText(money.Unclaimed)}</Callout>
        ) : null}
        {open && money.Outstanding > 0 && order.Status !== 'cancelled' ? <div className="host-actions"><Button size="sm" onClick={() => setAsking({ step: 'Pay', most: money.Outstanding })}>{text('Pay')}</Button></div> : null}
      </section>
      {payments.length ? (
        <section className="host-card" aria-labelledby="payments">
          <h2 id="payments">{text('Payments')}</h2>
          <ItemList items={payments.map(one => ({
            id: String(one.PaymentId), title: page.Payments[one.Method] ?? one.Method, value: one.IsVoided ? <><s>{moneyText(one.Amount)}</s> <Badge>{text('Voided')}</Badge></> : moneyText(one.Amount),
            text: <>{dayText(one.PaidOn)}{one.Reference ? <> · <bdi className="lz-num">{one.Reference}</bdi></> : null}</>,
            actions: open && !one.IsVoided ? <Button size="sm" variant="quiet" onClick={() => setAsking({ step: 'VoidPayment', payment: one })}>{text('VoidPayment')}</Button> : undefined,
          }))} />
        </section>
      ) : null}
      {money.Refunds.length ? (
        <section className="host-card" aria-labelledby="refunds">
          <h2 id="refunds">{text('Refunds')}</h2>
          <ul className="host-parcels">{money.Refunds.map(one => <li key={one.RefundId}><RefundItem refund={one} page={page} onAsk={setAsking} /></li>)}</ul>
        </section>
      ) : null}
      {money.History.length ? (
        <section className="host-card" aria-labelledby="money-history">
          <h2 id="money-history">{text('History')}</h2>
          <ItemList items={money.History.map((one, at) => ({
            id: `${one.Kind}-${one.Id}-${at}`, title: nameOf(one), value: moneyText(one.Amount),
            text: <>{timeText(one.Time)} · <bdi>{one.Person ?? text('System')}</bdi>{one.Method ? <> · {page.Payments[one.Method] ?? one.Method}</> : null}{one.Reference ? <> · <bdi className="lz-num">{one.Reference}</bdi></> : null}{one.Reason ? <><br />{text('Reason')}: <bdi>{one.Reason}</bdi></> : null}</>,
          }))} />
        </section>
      ) : null}
      <Suspense>
        {asking ? <MoneyDialog asking={asking} methods={page.Payments} usual={order.Payment} onClose={() => setAsking(null)} onSend={async (step, answer) => { const now = await takeStep(step, order, answer, 'money'); setAsking(null); onState(now); }} /> : null}
      </Suspense>
    </>
  );
}
