/** @jsxImportSource react */
import { formatNumber } from '@lozema/core';
import { lazy, Suspense, useEffect, useEffectEvent, useId, useRef, useState, type KeyboardEvent, type MouseEvent, type ReactNode } from 'react';
import { announce, Button, Callout, Checkbox, CloseButton, Dialog, EmptyState, IconButton, Spinner, Tags, TextInput, useReader } from '../index';
import type { FilterCondition, FilterField, FilterGroup } from '../conditions/conditions';
import { useWords } from './words';

export interface PickerColumn<T> {
  id: string;
  title: string;
  /** What stands in the cell. Numbers, codes and dates belong in `<bdi className="lz-num">`. */
  show: (record: T) => ReactNode;
  /** For amounts: at the end of the cell. */
  atEnd?: boolean | undefined;
}
export interface PickerPage<T> {
  records: readonly T[];
  /** All records that the search finds. */
  total: number;
}
export interface PickerRequest {
  search: string;
  skip: number;
  take: number;
  signal: AbortSignal;
  /** Of the filters above the list. All of them hold together. `toCriteria({ match: 'all', rules: filters }, fields)` makes a request of them. */
  filters?: readonly FilterCondition[];
  /** Of the tab with conditions, to count what fits. */
  rule?: FilterGroup;
}
/** What was chosen, one by one and by condition. */
export interface PickerAnswer<T> {
  records: T[];
  /** `null` without conditions. */
  rule: FilterGroup | null;
}
export interface RecordPickerProps<T> {
  open: boolean;
  /** Says what is chosen: "Choose products" */
  title: string;
  columns: readonly PickerColumn<T>[];
  /** Asks the server for one page. The search is its own, so it can read every field. */
  onLoad: (request: PickerRequest) => Promise<PickerPage<T>>;
  keyOf: (record: T) => string;
  /** The name for a screen reader and for the list of what is chosen. */
  nameOf: (record: T) => string;
  /** `false`: one record only. */
  multiple?: boolean | undefined;
  /** Why a record cannot be chosen, such as "Already in this role". It is shown with the reason. Nothing for all others. */
  blocked?: ((record: T) => string | undefined) | undefined;
  /** Chosen when it opens. */
  chosen?: readonly T[] | undefined;
  pageSize?: number | undefined;
  /** What to look for: "Name or code" */
  placeholder?: string | undefined;
  /** Opens a tab where a column of codes can be pasted. It gets up to 500 codes at once and answers with those that the person may see; the others count as unknown. */
  onFindCodes?: ((codes: string[], signal: AbortSignal) => Promise<readonly { code: string; record: T }[]>) | undefined;
  /** Shows a filter for each of these fields above the list, to include or leave out. */
  filterFields?: readonly FilterField[] | undefined;
  /** Opens a tab where records are chosen by condition. Read the answer with `onAnswer`. */
  ruleFields?: readonly FilterField[] | undefined;
  /** The conditions when it opens. */
  rule?: FilterGroup | null | undefined;
  onChoose?: ((records: T[]) => void) | undefined;
  /** As `onChoose`, with the conditions. */
  onAnswer?: ((answer: PickerAnswer<T>) => void) | undefined;
  onClose: () => void;
}
const PAUSE = 250;
const NO_RULE: FilterGroup = { match: 'all', rules: [] };

/* A plain list stays as light as before. */
const parts = () => import('./pickerParts');
const PickerTabs = lazy(async () => ({ default: (await parts()).PickerTabs })) as typeof import('./pickerParts').PickerTabs;
const PickerFilters = lazy(async () => ({ default: (await parts()).PickerFilters }));

/** Chooses records from a list that is too long for a field. What is chosen stays chosen while the person searches and turns pages. */
export function RecordPicker<T>({ open, ...props }: RecordPickerProps<T>) {
  return open ? <OpenPicker {...props} /> : null;
}

function OpenPicker<T>({ title, columns, onLoad, keyOf, nameOf, multiple = true, blocked, chosen: first = [], pageSize = 10, placeholder, onFindCodes, filterFields, ruleFields, rule: firstRule, onChoose, onAnswer, onClose }: Omit<RecordPickerProps<T>, 'open'>) {
  const words = useWords();
  const reader = useReader();
  const group = useId();
  const [text, setText] = useState('');
  const [asked, setAsked] = useState<{ search: string; skip: number; again: number; filters: readonly FilterCondition[] }>({ search: '', skip: 0, again: 0, filters: [] });
  const [answer, setAnswer] = useState<{ to: typeof asked; page: PickerPage<T> | null } | null>(null);
  const [chosen, setChosen] = useState<readonly T[]>(first);
  const [rule, setRule] = useState<FilterGroup>(firstRule ?? NO_RULE);
  const [hasRuleProblem, setRuleProblem] = useState(false);
  const [tab, setTab] = useState('list');
  const [stop, setStop] = useState<string | null>(null);
  const body = useRef<HTMLTableSectionElement>(null);
  const number = (value: number) => formatNumber(value, reader);

  const load = useEffectEvent(onLoad);
  useEffect(() => {
    const control = new AbortController();
    load({ search: asked.search, skip: asked.skip, take: pageSize, signal: control.signal, ...(asked.filters.length ? { filters: asked.filters } : {}) }).then(
      page => {
        if (!control.signal.aborted) setAnswer({ to: asked, page });
      },
      () => {
        if (!control.signal.aborted) setAnswer({ to: asked, page: null });
      },
    );
    return () => control.abort();
  }, [asked, pageSize]);
  /* A search starts when the person stops typing, and always at the first page. */
  useEffect(() => {
    if (text.trim() === asked.search) return undefined;
    const timer = setTimeout(() => setAsked({ ...asked, search: text.trim(), skip: 0, again: 0 }), PAUSE);
    return () => clearTimeout(timer);
  }, [text, asked]);

  /* The rows of the last answer stay until the next one is there. */
  const page = answer?.page;
  const isLoading = answer?.to !== asked;
  const records = page?.records ?? [];
  const keys = new Set(chosen.map(keyOf));
  const has = (record: T) => keys.has(keyOf(record));
  const isOut = (record: T) => blocked?.(record) !== undefined;
  const open = records.filter(record => !isOut(record));
  const on = open.filter(has).length;
  const say = (list: readonly T[]) => {
    setChosen(list);
    if (multiple) announce(words.count.replace('#', number(list.length)));
  };
  const set = (record: T, isOn: boolean) => say(!multiple ? [record] : isOn ? [...chosen, record] : chosen.filter(one => keyOf(one) !== keyOf(record)));
  const confirm = async () => {
    const hasRule = rule.rules.length > 0;
    const all = [...chosen];
    if (hasRule && !(await parts()).isFilterComplete(rule)) {
      setRuleProblem(true);
      setTab('rule');
    } else if (all.length || hasRule) {
      onChoose?.(all);
      onAnswer?.({ records: all, rule: hasRule ? rule : null });
    } else announce(words.needOne);
  };

  /* The Tab key enters the rows once. Arrow keys go from row to row. */
  const stopAt = open.some(record => keyOf(record) === stop) ? stop : open[0] ? keyOf(open[0]) : null;
  const move = (event: KeyboardEvent<HTMLTableSectionElement>) => {
    const boxes = [...(body.current?.querySelectorAll<HTMLInputElement>('input:not(:disabled)') ?? [])];
    const at = boxes.indexOf(event.target as HTMLInputElement);
    const to = { ArrowDown: at + 1, ArrowUp: at - 1, Home: 0, End: boxes.length - 1 }[event.key];
    if (at < 0 || to === undefined) return;
    event.preventDefault();
    boxes[to]?.focus();
  };
  const press = (event: MouseEvent, record: T) => {
    /* The box and its label answer for themselves, and a marked text is copied, not pressed. */
    if ((event.target as Element).closest('label, input, a, button') || getSelection()?.toString()) return;
    if (!isOut(record)) set(record, !has(record));
  };

  const total = page?.total ?? 0;
  const turn = (skip: number) => setAsked({ ...asked, skip });
  const isLast = asked.skip + pageSize >= total;
  const hasTabs = multiple && Boolean(onFindCodes ?? ruleFields ?? filterFields);
  const waiting = <Spinner label={words.loading} />;
  const list = (
    <div className="lz-picker">
      <TextInput type="search" aria-label={words.search} placeholder={placeholder ?? words.search} value={text} onChange={setText} onKeyDown={event => {
        /* Enter looks for the text at once and does not close the dialog. */
        if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
        event.preventDefault();
        if (text.trim() !== asked.search) setAsked({ ...asked, search: text.trim(), skip: 0, again: 0 });
      }} />
      {filterFields?.length ? <Suspense fallback={waiting}><PickerFilters fields={filterFields} value={asked.filters} onChange={filters => setAsked({ ...asked, filters, skip: 0, again: 0 })} /></Suspense> : null}
      {multiple && !hasTabs && chosen.length ? <Tags label={words.chosen} items={chosen.map(record => ({ value: keyOf(record), text: nameOf(record) }))} onRemove={key => say(chosen.filter(record => keyOf(record) !== key))} /> : null}
      {answer && !page && !isLoading ? <Callout tone="danger" title={words.failed} announce><Button size="sm" onClick={() => setAsked({ ...asked, again: asked.again + 1 })}>{words.again}</Button></Callout> : !page ? waiting : !records.length ? <EmptyState kind="noResults" level={3} title={words.nothing} text={words.nothingText} /> : (
        <div className="lz-picker-rows" aria-busy={isLoading}>
          <table aria-label={title}>
            <thead>
              <tr>
                <th scope="col">{multiple ? <Checkbox label={<span className="lz-sr">{words.all}</span>} checked={on > 0 && on === open.length} mixed={on > 0 && on < open.length} disabled={!open.length} onChange={isOn => say([...chosen.filter(one => !open.some(record => keyOf(record) === keyOf(one))), ...(isOn ? open : [])])} /> : <span className="lz-sr">{words.choose}</span>}</th>
                {columns.map(column => <th key={column.id} scope="col" className={column.atEnd ? 'lz-at-end' : undefined}>{column.title}</th>)}
              </tr>
            </thead>
            {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys belong to the boxes in the rows */}
            <tbody ref={body} onKeyDown={move}>
              {records.map(record => {
                const key = keyOf(record);
                const reason = blocked?.(record);
                return (
                  // oxlint-disable-next-line jsx-a11y/click-events-have-key-events, jsx-a11y/no-noninteractive-element-interactions -- a larger place for the pointer; the box in the row does the same
                  <tr key={key} className={has(record) ? 'lz-picker-on' : undefined} onClick={event => press(event, record)}>
                    <td><label className="lz-check"><input type={multiple ? 'checkbox' : 'radio'} name={multiple ? undefined : group} className="lz-check-box" aria-label={[nameOf(record), reason].filter(Boolean).join(', ')} checked={has(record)} disabled={reason !== undefined} tabIndex={key === stopAt ? 0 : -1} onFocus={() => setStop(key)} onChange={event => set(record, event.target.checked)} /></label></td>
                    {columns.map((column, index) => <td key={column.id} className={column.atEnd ? 'lz-at-end' : undefined}>{column.show(record)}{index === 0 && reason ? <span className="lz-field-hint">{reason}</span> : null}</td>)}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
      {total > 0 ? (
        <div className="lz-picker-pages">
          <output className="lz-muted">{[asked.skip + 1, Math.min(asked.skip + pageSize, total), total].reduce((all, value) => all.replace('#', number(value)), words.place)}</output>
          <IconButton icon="back" label={words.before} aria-disabled={!asked.skip || undefined} onClick={() => asked.skip && turn(Math.max(0, asked.skip - pageSize))} />
          <IconButton icon="next" label={words.after} aria-disabled={isLast || undefined} onClick={() => !isLast && turn(asked.skip + pageSize)} />
        </div>
      ) : null}
      </div>
  );
  return (
    <Dialog open title={title} size="lg" onClose={onClose} onSubmit={confirm} footer={(
      <>
        <Button variant="main" type="submit">{words.choose}{multiple && chosen.length ? <> <bdi className="lz-num">({number(chosen.length)})</bdi></> : null}</Button>
        <CloseButton />
      </>
    )}>
      {hasTabs ? (
        <Suspense fallback={waiting}>
          <PickerTabs title={title} tab={tab} onTab={setTab} list={list} columns={columns} chosen={chosen} onChosen={say} keyOf={keyOf} nameOf={nameOf} blocked={blocked} pageSize={pageSize} onLoad={onLoad} onFindCodes={onFindCodes} ruleFields={ruleFields} rule={rule} showProblems={hasRuleProblem} onRule={next => { setRule(next); setRuleProblem(false); }} />
        </Suspense>
      ) : list}
    </Dialog>
  );
}
