/** @jsxImportSource react */
import { Callout, RecordPanel, Skeleton } from '@lozema/react';
import { useEffect, useEffectEvent, useState } from 'react';
import { say } from '../../Shared/page.tsx';
import type { OrderState } from './orders.ts';
import { OrderView, type Beside } from './OrderView.tsx';
import { readOrder } from './steps.ts';

/** One order beside the list. It is read when it is opened, so it is newer than its row. */
export default function OrderBeside({ id, ...beside }: Beside & { id: number }) {
  const [state, setState] = useState<OrderState | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const found = useEffectEvent((now: OrderState) => { setState(now); beside.onChange(now.Order); });
  useEffect(() => {
    let isHere = true;
    readOrder(id).then(now => { if (isHere) found(now); }, (error: Error) => { if (isHere) setProblem(error.message); });
    return () => { isHere = false; };
  }, [id]);
  if (state) return <OrderView initial={state} beside={beside} />;
  const { onClose, onPrevious, onNext } = beside;
  return (
    <RecordPanel level={2} title={`${say('Site.Orders.Order')} ${id}`} onClose={onClose} onPrevious={onPrevious} onNext={onNext}>
      {problem ? <Callout tone="danger" title={problem} announce /> : <Skeleton shape="record" />}
    </RecordPanel>
  );
}
