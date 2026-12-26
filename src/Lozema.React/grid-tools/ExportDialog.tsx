/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { useState } from 'react';
import { Button, Callout, Checkbox, CheckboxGroup, CloseButton, Dialog, Field, IconButton, RadioGroup, Spinner, useReader } from '../index';
import { usePanelWords } from './panelWords';
import { fill } from './words';

export type ExportRows = 'all' | 'page' | 'chosen';
export interface ExportChoice {
  rows: ExportRows;
  /** The columns in their order. */
  columns: string[];
  format: 'xlsx' | 'csv';
  hasTotals: boolean;
}
export interface ExportDialogProps {
  open: boolean;
  title?: string | undefined;
  /** How many rows each choice has. One that is left out is not offered, and one with 0 rows cannot be chosen. */
  rows: Partial<Record<ExportRows, number>>;
  /** Every column that a file can have. */
  columns: readonly { id: string; title: string }[];
  /** Those that the list shows, in its order. */
  shown: readonly string[];
  /** The most rows that the server puts into one file. */
  most?: number | undefined;
  /** Offers a last row with the totals. */
  canTotal?: boolean | undefined;
  /** Makes the file. The server decides again what this person may read. When it fails, the message of the error is shown and the choices stay. */
  onExport: (choice: ExportChoice, signal: AbortSignal) => Promise<unknown>;
  onClose: () => void;
}

/** Asks which rows, which columns and which type of file. */
export function ExportDialog({ open, ...props }: ExportDialogProps) {
  return open ? <Choices {...props} /> : null;
}

function Choices({ title, rows: counts, columns, shown, most, canTotal = false, onExport, onClose }: Omit<ExportDialogProps, 'open'>) {
  const words = usePanelWords();
  const reader = useReader();
  const offered = (['chosen', 'page', 'all'] as const).filter(one => counts[one] !== undefined);
  const [rows, setRows] = useState<ExportRows>(counts.chosen ? 'chosen' : 'all');
  const [which, setWhich] = useState<'shown' | 'every' | 'pick'>('shown');
  const [picked, setPicked] = useState<readonly string[]>(shown);
  const [format, setFormat] = useState<ExportChoice['format']>('xlsx');
  const [hasTotals, setTotals] = useState(false);
  const [running, setRunning] = useState<AbortController | null>(null);
  const [failed, setFailed] = useState<string | null>(null);
  const [needsColumn, setNeedsColumn] = useState(false);
  const isTooMany = most !== undefined && (counts[rows] ?? 0) > most;

  const save = async () => {
    if (running || isTooMany) return;
    const wanted = which === 'shown' ? [...shown] : columns.map(one => one.id).filter(id => which === 'every' || picked.includes(id));
    setNeedsColumn(!wanted.length);
    if (!wanted.length) return;
    const stop = new AbortController();
    setRunning(stop);
    setFailed(null);
    try {
      await onExport({ rows, columns: wanted, format, hasTotals: canTotal && hasTotals }, stop.signal);
      if (!stop.signal.aborted) onClose();
    } catch (error) {
      if (stop.signal.aborted) return;
      setFailed(error instanceof Error ? error.message : String(error));
      setRunning(null);
    }
  };
  const close = () => { running?.abort(); onClose(); };
  const names = { chosen: words.chosenRows, page: words.page, all: words.all };
  return (
    <Dialog open title={title ?? words.exportList} onClose={close} onSubmit={() => void save()}
      footer={<><Button type="submit" variant="main" icon="download" busy={running !== null} aria-disabled={isTooMany || undefined}>{words.export}</Button><CloseButton /></>}>
      <div className="lz-export">
        {failed === null ? null : <Callout tone="danger" title={words.failed} announce>{failed}</Callout>}
        <output className="lz-export-state">{running ? <><Spinner />{words.preparing}</> : null}</output>
        <Field group label={words.rows} error={isTooMany ? fill(words.most, formatNumber(most, reader)) : null}>
          <RadioGroup value={rows} disabled={running !== null} onChange={setRows}
            items={offered.map(one => ({ value: one, text: <>{names[one]} <bdi className="lz-num lz-muted">{fill(words.count, formatNumber(counts[one]!, reader))}</bdi></>, disabled: !counts[one] }))} />
        </Field>
        <Field group label={words.which}>
          <RadioGroup value={which} disabled={running !== null} onChange={next => { setWhich(next); setNeedsColumn(false); }} items={[{ value: 'shown', text: words.shown }, { value: 'every', text: words.every }, { value: 'pick', text: words.pick }]} />
        </Field>
        {which === 'pick' ? <Field group label={words.pick} error={needsColumn ? words.needColumn : null}><CheckboxGroup selectAll row disabled={running !== null} value={picked} onChange={next => { setPicked(next); setNeedsColumn(false); }} items={columns.map(one => ({ value: one.id, text: one.title }))} /></Field> : null}
        <Field group label={words.format}>
          <RadioGroup value={format} disabled={running !== null} onChange={setFormat} items={[{ value: 'xlsx', text: words.xlsx, hint: words.xlsxHint }, { value: 'csv', text: words.csv, hint: words.csvHint }]} />
        </Field>
        {canTotal ? <Checkbox label={words.totals} checked={hasTotals} disabled={running !== null} onChange={setTotals} /> : null}
      </div>
    </Dialog>
  );
}

/** Opens the dialog. What the list shows is asked for at that moment. */
export function ExportButton({ props, iconOnly = false }: { props: () => Omit<ExportDialogProps, 'open' | 'onClose'>; iconOnly?: boolean | undefined }) {
  const words = usePanelWords();
  const [opened, setOpened] = useState<Omit<ExportDialogProps, 'open' | 'onClose'> | null>(null);
  const button = { icon: 'download', 'aria-haspopup': 'dialog', onClick: () => setOpened(props()) } as const;
  return (
    <>
      {iconOnly ? <IconButton {...button} label={words.export} /> : <Button {...button}>{words.export}</Button>}
      {opened ? <ExportDialog open {...opened} onClose={() => setOpened(null)} /> : null}
    </>
  );
}
