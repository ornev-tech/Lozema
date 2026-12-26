/** @jsxImportSource react */
import { arrowStep, compareTexts, formatNumber, isRtl, type Language } from '@lozema/core';
import { useEffect, useMemo, useRef, useState, type FocusEvent, type KeyboardEvent } from 'react';
import { Button, Callout, EmptyState, Field, Icon, Select, useReader } from '../index';
import { makePivot, pivotCsv, recordsAt, type PivotField, type PivotLayout, type PivotLine, type PivotPlace, type PivotRow } from './pivot';

const words = {
  ar: { rows: 'الصفوف', second: 'ثم حسب', column: 'الأعمدة', measure: 'القيم', none: 'بدون', count: 'عدد السجلات', sum: 'مجموع #', total: 'الإجمالي', empty: 'فارغ', download: 'تنزيل CSV', tooMany: 'هذا الحقل له قيم كثيرة (#) ولا يصلح للأعمدة. ضعه في الصفوف.' },
  en: { rows: 'Rows', second: 'Then by', column: 'Columns', measure: 'Values', none: 'None', count: 'Number of records', sum: 'Sum of #', total: 'Total', empty: 'Empty', download: 'Download CSV', tooMany: 'This field has too many values (#) for columns. Put it in the rows.' },
} satisfies Record<Language, Record<string, string>>;
/** More columns than this cannot be read. */
const MOST = 50;

export interface PivotTableProps {
  /** What is summarized: "Orders of this month". It names the table and the file. */
  label: string;
  records: readonly PivotRow[];
  fields: readonly PivotField[];
  value: PivotLayout;
  onChange: (value: PivotLayout) => void;
  /** When a server has already added up the records: the field that says how many a row stands for, and what they are called, such as "Number of orders". */
  count?: { field: string; title: string } | undefined;
  /** Writes a sum, such as an amount of money. `measure` is `null` for a count. */
  format?: ((value: number, measure: string | null) => string) | undefined;
  /** Makes every number a button. Gives the records behind it, and their place for a page that asks a server. */
  onOpen?: ((records: PivotRow[], place: PivotPlace) => void) | undefined;
}

/** Summarizes records by one or two fields down and one across. The person chooses the fields. */
export function PivotTable({ label, records, fields, value, onChange, count, format, onOpen }: PivotTableProps) {
  const reader = useReader();
  const w = words[reader.language];
  const [closed, setClosed] = useState<readonly (string | null)[]>([]);
  const counted = count?.field ?? null;
  const pivot = useMemo(() => makePivot(records, fields, value, compareTexts(reader.language), counted), [records, fields, value, reader, counted]);
  const [first = '', second = ''] = value.rows;
  const groups = fields.filter(field => field.kind === 'group');
  const titleOf = (id: string) => fields.find(field => field.id === id)?.title ?? id;
  const items = (used: readonly (string | null)[]) => groups.filter(field => !used.includes(field.id)).map(field => ({ value: field.id, text: field.title }));
  const none = { value: '', text: w.none };
  const isTooWide = pivot.columns.length > MOST;
  const show = (number: number | null) => <bdi className="lz-num">{number === null ? '–' : format ? format(number, value.measure) : formatNumber(number, reader)}</bdi>;
  /* The numbers are one stop of the Tab key. Arrows move between them. */
  const table = useRef<HTMLTableElement>(null);
  const stop = useRef<HTMLButtonElement>(null);
  const setStops = () => {
    const buttons = [...(table.current?.querySelectorAll<HTMLButtonElement>('td button') ?? [])];
    if (!stop.current || !buttons.includes(stop.current)) stop.current = buttons[0] ?? null;
    for (const button of buttons) button.tabIndex = button === stop.current ? 0 : -1;
  };
  /* After every change, because lines open and close. */
  useEffect(setStops);
  const enter = (event: FocusEvent<HTMLTableElement>) => {
    if (!event.target.matches('td button')) return;
    stop.current = event.target as unknown as HTMLButtonElement;
    setStops();
  };
  const keys = (event: KeyboardEvent<HTMLTableElement>) => {
    const cell = (event.target as HTMLElement).closest('td');
    const row = cell?.closest('tr');
    if (!cell || !row) return;
    const along = arrowStep(event.key, isRtl(cell) ? 'rtl' : 'ltr');
    const down = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    if (!along && !down) return;
    event.preventDefault();
    const lines = [...event.currentTarget.rows];
    /* Empty places are passed over. */
    for (let [line, at] = [lines.indexOf(row) + down, cell.cellIndex + along]; ; line += down, at += along) {
      const next = lines[line]?.cells[at];
      if (!next) return;
      const button = next.matches('td') ? next.querySelector('button') : null;
      if (button) return button.focus();
    }
  };
  const numberAt = (number: number | null, place: PivotPlace) => (onOpen && number !== null ? <button type="button" className="lz-pivot-number" onClick={() => onOpen(recordsAt(records, value, place), place)}>{show(number)}</button> : show(number));
  const cells = ({ cells: list, total }: Pick<PivotLine, 'cells' | 'total'>, rows: PivotPlace['rows']) => (
    <>
      {list.map((cell, at) => <td key={at}>{numberAt(cell, { rows, column: pivot.columns[at]?.value ?? null })}</td>)}
      <td className="lz-pivot-total">{numberAt(total, { rows })}</td>
    </>
  );
  const save = () => {
    const url = URL.createObjectURL(new Blob([pivotCsv(pivot, value.rows.map(titleOf), w)], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = `${label}.csv`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };
  return (
    <div className="lz-pivot">
      <div className="lz-pivot-fields">
        <Field label={w.rows}><Select value={first} items={items([second, value.column])} onChange={next => {
          if (!next) return;
          setClosed([]);
          onChange({ ...value, rows: [next, ...(second ? [second] : [])] });
        }} /></Field>
        <Field label={w.second}><Select value={second} items={[none, ...items([first, value.column])]} onChange={next => onChange({ ...value, rows: next ? [first, next] : [first] })} /></Field>
        <Field label={w.column}><Select value={value.column ?? ''} items={[none, ...items([first, second])]} onChange={next => onChange({ ...value, column: next || null })} /></Field>
        <Field label={w.measure}><Select value={value.measure ?? ''} items={[{ value: '', text: count?.title ?? w.count }, ...fields.filter(field => field.kind === 'number').map(field => ({ value: field.id, text: w.sum.replace('#', field.title) }))]} onChange={next => onChange({ ...value, measure: next || null })} /></Field>
        <Button icon="download" aria-disabled={!records.length || undefined} onClick={() => {
          if (records.length) save();
        }}>{w.download}</Button>
      </div>
      {!records.length ? <EmptyState kind="noData" level={3} /> : isTooWide ? <Callout tone="warning" title={w.tooMany.replace('#', formatNumber(pivot.columns.length, reader))} announce /> : (
        // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a wide table is scrolled with the keys
        <section className="lz-pivot-table" tabIndex={0} aria-label={label}>
          {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys belong to the buttons in it */}
          <table ref={table} onFocus={enter} onKeyDown={keys}>
            <thead>
              <tr>
                <th scope="col">{value.rows.map(titleOf).join(' / ')}</th>
                {pivot.columns.map(column => <th key={column.value} scope="col"><bdi>{column.text ?? w.empty}</bdi></th>)}
                <th scope="col">{w.total}</th>
              </tr>
            </thead>
            {pivot.lines.map(outer => {
              const isOpen = !closed.includes(outer.value);
              return (
                <tbody key={outer.value}>
                  <tr className={second ? 'lz-pivot-group' : undefined}>
                    <th scope={second ? 'rowgroup' : 'row'}>
                      {second ? (
                        <button type="button" aria-expanded={isOpen} onClick={() => setClosed(isOpen ? [...closed, outer.value] : closed.filter(one => one !== outer.value))}>
                          <Icon name={isOpen ? 'down' : 'next'} /><bdi>{outer.text ?? w.empty}</bdi>
                        </button>
                      ) : <bdi>{outer.text ?? w.empty}</bdi>}
                    </th>
                    {cells(outer, [outer.value])}
                  </tr>
                  {second && isOpen ? outer.lines.map(inner => <tr key={inner.value} className="lz-pivot-inner"><th scope="row"><bdi>{inner.text ?? w.empty}</bdi></th>{cells(inner, [outer.value, inner.value])}</tr>) : null}
                </tbody>
              );
            })}
            <tfoot><tr><th scope="row">{w.total}</th>{cells({ cells: pivot.totals, total: pivot.total }, [])}</tr></tfoot>
          </table>
        </section>
      )}
    </div>
  );
}
