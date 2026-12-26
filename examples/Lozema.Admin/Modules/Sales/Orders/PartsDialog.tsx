/** @jsxImportSource react */
import { Button, Callout, CloseButton, Dialog, Field, NumberInput, Select, TextArea } from '@lozema/react';
import { useEffect, useEffectEvent, useState } from 'react';
import { reader, say } from '../../Shared/page.tsx';
import { BackFacts } from './MoneyFacts.tsx';
import type { MoneyBack } from './money.ts';
import { productName, type Choice, type Part } from './orders.ts';

const text = (key: string) => say(`Site.Orders.${key}`);
export interface Answer { Lines: Part[]; WarehouseId?: number; Reason?: string }

/** Asks how many of each product: to ship, to cancel, to take back or to put back. Refuses nothing itself that only the server can know. */
export default function PartsDialog({ title, meaning, sendText, danger = false, warehouses, choicesIn, startsFull, mayBeNothing = false, reason, onPreview, onSend, onClose }: {
  title: string;
  meaning: string;
  sendText: string;
  danger?: boolean | undefined;
  /** Asked for only when there is more than one. */
  warehouses?: { value: string; text: string }[] | undefined;
  choicesIn: (warehouse: number) => Choice[];
  /** All of it is the usual answer, so it is filled in. */
  startsFull: boolean;
  mayBeNothing?: boolean | undefined;
  reason?: 'needed' | 'optional' | undefined;
  /** What the customer gets back for these quantities. */
  onPreview?: ((lines: Part[]) => Promise<MoneyBack>) | undefined;
  /** Fails with a message for the person. */
  onSend: (answer: Answer) => Promise<unknown>;
  onClose: () => void;
}) {
  const [warehouse, setWarehouse] = useState(warehouses?.[0]?.value ?? '0');
  const [typed, setTyped] = useState<Record<string, number | null>>({});
  /** Fields with something that is not a quantity from none to all. */
  const [wrong, setWrong] = useState<readonly string[]>([]);
  const [why, setWhy] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [isBusy, setBusy] = useState(false);
  const choices = choicesIn(Number(warehouse));
  const keyOf = (line: number) => `${warehouse}-${line}`;
  const quantityOf = ({ line, most }: Choice) => { const known = typed[keyOf(line.OrderLineId)]; return known === undefined ? (startsFull ? most : 0) : (known ?? 0); };

  const isWrong = choices.some(one => wrong.includes(keyOf(one.line.OrderLineId)));
  const linesNow = choices.map(one => ({ OrderLineId: one.line.OrderLineId, Quantity: quantityOf(one) })).filter(one => mayBeNothing || one.Quantity > 0);
  const [back, setBack] = useState<{ of: string; money: MoneyBack } | null>(null);
  const asked = !onPreview || isWrong || !linesNow.length ? '' : JSON.stringify(linesNow);
  const preview = useEffectEvent((lines: string) => onPreview!(JSON.parse(lines) as Part[]));
  useEffect(() => {
    if (!asked) return;
    let isOld = false;
    const timer = setTimeout(() => { preview(asked).then(money => { if (!isOld) setBack({ of: asked, money }); }, () => {}); }, 250);
    return () => { isOld = true; clearTimeout(timer); };
  }, [asked]);

  const send = async () => {
    if (isBusy || isWrong) return;
    if (!linesNow.length) return setProblem(text('ChooseSome'));
    setBusy(true);
    try {
      await onSend({ Lines: linesNow, ...(warehouses ? { WarehouseId: Number(warehouse) } : {}), ...(why.trim() ? { Reason: why.trim() } : {}) });
    } catch (error) {
      setProblem((error as Error).message);
      setBusy(false);
    }
  };
  return (
    <Dialog open title={title} dirty={Object.keys(typed).length > 0 || why !== ''} onClose={onClose} onSubmit={() => void send()}
      footer={<><CloseButton /><Button type="submit" variant={danger ? 'danger' : 'main'} busy={isBusy}>{sendText}</Button></>}>
      <div className="host-ask">
        {problem ? <Callout tone="danger" title={problem} announce /> : null}
        <p>{meaning}</p>
        {warehouses && warehouses.length > 1 ? <Field label={text('Warehouse')}><Select items={warehouses} value={warehouse} onChange={value => setWarehouse(value ?? warehouse)} /></Field> : null}
        {choices.map(one => {
          const key = keyOf(one.line.OrderLineId);
          return (
            <Field key={key} label={productName(one.line, reader.language) ?? text('DeletedProduct')}>
              <NumberInput min={0} max={one.most} decimals={0} steps value={quantityOf(one)} onChange={(value, found) => {
                setTyped(now => ({ ...now, [key]: value }));
                setWrong(now => (found ? [...now.filter(other => other !== key), key] : now.filter(other => other !== key)));
                setProblem(null);
              }} />
            </Field>
          );
        })}
        {/* The sums of other quantities are quieter until the new ones are there. */}
        {asked && back ? <div className="host-fresh" aria-busy={back.of !== asked}><BackFacts back={back.money} /></div> : null}
        {reason ? <Field label={text('Reason')} required={reason === 'needed'}><TextArea rows={2} maxLength={200} value={why} onChange={setWhy} /></Field> : null}
      </div>
    </Dialog>
  );
}
