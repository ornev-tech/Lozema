/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { Button, Callout, CloseButton, Dialog, Field, NumberInput, Select, showToast, Skeleton, TextArea } from '@lozema/react';
import { resolveUrl, stringFormat, type ServiceResponse } from '@serenity-is/corelib';
import { useCallback, useEffect, useState } from 'react';
import { ask, reader, say } from '../../Shared/page.tsx';
import { nameIn, type Product } from './products.ts';

interface Level { WarehouseId: number; ArabicName: string; EnglishName?: string; IsDefault: boolean; OnHand: number; Reserved: number; Available: number; Quarantined: number }
interface Stock extends ServiceResponse { Warehouses: Level[]; OnHand: number; Reserved: number; Available: number; Quarantined: number }
/** The last two are for damaged goods, which lie apart. */
type Action = 'Receive' | 'Count' | 'Transfer' | 'Restore' | 'Scrap';

const text = (key: string) => say(`Site.Inventory.${key}`);
const number = (value: number) => <span className="lz-num">{formatNumber(value, reader)}</span>;
const nameOf = (one: Level) => nameIn(reader.language, one);

/** Every action is a movement in the ledger, so it is saved at once and not with the rest of the page. */
function StockDialog({ action, product, levels: warehouses, onDone, onClose }: { action: Action; product: Product; levels: readonly Level[]; onDone: (now: Stock) => void; onClose: () => void }) {
  const isApart = action === 'Restore' || action === 'Scrap';
  const levels = isApart ? warehouses.filter(one => one.Quarantined > 0) : warehouses;
  const [from, setFrom] = useState(String((action === 'Transfer' ? levels.find(one => one.Available > 0) ?? levels[0]! : levels[0]!).WarehouseId));
  const others = levels.filter(one => String(one.WarehouseId) !== from);
  const [chosenTo, setTo] = useState<string | null>(null);
  const to = others.some(one => String(one.WarehouseId) === chosenTo) ? chosenTo : String(others[0]?.WarehouseId);
  const [quantity, setQuantity] = useState<number | null>(null);
  const [isWrong, setIsWrong] = useState(false);
  const [reason, setReason] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  /* The same for every try from this dialog, so goods that came in once are counted once. */
  const [request] = useState(() => crypto.randomUUID());
  const level = levels.find(one => String(one.WarehouseId) === from)!;
  const items = (all: readonly Level[]) => all.map(one => ({ value: String(one.WarehouseId), text: nameOf(one) }));

  const send = async () => {
    if (isBusy || isWrong) return;
    if (quantity === null) return setProblem(text('EnterQuantity'));
    setBusy(true);
    try {
      const now = await ask<Stock>(`Inventory/Stock/${action}`, {
        RequestId: request, ProductId: product.ProductId, WarehouseId: level.WarehouseId, Quantity: quantity,
        ...(action === 'Transfer' ? { ToWarehouseId: Number(to) } : {}), ...(action === 'Count' ? { Was: level.OnHand } : {}), ...(reason.trim() ? { Reason: reason.trim() } : {}),
      });
      showToast(text('Saved'));
      onDone(now);
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open title={text(action)} dirty={quantity !== null || reason !== ''} onClose={onClose} onSubmit={() => void send()}
      footer={<><CloseButton /><Button type="submit" variant={action === 'Scrap' ? 'danger' : 'main'} busy={isBusy}>{text('Save')}</Button></>}>
      <div className="host-ask">
        {problem ? <Callout tone="danger" title={problem} announce /> : null}
        <p>{text(`${action}Meaning`)}</p>
        <Field label={text(action === 'Transfer' ? 'FromWarehouse' : 'Warehouse')} hint={isApart ? stringFormat(text('InQuarantine'), formatNumber(level.Quarantined, reader)) : stringFormat(text('InThisWarehouse'), formatNumber(level.OnHand, reader), formatNumber(level.Available, reader))}>
          <Select items={items(levels)} value={from} onChange={value => { setFrom(value ?? from); setProblem(null); }} />
        </Field>
        {action === 'Transfer' ? <Field label={text('ToWarehouse')}><Select items={items(others)} value={to} onChange={setTo} /></Field> : null}
        <Field label={text(action === 'Count' ? 'Counted' : 'Quantity')} required>
          <NumberInput decimals={0} min={action === 'Count' ? level.Reserved : 1} max={isApart ? level.Quarantined : action === 'Transfer' ? Math.max(1, level.Available) : 1_000_000} value={quantity} onChange={(value, found) => { setQuantity(value); setIsWrong(found !== null); setProblem(null); }} />
        </Field>
        <Field label={text('Reason')} required={action === 'Count' || isApart}><TextArea rows={2} maxLength={200} value={reason} onChange={setReason} /></Field>
      </div>
    </Dialog>
  );
}

/** What each warehouse has of a product, and what may be done with it. */
export default function ProductStock({ product, mayChange, maySeeMovements }: { product: Product; mayChange: boolean; maySeeMovements: boolean }) {
  const [stock, setStock] = useState<Stock | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [action, setAction] = useState<Action | null>(null);
  const { ProductId: id } = product;
  const load = useCallback(() => ask<Stock>('Inventory/Stock/OfProduct', { ProductId: id }).then(found => { setStock(found); setProblem(null); }, (error: Error) => setProblem(error.message)), [id]);
  useEffect(() => { void load(); }, [load]);
  if (problem) return <Callout tone="danger" title={text('NotRead')} announce actions={<Button size="sm" onClick={load}>{text('TryAgain')}</Button>}>{problem}</Callout>;
  if (!stock) return <Skeleton />;
  const levels = stock.Warehouses;
  const actions: Action[] = ['Receive', 'Count', ...(levels.length > 1 && stock.Available > 0 ? ['Transfer' as const] : []), ...(stock.Quarantined > 0 ? (['Restore', 'Scrap'] as const) : [])];
  const parts = (['OnHand', 'Reserved', 'Available', ...(stock.Quarantined > 0 ? (['Quarantined'] as const) : [])] as const);
  return (
    <div className="host-ask">
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a table wider than a phone must scroll with the keyboard */}
      <section className="host-scroll" aria-label={text('Warehouses')} tabIndex={0}>
        <table className="host-changes">
          <thead><tr><th scope="col">{text('Warehouse')}</th>{parts.map(part => <th key={part} scope="col">{text(part)}</th>)}</tr></thead>
          <tbody>{levels.map(one => <tr key={one.WarehouseId}><th scope="row"><bdi>{nameOf(one)}</bdi></th>{parts.map(part => <td key={part}>{number(one[part])}</td>)}</tr>)}</tbody>
          {levels.length > 1 ? <tfoot><tr><th scope="row">{text('Total')}</th>{parts.map(part => <td key={part}>{part === 'Available' ? <strong>{number(stock[part])}</strong> : number(stock[part])}</td>)}</tr></tfoot> : null}
        </table>
      </section>
      <div className="host-actions">
        {mayChange ? actions.map(one => <Button key={one} onClick={() => setAction(one)}>{text(one)}</Button>) : null}
        {maySeeMovements ? <a className="lz-btn lz-btn-quiet" href={resolveUrl(`~/stock-movements?q=${encodeURIComponent(product.Code)}`)}>{text('MovementsOf')}</a> : null}
      </div>
      {action ? <StockDialog action={action} product={product} levels={levels} onDone={now => { setStock(now); setAction(null); }} onClose={() => setAction(null)} /> : null}
    </div>
  );
}
