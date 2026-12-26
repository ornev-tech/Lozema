/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Badge, Button, Callout, ConfirmDialog, RecordPanel, showToast, type Tone } from '@lozema/react';
import { StatusTracker } from '@lozema/react/content';
import { resolveUrl, stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { lazy, Suspense, useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { ask, momentText, pageData, reader, say } from '../../Shared/page.tsx';
import { BackFacts, moneyText as money } from './MoneyFacts.tsx';
import { OrderMoney } from './OrderMoney.tsx';
import type { Answer } from './PartsDialog.tsx';
import type { MoneyBack } from './money.ts';
import { cancellable, isShort, lineTotal, productName, reservedIn, returnable, shipsFrom, stepBefore, STEPS, TONES, type Order, type OrderLine, type OrderState, type PageData, type Part, type Return, type Shipment, type Warehouse } from './orders.ts';
import { readOrder, takeStep } from './steps.ts';

const PartsDialog = lazy(() => import('./PartsDialog.tsx'));
const page = pageData<PageData>();
const text = (key: string) => say(`Site.Orders.${key}`);
const number = (value: number) => <span className="lz-num">{formatNumber(value, reader)}</span>;
const time = (moment: string) => <span className="lz-num lz-ltr">{momentText(moment)}</span>;
const warehouseName = (one: Warehouse) => (reader.language === 'en' ? one.EnglishName : null) ?? one.ArabicName;
const RETURN_TONES: Record<string, Tone> = { expected: 'info', received: 'warning', inspected: 'warning', approved: 'success', refused: 'neutral' };
/** Columns that say something only when a line has some of it. */
const PARTS = ['Reserved', 'Shipped', 'Cancelled', 'Returned'] as const satisfies readonly (keyof OrderLine)[];

type Asking = { what: 'ship' | 'cancel' | 'return' } | { what: 'inspect' | 'approve' | 'refuse'; of: Return };

/** Where the order stands beside the list it was opened from. */
export interface Beside {
  onChange: (order: Order) => void;
  onClose: () => void;
  onPrevious?: (() => void) | undefined;
  onNext?: (() => void) | undefined;
}

/** What an approved return gives back. When it cannot be read, the approval still says what it does. */
function ReturnBack({ load }: { load: () => Promise<MoneyBack> }) {
  const [back, setBack] = useState<MoneyBack | null>(null);
  const read = useEffectEvent(load);
  useEffect(() => { read().then(setBack, () => {}); }, []);
  return back ? <BackFacts back={back} /> : null;
}

/** An order and every step it can take. It is a page of its own, or a panel beside the list. */
export function OrderView({ initial, beside }: { initial: OrderState; beside?: Beside }) {
  const [state, setState] = useState(initial);
  const [asking, setAsking] = useState<Asking | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const { Order: order, Shipments: shipments, Returns: returns } = state;
  const lines = order.Lines ?? [];
  const before = stepBefore(state);
  const underway = shipments.filter(one => !one.DeliveredDate);
  const nameOf = (id: number) => { const found = lines.find(line => line.OrderLineId === id); return (found && productName(found, reader.language)) ?? text('DeletedProduct'); };
  const placeOf = (id: number) => { const found = state.Warehouses.find(one => one.WarehouseId === id); return found ? warehouseName(found) : ''; };

  const done = (now: OrderState, message?: string) => {
    setState(now);
    beside?.onChange(now.Order);
    setProblem(null);
    setAsking(null);
    const back = message === undefined && order.Status !== now.Order.Status && stepBefore(now) === order.Status;
    showToast(message ?? (order.Status === now.Order.Status ? text('Saved') : stringFormat(text('NowIs'), page.Statuses[now.Order.Status])),
      back ? { action: { text: text('Undo'), run: () => void go('StepBack', {}, now) } } : {});
  };
  const go = async (step: string, more: { ShipmentId?: number } = {}, from: OrderState = state) => {
    try {
      const now = await takeStep(step, from.Order, more);
      done(now);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };
  /** For a dialog, which shows what went wrong itself. */
  const answer = async (step: string, more: Answer | { ReturnId: number; Lines?: Part[] }) => {
    const now = await takeStep(step, order, more);
    const changed = 'ReturnId' in more ? now.Returns.find(one => one.ReturnId === more.ReturnId) : undefined;
    done(now, changed && stringFormat(text('ReturnSaved'), page.ReturnStatuses[changed.Status]));
  };
  const goReturn = async (step: string, of: Return) => { try { await answer(step, { ReturnId: of.ReturnId }); } catch (error) { setProblem((error as Error).message); } };
  const reload = async () => {
    try {
      const now = await readOrder(order.OrderId);
      setState(now);
      beside?.onChange(now.Order);
      setProblem(null);
    } catch (error) {
      setProblem((error as Error).message);
    }
  };

  const main = !page.MayChange ? null
    : order.Status === 'new' ? <Button variant="main" onClick={() => go('Confirm')}>{text('Confirm')}</Button>
    : order.Status === 'confirmed' ? <Button variant="main" onClick={() => go('StartPacking')}>{text('StartPacking')}</Button>
    : order.Status === 'packing' && state.Reservations.length > 0 ? <Button variant="main" onClick={() => setAsking({ what: 'ship' })}>{text('Ship')}</Button>
    : order.Status === 'shipped' && underway.length === 1 ? <Button variant="main" onClick={() => go('Deliver', { ShipmentId: underway[0]!.ShipmentId })}>{text('ConfirmDelivery')}</Button> : null;
  const shown = PARTS.filter(part => lines.some(line => line[part]));
  const at = STEPS.indexOf(order.Status);

  const goods = (parts: readonly Part[], isInspected = false, isApproved = false) => (
    <ul>{parts.map(part => <li key={part.OrderLineId}><bdi>{nameOf(part.OrderLineId)}</bdi> · {stringFormat(isInspected ? text('Sellable') : text('Quantity'), ...(isInspected ? [part.Sellable, part.Quantity] : [part.Quantity]).map(one => formatNumber(one ?? 0, reader)))}{isInspected && part.Damaged ? <> · {stringFormat(say(`Site.Refunds.${isApproved ? 'InQuarantine' : 'Damaged'}`), formatNumber(part.Damaged, reader))}</> : null}</li>)}</ul>
  );
  const shipmentItem = (one: Shipment) => (
    <li key={one.ShipmentId}>
      <h3>{stringFormat(text('Shipment'), one.ShipmentId)} <Badge tone={one.DeliveredDate ? 'success' : 'info'}>{text(one.DeliveredDate ? 'Delivered' : 'OnTheWay')}</Badge></h3>
      <p><bdi>{placeOf(one.WarehouseId)}</bdi> · {text('ShippedOn')} {time(one.ShippedDate)}{one.ShippedBy ? <> · <bdi>{one.ShippedBy}</bdi></> : null}</p>
      {one.DeliveredDate ? <p>{text('Delivered')} {time(one.DeliveredDate)}{one.DeliveredBy ? <> · <bdi>{one.DeliveredBy}</bdi></> : null}</p> : null}
      {goods(one.Lines)}
      {page.MayChange && !one.DeliveredDate ? <div className="host-actions"><Button size="sm" onClick={() => go('Deliver', { ShipmentId: one.ShipmentId })}>{text('ConfirmDelivery')}</Button></div> : null}
    </li>
  );
  const returnItem = (one: Return) => {
    const isOpen = one.Status === 'expected' || one.Status === 'received' || one.Status === 'inspected';
    const steps: ReactNode[] = [
      page.MayReturn && one.Status === 'expected' ? <Button key="receive" size="sm" onClick={() => goReturn('ReceiveReturn', one)}>{text('Receive')}</Button> : null,
      page.MayReturn && one.Status === 'received' ? <Button key="inspect" size="sm" onClick={() => setAsking({ what: 'inspect', of: one })}>{text('Inspect')}</Button> : null,
      page.MayApproveReturns && one.Status === 'inspected' ? <Button key="approve" size="sm" onClick={() => setAsking({ what: 'approve', of: one })}>{text('Approve')}</Button> : null,
      page.MayApproveReturns && isOpen ? <Button key="refuse" size="sm" variant="quiet" onClick={() => setAsking({ what: 'refuse', of: one })}>{text('Refuse')}</Button> : null,
    ].filter(Boolean);
    return (
      <li key={one.ReturnId}>
        <h3>{stringFormat(text('Return'), one.ReturnId)} <Badge tone={RETURN_TONES[one.Status]}>{page.ReturnStatuses[one.Status] ?? one.Status}</Badge></h3>
        <p><bdi>{placeOf(one.WarehouseId)}</bdi> · {time(one.InsertDate)}{one.DecidedBy ? <> · <bdi>{one.DecidedBy}</bdi></> : null}</p>
        {one.Reason ? <p>{text('Reason')}: <bdi>{one.Reason}</bdi></p> : null}
        {goods(one.Lines, one.Status === 'inspected' || one.Status === 'approved', one.Status === 'approved')}
        {steps.length ? <div className="host-actions">{steps}</div> : null}
      </li>
    );
  };

  const close = () => setAsking(null);
  const previewOf = (of: { Lines: Part[] } | { ReturnId: number }) => ask<MoneyBack & ServiceResponse>('Sales/OrderMoney/Preview', { OrderId: order.OrderId, ...of });
  const places = (all: readonly Warehouse[]) => all.map(one => ({ value: String(one.WarehouseId), text: warehouseName(one) }));
  const dialog = () => {
    if (!asking) return null;
    if (asking.what === 'ship') return <PartsDialog title={text('Ship')} meaning={text('ShipMeaning')} sendText={text('Ship')} warehouses={places(shipsFrom(state))} choicesIn={warehouse => reservedIn(state, warehouse)} startsFull onSend={parts => answer('Ship', parts)} onClose={close} />;
    if (asking.what === 'cancel') return <PartsDialog title={stringFormat(text('CancelQuestion'), order.OrderId)} meaning={text('CancelMeaning')} sendText={text('Cancel')} danger choicesIn={() => cancellable(state)} startsFull reason="optional" onPreview={order.Status === 'new' ? undefined : Lines => previewOf({ Lines })} onSend={parts => answer('Cancel', parts)} onClose={close} />;
    if (asking.what === 'return') return <PartsDialog title={text('AddReturn')} meaning={text('ReturnMeaning')} sendText={text('AddReturn')} warehouses={places(state.Warehouses.filter(one => one.IsActive))} choicesIn={() => returnable(state)} startsFull={false} reason="needed" onPreview={Lines => previewOf({ Lines })} onSend={parts => answer('ExpectReturn', parts)} onClose={close} />;
    if (!('of' in asking)) return null;
    const { what, of } = asking;
    if (what === 'inspect') return <PartsDialog title={text('Inspect')} meaning={text('InspectMeaning')} sendText={text('Inspect')} choicesIn={() => of.Lines.flatMap(part => { const line = lines.find(one => one.OrderLineId === part.OrderLineId); return line ? [{ line, most: part.Quantity }] : []; })} startsFull mayBeNothing onSend={parts => answer('InspectReturn', { ...parts, ReturnId: of.ReturnId })} onClose={close} />;
    const [name, step] = what === 'approve' ? ['Approve', 'ApproveReturn'] : ['Refuse', 'RefuseReturn'];
    return (
      <ConfirmDialog open danger={what === 'refuse'} title={stringFormat(text(`${name}Question`), of.ReturnId)} confirmText={text(name!)} cancelText={text('KeepReturn')} onCancel={close} onConfirm={() => answer(step!, { ReturnId: of.ReturnId })}>
        {text(`${name}Meaning`)}
        {what === 'approve' ? <ReturnBack load={() => previewOf({ ReturnId: of.ReturnId })} /> : null}
      </ConfirmDialog>
    );
  };

  const actions = (
    <div className="host-filter-ends">
      {page.MayReturn && returnable(state).length ? <Button onClick={() => setAsking({ what: 'return' })}>{text('AddReturn')}</Button> : null}
      {page.MayCancel && cancellable(state).length ? <Button onClick={() => setAsking({ what: 'cancel' })}>{text('Cancel')}</Button> : null}
      {page.MayEdit && order.Status === 'new' ? <a className="lz-btn" href={resolveUrl(`~/orders/${order.OrderId}/edit`)}>{text('EditDraft')}</a> : null}
      {page.MayChange && before ? <Button onClick={() => go('StepBack')}>{stringFormat(text('BackTo'), page.Statuses[before])}</Button> : null}
      {main}
    </div>
  );
  const who = <><bdi>{order.CustomerName}</bdi> · {time(order.OrderDate)} · <a href={resolveUrl(`~/orders/${order.OrderId}/messages`)}>{say('Site.CustomerNotices.Messages')}</a></>;
  const content = (
    <>
      {problem ? <Callout tone="danger" title={text('NotSaved')} announce actions={<Button size="sm" onClick={reload}>{text('Reload')}</Button>}>{problem}</Callout> : null}
      {isShort(state) ? <Callout tone="warning" title={text('MissingTitle')} actions={page.MayChange ? <Button size="sm" onClick={() => go('ReserveMissing')}>{text('ReserveMissing')}</Button> : undefined}>{text('MissingMeaning')}</Callout> : null}
      <section className="host-card">
        {order.Status === 'cancelled' ? <Callout tone="warning" title={text('Cancelled')}>{text('CancelledMeaning')}</Callout>
          : <StatusTracker label={text('Progress')} steps={STEPS.map((step, i) => ({ id: step, label: page.Statuses[step] ?? step, state: i < at || order.Status === 'done' ? 'done' : i === at ? 'current' : 'todo' }))} />}
      </section>
      <div className="host-two">
        <div className={shipments.length || returns.length ? 'host-card host-full' : 'host-card'}>
          <h2 id="lines">{say('Db.Sales.Order.Lines')}</h2>
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a table wider than a phone must scroll with the keyboard */}
          <section className="host-scroll" aria-labelledby="lines" tabIndex={0}>
            <table className="host-changes">
              <thead><tr><th scope="col">{text('Product')}</th>{(['Quantity', ...shown, 'Price'] as const).map(field => <th key={field} scope="col">{say(`Db.Sales.OrderLine.${field}`)}</th>)}<th scope="col">{text('LineTotal')}</th></tr></thead>
              <tbody>
                {lines.map(line => (
                  <tr key={line.OrderLineId}><th scope="row"><bdi>{productName(line, reader.language) ?? text('DeletedProduct')}</bdi></th><td>{number(line.Quantity)}</td>{shown.map(part => <td key={part}>{number(line[part] ?? 0)}</td>)}<td>{money(line.Price)}</td><td>{money(lineTotal(line))}</td></tr>
                ))}
              </tbody>
            </table>
          </section>
        </div>
        <OrderMoney state={state} page={page} onState={now => done(now, text('Saved'))} />
        {shipments.length ? <section className="host-card" aria-labelledby="shipments"><h2 id="shipments">{text('Shipments')}</h2><ul className="host-parcels">{shipments.map(shipmentItem)}</ul></section> : null}
        {returns.length ? <section className="host-card" aria-labelledby="returns"><h2 id="returns">{text('Returns')}</h2><ul className="host-parcels">{returns.map(returnItem)}</ul></section> : null}
      </div>
      <Suspense>{dialog()}</Suspense>
    </>
  );
  if (beside) {
    const { onClose, onPrevious, onNext } = beside;
    return (
      <RecordPanel level={2} title={`${text('Order')} ${order.OrderId}`} status={<Badge tone={TONES[order.Status]}>{page.Statuses[order.Status] ?? order.Status}</Badge>} onClose={onClose} onPrevious={onPrevious} onNext={onNext}>
        <div className="host-beside-parts">
          <div className="host-record-head"><p>{who} · <a href={resolveUrl(`~/orders/${order.OrderId}`)}>{text('OpenPage')}</a></p>{actions}</div>
          {content}
        </div>
      </RecordPanel>
    );
  }
  return (
    <>
      <header className="host-record-head">
        <div>
          <h1>{text('Order')} <bdi className="lz-num">{order.OrderId}</bdi></h1>
          <p>{who}</p>
        </div>
        {actions}
      </header>
      {content}
    </>
  );
}
