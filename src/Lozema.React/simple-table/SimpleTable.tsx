/** @jsxImportSource react */
import { Fragment, useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { announce, Button, Callout, Checkbox, EmptyState, Icon, IconButton, MenuButton, RowActions, Skeleton, useReader, useTexts, type MenuEntry } from '../index';
import { useIsWide } from '../shared/useIsWide';
import { RowDetails, type Loaded, type TableDetails } from './RowDetails';
import { chooseTo, nextSort, sortRows, type TableColumn, type TableSort } from './sorting';
import { fill, useWords } from './words';

export type TableView = 'auto' | 'table' | 'cards';
export interface TableTotals {
  /** What the totals cover: "Total of this page", "Total of all 830 orders". */
  label: string;
  /** By the id of the column. */
  cells: Readonly<Record<string, ReactNode>>;
}
export interface SimpleTableProps<Row, Data = unknown> {
  /** What the table shows: "Lines of the order". */
  label: string;
  /** Shows the label above the table. */
  hasCaption?: boolean | undefined;
  /** The first column names the row: its cell is the heading of the row and the title of its card. */
  columns: readonly TableColumn<Row>[];
  rows: readonly Row[];
  rowId: (row: Row) => string;
  /** The name of a row for the boxes and buttons in it. */
  rowName: (row: Row) => string;
  /** `null` is the usual order. Without `sort` the table keeps the order itself and sorts by `value` of the column. */
  sort?: TableSort | null | undefined;
  onSort?: ((sort: TableSort | null) => void) | undefined;
  /** The ids of the chosen rows. Rows of other pages may be among them, and they stay. */
  selected?: ReadonlySet<string> | undefined;
  onSelect?: ((selected: ReadonlySet<string>) => void) | undefined;
  canSelect?: ((row: Row) => boolean) | undefined;
  /** What opens under a row. */
  details?: TableDetails<Row, Data> | undefined;
  /** The ids of the open rows. Without it the table keeps them itself. */
  opened?: ReadonlySet<string> | undefined;
  onOpenedChange?: ((opened: ReadonlySet<string>) => void) | undefined;
  /** The menu at the end of each row. */
  rowMenu?: ((row: Row) => readonly MenuEntry[]) | undefined;
  totals?: TableTotals | undefined;
  /** `auto`: a table where there is room, and one card for each row below 768 pixels. */
  view?: TableView | undefined;
  striped?: boolean | undefined;
  /** Without it, as the tables of the page. */
  density?: 'compact' | 'comfortable' | undefined;
  /** Keeps the first column in sight while the others scroll sideways. */
  pinFirst?: boolean | undefined;
  /** The table scrolls inside the height that the page gives it, and its header stays in sight. */
  fills?: boolean | undefined;
  /** The rows are on their way. Rows that are there stay in sight. */
  busy?: boolean | undefined;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
  /** In place of the rows when there are none. */
  empty?: ReactNode;
}

const NONE: ReadonlySet<string> = new Set();
const toggled = (all: ReadonlySet<string>, id: string) => { const next = new Set(all); if (!next.delete(id)) next.add(id); return next; };

/** A few rows from data and columns: a real table, or cards. It sorts, chooses and opens rows; the page holds the data. */
export function SimpleTable<Row, Data = unknown>(props: SimpleTableProps<Row, Data>) {
  const { label, hasCaption = false, columns, rowId, rowName, onSort, selected, onSelect, canSelect, details, onOpenedChange, rowMenu, totals, view = 'auto', striped = false, density, pinFirst = false, fills = false, busy = false, error, onRetry, empty } = props;
  const words = useWords();
  const texts = useTexts();
  const reader = useReader();
  const isWide = useIsWide();
  const name = useId();
  const [ownSort, setOwnSort] = useState<TableSort | null>(null);
  const [ownOpened, setOwnOpened] = useState(NONE);
  const [loaded] = useState<Loaded>(() => new Map());
  const last = useRef<string | null>(null);
  const isAskedToSort = props.sort !== undefined;
  const sort = props.sort === undefined ? ownSort : props.sort;
  const opened = props.opened ?? ownOpened;
  const rows = isAskedToSort ? props.rows : sortRows(props.rows, sort, columns, reader.language);
  const isCards = view === 'cards' || (view === 'auto' && !isWide);

  const sortBy = (next: TableSort | null) => {
    setOwnSort(next);
    onSort?.(next);
    const title = columns.find(column => column.id === next?.column)?.title;
    announce(next ? fill(words.sorted, fill(next.isDown ? words.down : words.up, title!)) : words.unsorted);
  };
  const open = (id: string) => {
    const next = toggled(opened, id);
    setOwnOpened(next);
    onOpenedChange?.(next);
  };

  const choosable = rows.filter(row => canSelect?.(row) ?? true).map(rowId);
  const on = choosable.filter(id => selected?.has(id)).length;
  const chooseAll = onSelect && selected ? (
    <Checkbox label={<span className={isCards ? undefined : 'lz-sr'}>{words.all}</span>} checked={on > 0 && on === choosable.length} mixed={on > 0 && on < choosable.length} disabled={!choosable.length} onChange={isOn => { const next = new Set(selected); for (const id of choosable) { if (isOn) next.add(id); else next.delete(id); } onSelect(next); }} />
  ) : null;
  const choose = (id: string, isOn: boolean, isRange: boolean) => {
    onSelect!(chooseTo(choosable, selected!, isRange ? last.current : null, id, isOn));
    last.current = id;
  };
  /** The arrows go from box to box, and with Shift they take the rows with them. */
  const onKey = (event: KeyboardEvent<HTMLElement>) => {
    const by = event.key === 'ArrowDown' ? 1 : event.key === 'ArrowUp' ? -1 : 0;
    const box = event.target as HTMLInputElement;
    if (!by || !box.matches('[data-choose]')) return;
    event.preventDefault();
    const boxes = [...event.currentTarget.querySelectorAll<HTMLInputElement>('[data-choose]:not(:disabled)')].filter(one => one.name === box.name);
    const next = boxes[boxes.indexOf(box) + by];
    if (!next) return;
    next.focus();
    if (event.shiftKey) onSelect!(new Set([...selected!, box.value, next.value]));
  };
  const box = (row: Row) => {
    const id = rowId(row);
    return (
      <label className="lz-check">
        <input type="checkbox" className="lz-check-box" data-choose="" name={name} value={id} aria-label={fill(words.row, rowName(row))} checked={selected!.has(id)} disabled={!(canSelect?.(row) ?? true)}
          onChange={event => choose(id, event.target.checked, (event.nativeEvent as unknown as MouseEvent).shiftKey)} />
      </label>
    );
  };
  const contentOf = (row: Row, id: string) => <RowDetails id={id} row={row} details={details as unknown as TableDetails<Row>} loaded={loaded} />;
  const hasDetails = (row: Row) => details !== undefined && (details.has?.(row) ?? true);
  const menuOf = (row: Row) => { const items = rowMenu?.(row) ?? []; return items.length ? <RowActions record={rowName(row)} items={items} /> : null; };
  const headOf = (column: TableColumn<Row>) => (column.sortable && (column.value || isAskedToSort) ? (
    <button type="button" className="lz-table-sort" onClick={() => sortBy(nextSort(sort, column.id))}>{column.title}<Icon name={sort?.column === column.id && !sort.isDown ? 'up' : 'down'} /></button>
  ) : column.title);

  if (error) return <Callout tone="danger" title={error} announce actions={onRetry ? <Button size="sm" onClick={onRetry}>{texts.tryAgain}</Button> : undefined} />;
  if (!rows.length) return busy ? <div aria-busy="true"><Skeleton /></div> : <>{empty ?? <EmptyState kind="noData" level={3} />}</>;

  const [first, ...rest] = columns as readonly [TableColumn<Row>, ...TableColumn<Row>[]];
  const sortable = columns.filter(column => column.sortable && (column.value || isAskedToSort));
  if (isCards) {
    return (
      <div className="lz-table-cards" aria-busy={busy || undefined}>
        {hasCaption ? <p className="lz-table-caption">{label}</p> : null}
        {chooseAll || sortable.length ? (
          <div className="lz-table-tools">
            {chooseAll}
            {sortable.length ? <MenuButton size="sm" variant="quiet" label={sort ? fill(sort.isDown ? words.down : words.up, columns.find(column => column.id === sort.column)?.title ?? '') : words.sort} items={[
              { text: words.unsorted, choice: 'one', checked: !sort, onSelect: () => sortBy(null) },
              ...sortable.flatMap(column => [false, true].map(isDown => ({ text: fill(isDown ? words.down : words.up, column.title), choice: 'one' as const, checked: sort?.column === column.id && sort.isDown === isDown, onSelect: () => sortBy({ column: column.id, isDown }) }))),
            ]} /> : null}
          </div>
        ) : null}
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys belong to the boxes in the cards */}
        <ul aria-label={label} onKeyDown={onKey}>
          {rows.map(row => {
            const id = rowId(row);
            const isOpen = opened.has(id);
            return (
              <li key={id} data-row={id} data-on={selected?.has(id) || undefined}>
                <div className="lz-table-card-head">{onSelect && selected ? box(row) : null}<strong>{first.cell(row)}</strong>{menuOf(row)}</div>
                <dl>{rest.filter(column => !column.tableOnly).map(column => <div key={column.id}><dt>{column.title}</dt><dd>{column.cell(row)}</dd></div>)}</dl>
                {hasDetails(row) ? <Button size="sm" variant="quiet" icon="down" aria-expanded={isOpen} aria-label={fill(words.details, rowName(row))} onClick={() => open(id)}>{words.open}</Button> : null}
                {isOpen && hasDetails(row) ? <div className="lz-table-details">{contentOf(row, id)}</div> : null}
              </li>
            );
          })}
        </ul>
        {totals ? <dl className="lz-table-card-totals"><div><dt><strong>{totals.label}</strong></dt></div>{columns.filter(column => column.id in totals.cells).map(column => <div key={column.id}><dt>{column.title}</dt><dd>{totals.cells[column.id]}</dd></div>)}</dl> : null}
      </div>
    );
  }
  const width = columns.length + Number(details !== undefined) + Number(Boolean(onSelect && selected)) + Number(rowMenu !== undefined);
  const before = Number(details !== undefined) + Number(Boolean(onSelect && selected));
  const end = (column: TableColumn<Row>) => [column.number && 'lz-at-end', column === first && 'lz-table-name'].filter(Boolean).join(' ') || undefined;
  return (
    // oxlint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- the arrow keys scroll it, see WCAG 2.1.1
    <section className="lz-table" aria-label={label} tabIndex={0} aria-busy={busy || undefined} data-density={density} data-striped={striped || undefined} data-pinned={pinFirst || undefined} data-fills={fills || undefined}>
      <table>
        <caption className={hasCaption ? 'lz-table-caption' : 'lz-sr'}>{label}</caption>
        <thead>
          <tr>
            {details ? <th scope="col" className="lz-table-narrow"><span className="lz-sr">{words.open}</span></th> : null}
            {chooseAll ? <th scope="col" className="lz-table-narrow">{chooseAll}</th> : null}
            {columns.map(column => <th key={column.id} scope="col" className={end(column)} aria-sort={sort?.column === column.id ? (sort.isDown ? 'descending' : 'ascending') : undefined}>{headOf(column)}</th>)}
            {rowMenu ? <th scope="col" className="lz-table-narrow"><span className="lz-sr">{words.actions}</span></th> : null}
          </tr>
        </thead>
        {/* oxlint-disable-next-line jsx-a11y/no-noninteractive-element-interactions -- the keys belong to the boxes in the rows */}
        <tbody onKeyDown={onKey}>
          {rows.map(row => {
            const id = rowId(row);
            const isOpen = opened.has(id) && hasDetails(row);
            return (
              <Fragment key={id}>
                <tr data-row={id} data-on={selected?.has(id) || undefined} data-open={isOpen || undefined}>
                  {details ? <td className="lz-table-narrow">{hasDetails(row) ? <IconButton size="sm" icon="down" className="lz-table-toggle" aria-expanded={isOpen} aria-controls={isOpen ? `${name}-${id}` : undefined} label={fill(words.details, rowName(row))} onClick={() => open(id)} /> : null}</td> : null}
                  {chooseAll ? <td className="lz-table-narrow">{box(row)}</td> : null}
                  <th scope="row" className={end(first)}>{first.cell(row)}</th>
                  {rest.map(column => <td key={column.id} className={end(column)}>{column.cell(row)}</td>)}
                  {rowMenu ? <td className="lz-table-narrow">{menuOf(row)}</td> : null}
                </tr>
                {isOpen ? <tr className="lz-table-details" id={`${name}-${id}`}><td colSpan={width}>{contentOf(row, id)}</td></tr> : null}
              </Fragment>
            );
          })}
        </tbody>
        {totals ? (
          <tfoot>
            <tr>
              {/* The label runs over the columns up to the first number. */}
              <th scope="row" colSpan={before + Math.max(1, columns.findIndex(column => column.id in totals.cells))}>{totals.label}</th>
              {columns.slice(Math.max(1, columns.findIndex(column => column.id in totals.cells))).map(column => <td key={column.id} className={end(column)}>{totals.cells[column.id]}</td>)}
              {rowMenu ? <td>{'\u00A0'}</td> : null}
            </tr>
          </tfoot>
        ) : null}
      </table>
    </section>
  );
}
