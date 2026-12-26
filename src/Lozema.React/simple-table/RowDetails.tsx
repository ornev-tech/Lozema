/** @jsxImportSource react */
import { useEffect, useEffectEvent, useState, type ReactNode } from 'react';
import { Button, Callout, Spinner, useTexts } from '../index';
import { useWords } from './words';

export interface TableDetails<Row, Data = unknown> {
  /** What stands under an open row. `data` is the answer of `load`. */
  content: (row: Row, data: Data) => ReactNode;
  /** Runs when a row is opened for the first time. Stop the request when `signal` says so. */
  load?: ((row: Row, signal: AbortSignal) => Promise<Data>) | undefined;
  /** Says that there is nothing to show. An empty list counts as nothing already. */
  isEmpty?: ((data: Data) => boolean) | undefined;
  /** Rows without details have no button. */
  has?: ((row: Row) => boolean) | undefined;
}
/** What came for each row. It stays while the table does, so a row that is opened again shows it at once. */
export type Loaded = Map<string, unknown>;

export function RowDetails<Row>({ id, row, details, loaded }: { id: string; row: Row; details: TableDetails<Row>; loaded: Loaded }) {
  const words = useWords();
  const texts = useTexts();
  const [state, setState] = useState<'loading' | 'failed' | 'ready'>(details.load && !loaded.has(id) ? 'loading' : 'ready');
  const load = useEffectEvent((signal: AbortSignal) => details.load!(row, signal));
  useEffect(() => {
    if (state !== 'loading') return undefined;
    const stop = new AbortController();
    load(stop.signal).then(data => {
      if (stop.signal.aborted) return;
      loaded.set(id, data);
      setState('ready');
    }).catch(() => { if (!stop.signal.aborted) setState('failed'); });
    return () => stop.abort();
  }, [state, id, loaded]);
  if (state === 'loading') return <Spinner label={words.loading} />;
  if (state === 'failed') return <Callout tone="danger" title={words.failed} announce actions={<Button size="sm" onClick={() => setState('loading')}>{texts.tryAgain}</Button>} />;
  const data = loaded.get(id);
  return details.load && (details.isEmpty?.(data) ?? (Array.isArray(data) && data.length === 0)) ? <p className="lz-muted">{words.nothing}</p> : details.content(row, data);
}
