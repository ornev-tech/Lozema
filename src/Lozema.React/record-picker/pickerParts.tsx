/** @jsxImportSource react */
/* The parts of RecordPicker that few people open. They are a file of their own and load with their tab. */
import { formatNumber } from '@lozema/core';
import { lazy, Suspense, useEffect, useEffectEvent, useRef, useState, type ReactNode } from 'react';
import { announce, Button, Callout, CopyButton, EmptyState, Field, IconButton, ProgressBar, Spinner, Tabs, TextArea, useReader } from '../index';
import { isFilterComplete, type FilterCondition, type FilterField, type FilterGroup } from '../conditions/conditions';
import { ConditionFilter } from '../filter-set/filter-set';
import { inParts, missingOf, readCodes } from './codes';
import type { PickerColumn, RecordPickerProps } from './RecordPicker';
import { usePartWords } from './words';

export { isFilterComplete } from '../conditions/conditions';

const FilterBuilder = lazy(async () => ({ default: (await import('../advanced-choices/advanced-choices')).FilterBuilder }));
const PAUSE = 400;

interface CodesProps<T> {
  onFind: NonNullable<RecordPickerProps<T>['onFindCodes']>;
  keyOf: (record: T) => string;
  blocked: RecordPickerProps<T>['blocked'];
  chosen: readonly T[];
  onAdd: (records: T[]) => void;
}
interface Result {
  added: number;
  twice: string[];
  refused: string[];
  unknown: string[];
}

/** Finds a column of codes on the server, in parts, and says what became of each. */
function CodesPart<T>({ onFind, keyOf, blocked, chosen, onAdd }: CodesProps<T>) {
  const words = usePartWords();
  const reader = useReader();
  const [text, setText] = useState('');
  const [run, setRun] = useState<{ codes: string[]; twice: string[]; found: { code: string; record: T }[]; done: number; hasFailed: boolean } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [error, setError] = useState<string | null>(null);
  const control = useRef<AbortController | null>(null);
  useEffect(() => () => control.current?.abort(), []);
  const number = (value: number) => formatNumber(value, reader);
  const count = (words_: string, value: number) => words_.replace('#', number(value));

  const search = async (from: NonNullable<typeof run>) => {
    const own = new AbortController();
    control.current = own;
    let now = { ...from, hasFailed: false };
    setRun(now);
    try {
      for (const part of inParts(from.codes.slice(from.done))) {
        const found = await onFind(part, own.signal);
        if (own.signal.aborted) return;
        now = { ...now, found: [...now.found, ...found], done: now.done + part.length };
        setRun(now);
      }
    } catch {
      /* What was found stays, and the search goes on from there. */
      if (!own.signal.aborted) setRun({ ...now, hasFailed: true });
      return;
    }
    const known = new Set(chosen.map(keyOf));
    const refused = now.found.filter(({ record }) => blocked?.(record) !== undefined);
    const fresh = now.found.flatMap(({ record }) => {
      if (known.has(keyOf(record)) || blocked?.(record) !== undefined) return [];
      known.add(keyOf(record));
      return [record];
    });
    const unknown = missingOf(now.codes, now.found);
    setRun(null);
    setResult({ added: fresh.length, twice: now.twice, refused: refused.map(one => one.code), unknown });
    if (fresh.length) onAdd(fresh);
    announce([count(words.added, fresh.length), ...(unknown.length ? [count(words.unknown, unknown.length)] : [])].join('. '));
  };
  const start = () => {
    const { codes, twice } = readCodes(text);
    setResult(null);
    setError(codes.length ? null : words.noCodes);
    if (codes.length) void search({ codes, twice, found: [], done: 0, hasFailed: false });
  };
  const isBusy = run !== null && !run.hasFailed;
  const list = (title: string, codes: readonly string[]) => (codes.length ? (
    <section className="lz-picker-codes" aria-label={count(title, codes.length)}>
      <div><strong>{count(title, codes.length)}</strong><CopyButton value={codes.join('\n')} label={`${words.copy}: ${count(title, codes.length)}`} /></div>
      {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a long list scrolls, and the keyboard must reach it */}
      <pre className="lz-num" tabIndex={0}>{codes.join('\n')}</pre>
    </section>
  ) : null);
  return (
    <div className="lz-picker">
      <Field label={words.paste} hint={words.pasteHint} error={error}><TextArea rows={6} dir="auto" readOnly={isBusy} value={text} onChange={next => { setText(next); setError(null); }} /></Field>
      <div><Button icon="search" busy={isBusy} onClick={start}>{words.find}</Button></div>
      {run ? <ProgressBar label={words.finding.replace('#', number(run.done)).replace('$', number(run.codes.length))} value={run.done} max={run.codes.length} /> : null}
      {run?.hasFailed ? <Callout tone="danger" title={words.failed} announce><Button size="sm" onClick={() => void search(run)}>{words.again}</Button></Callout> : null}
      {result ? (
        <>
          <p><strong>{count(words.added, result.added)}</strong></p>
          {list(words.unknown, result.unknown)}
          {list(words.refused, result.refused)}
          {list(words.twice, result.twice)}
        </>
      ) : null}
    </div>
  );
}

interface ChosenProps<T> {
  records: readonly T[];
  columns: readonly PickerColumn<T>[];
  keyOf: (record: T) => string;
  nameOf: (record: T) => string;
  pageSize: number;
  onChange: (records: readonly T[]) => void;
}

/** All that is chosen, page by page, to look through and to take away. */
function ChosenPart<T>({ records, columns, keyOf, nameOf, pageSize, onChange }: ChosenProps<T>) {
  const words = usePartWords();
  const reader = useReader();
  const [skipped, setSkipped] = useState(0);
  const body = useRef<HTMLTableSectionElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const focusAt = useRef<number | null>(null);
  /* The row that moves up takes the focus of the one that was taken away. */
  useEffect(() => {
    const at = focusAt.current;
    if (at === null) return;
    focusAt.current = null;
    const buttons = body.current?.querySelectorAll<HTMLElement>('button') ?? [];
    (buttons[Math.min(at, buttons.length - 1)] ?? box.current)?.focus();
  });
  const number = (value: number) => formatNumber(value, reader);
  const skip = Math.min(skipped, Math.max(0, Math.floor((records.length - 1) / pageSize) * pageSize));
  const isLast = skip + pageSize >= records.length;
  return (
    <div className="lz-picker" ref={box} tabIndex={-1}>
      {records.length ? (
        <>
          <div className="lz-picker-rows">
            <table>
              <thead><tr>{columns.map(column => <th key={column.id} scope="col" className={column.atEnd ? 'lz-at-end' : undefined}>{column.title}</th>)}<th><span className="lz-sr">{words.remove.replace('#', '')}</span></th></tr></thead>
              <tbody ref={body}>
                {records.slice(skip, skip + pageSize).map((record, at) => (
                  <tr key={keyOf(record)}>
                    {columns.map(column => <td key={column.id} className={column.atEnd ? 'lz-at-end' : undefined}>{column.show(record)}</td>)}
                    <td className="lz-at-end"><IconButton size="sm" variant="quiet" icon="x" label={words.remove.replace('#', nameOf(record))} onClick={() => { focusAt.current = at; onChange(records.filter(one => one !== record)); }} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div className="lz-picker-pages">
            <output className="lz-muted">{[skip + 1, Math.min(skip + pageSize, records.length), records.length].reduce((all, value) => all.replace('#', number(value)), words.place)}</output>
            <Button size="sm" onClick={() => { focusAt.current = 0; onChange([]); }}>{words.removeAll}</Button>
            <IconButton icon="back" label={words.before} aria-disabled={!skip || undefined} onClick={() => setSkipped(Math.max(0, skip - pageSize))} />
            <IconButton icon="next" label={words.after} aria-disabled={isLast || undefined} onClick={() => { if (!isLast) setSkipped(skip + pageSize); }} />
          </div>
        </>
      ) : <EmptyState kind="noData" level={3} title={words.none} text={words.noneText} />}
    </div>
  );
}

interface RuleProps<T> {
  fields: readonly FilterField[];
  value: FilterGroup;
  onChange: (value: FilterGroup) => void;
  showProblems: boolean;
  onLoad: RecordPickerProps<T>['onLoad'];
}

/** Conditions in place of single records, with the number of records that fit now. */
function RulePart<T>({ fields, value, onChange, showProblems, onLoad }: RuleProps<T>) {
  const words = usePartWords();
  const reader = useReader();
  const [fits, setFits] = useState<{ rule: FilterGroup; total: number } | null>(null);
  const canAsk = value.rules.length > 0 && isFilterComplete(value);
  const ask = useEffectEvent(async (rule: FilterGroup, signal: AbortSignal) => {
    try {
      const { total } = await onLoad({ search: '', skip: 0, take: 1, signal, rule });
      if (!signal.aborted) setFits({ rule, total });
    } catch {
      /* The number only helps to choose. Without it the conditions still work. */
    }
  });
  useEffect(() => {
    if (!canAsk) return undefined;
    const own = new AbortController();
    const timer = setTimeout(() => void ask(value, own.signal), PAUSE);
    return () => {
      clearTimeout(timer);
      own.abort();
    };
  }, [value, canAsk]);
  return (
    <div className="lz-picker">
      <p className="lz-muted">{words.ruleHint}</p>
      <Suspense fallback={<Spinner label={words.loading} />}><FilterBuilder fields={fields} value={value} onChange={onChange} showProblems={showProblems} texts={{ none: words.none }} /></Suspense>
      <output>{!value.rules.length ? null : !canAsk ? words.unfinished : fits?.rule === value ? words.matches.replace('#', formatNumber(fits.total, reader)) : null}</output>
    </div>
  );
}

interface TabsProps<T> extends Pick<RecordPickerProps<T>, 'onFindCodes' | 'ruleFields' | 'blocked'>, Pick<ChosenProps<T>, 'columns' | 'keyOf' | 'nameOf' | 'pageSize'>, Pick<RuleProps<T>, 'showProblems' | 'onLoad'> {
  title: string;
  tab: string;
  onTab: (tab: string) => void;
  list: ReactNode;
  chosen: readonly T[];
  onChosen: (records: readonly T[]) => void;
  rule: FilterGroup;
  onRule: (rule: FilterGroup) => void;
}

/** The list, and beside it the other ways to choose. */
export function PickerTabs<T>({ title, tab, onTab, list, chosen, onChosen, onFindCodes, ruleFields, blocked, columns, keyOf, nameOf, pageSize, showProblems, onLoad, rule, onRule }: TabsProps<T>) {
  const words = usePartWords();
  const box = useRef<HTMLDivElement>(null);
  /* The dialog opened before this was there, so its first field takes the focus now. */
  useEffect(() => box.current?.querySelector<HTMLElement>('input')?.focus(), []);
  return (
    <div ref={box}>
      <Tabs label={title} selected={tab} onSelect={onTab} items={[
        { id: 'list', label: words.list, content: list },
        ...(onFindCodes ? [{ id: 'codes', label: words.codes, content: <CodesPart onFind={onFindCodes} keyOf={keyOf} blocked={blocked} chosen={chosen} onAdd={found => onChosen([...chosen, ...found])} /> }] : []),
        ...(ruleFields ? [{ id: 'rule', label: words.rule, count: rule.rules.length || undefined, content: <RulePart fields={ruleFields} value={rule} onChange={onRule} showProblems={showProblems} onLoad={onLoad} /> }] : []),
        { id: 'chosen', label: words.chosen, count: chosen.length || undefined, content: <ChosenPart records={chosen} columns={columns} keyOf={keyOf} nameOf={nameOf} pageSize={pageSize} onChange={onChosen} /> },
      ]} />
    </div>
  );
}

/** A filter for each field above the list, to include or leave out. */
export function PickerFilters({ fields, value, onChange }: { fields: readonly FilterField[]; value: readonly FilterCondition[]; onChange: (value: FilterCondition[]) => void }) {
  const words = usePartWords();
  return (
    <fieldset className="lz-picker-filters">
      <legend className="lz-sr">{words.filters}</legend>
      {fields.map(field => (
        <Field key={field.name} group label={field.text}>
          <ConditionFilter field={field} value={value.find(one => one.field === field.name) ?? null} onChange={next => onChange([...value.filter(one => one.field !== field.name), ...(next ? [next] : [])])} />
        </Field>
      ))}
    </fieldset>
  );
}
