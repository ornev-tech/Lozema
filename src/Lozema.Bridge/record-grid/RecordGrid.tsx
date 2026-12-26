/** @jsxImportSource react */
import { Button, Callout, EmptyState, Skeleton, useReader, useTexts } from '@lozema/react';
import type { TableSort } from '@lozema/react/simple-table';
import { Grid, type Column } from '@serenity-is/sleekgrid';
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';
import { adaptGrid } from '../grid/index.ts';

export interface RecordColumn<Row> {
  id: string;
  title: string;
  /** What stands in the cell. A text is shown as it is and never read as markup. */
  cell: (row: Row) => string | HTMLElement;
  /** Aligns numbers and money to the end of the column, so that their digits stand below each other. */
  number?: boolean | undefined;
  sortable?: boolean | undefined;
  /** In pixels, as a share: wider windows widen all columns. */
  width?: number | undefined;
  /** In pixels. When all columns are this narrow, the grid scrolls sideways. */
  minWidth?: number | undefined;
}
export interface RecordGridProps<Row> {
  /** What the grid shows: "Orders". */
  label: string;
  columns: readonly RecordColumn<Row>[];
  /** The rows of this page, in the order in which they are shown. */
  rows: readonly Row[];
  /** The page or its server sorts the rows. `null` is the usual order. */
  sort?: TableSort | null | undefined;
  onSort?: ((sort: TableSort) => void) | undefined;
  /** Makes the first column a button that opens the record. */
  onOpen?: ((row: Row) => void) | undefined;
  /** Such as `24rem`: the rows then scroll inside the grid. Without it the grid is as high as its rows, which is right for one page of a list. */
  height?: string | undefined;
  /** The rows are on their way. Rows that are there stay in sight. */
  busy?: boolean | undefined;
  error?: string | undefined;
  onRetry?: (() => void) | undefined;
  /** In place of the grid when there are no rows. */
  empty?: ReactNode;
}

/** Records in the data grid of Lozema. The page holds the rows, their order and their pages; put a `Pager` below for more than one page. */
export function RecordGrid<Row>(props: RecordGridProps<Row>) {
  const { rows, busy = false, error, onRetry, empty } = props;
  const texts = useTexts();
  const { language } = useReader();
  if (error) return <Callout tone="danger" title={error} announce actions={onRetry ? <Button size="sm" onClick={onRetry}>{texts.tryAgain}</Button> : undefined} />;
  if (!rows.length) return busy ? <div aria-busy="true"><Skeleton /></div> : <>{empty ?? <EmptyState kind="noData" level={3} />}</>;
  /* The grid takes its columns, its language and the way it scrolls once, so another set of them is another grid. */
  const { columns, onOpen, height } = props;
  const shape = JSON.stringify([language, onOpen !== undefined, height !== undefined, columns.map(({ id, title, number, sortable, width, minWidth }) => [id, title, number, sortable, width, minWidth])]);
  return <Rows key={shape} {...props} />;
}

function Rows<Row>({ label, columns, rows, sort, onSort, onOpen, height, busy = false }: RecordGridProps<Row>) {
  const place = useRef<HTMLDivElement>(null);
  const shown = useRef<Grid<Row> | null>(null);
  /* The grid calls the newest functions, so a page may write its columns inside a component without making the grid again each time. */
  const now = useRef({ columns, rows, sort, onSort, onOpen });
  useLayoutEffect(() => { now.current = { columns, rows, sort, onSort, onOpen }; });
  const isWhole = height === undefined;
  useEffect(() => {
    const box = place.current!;
    const made = now.current.columns.map<Column<Row>>(({ id, title, number, sortable = false, width, minWidth = 80 }, index) => ({
      id,
      name: title,
      sortable,
      width: width ?? 160,
      minWidth,
      ...(number ? { cssClass: 'align-right', headerCssClass: 'align-right' } : {}),
      format: ({ item }) => {
        const row = item as Row;
        const content = now.current.columns[index]?.cell(row) ?? '';
        if (index > 0 || !now.current.onOpen) return content;
        const open = document.createElement('button');
        open.type = 'button';
        open.className = 'lz-grid-open';
        open.append(content);
        open.addEventListener('click', () => now.current.onOpen?.(row));
        return open;
      },
    }));
    const grid = new Grid<Row>(box, [...now.current.rows], made, { enableCellNavigation: false, enableColumnReorder: false, forceFitColumns: true, autoHeight: isWhole });
    adaptGrid(grid);
    grid.onSort.subscribe((_, sorted) => { if (sorted?.sortCol?.id) now.current.onSort?.({ column: sorted.sortCol.id, isDown: !sorted.sortAsc }); });
    shown.current = grid;
    let last = box.clientWidth;
    const resized = new ResizeObserver(() => {
      /* The height follows the rows, so only another width asks for new columns. */
      if (isWhole && box.clientWidth === last) return;
      last = box.clientWidth;
      grid.resizeCanvas();
      grid.autosizeColumns();
    });
    resized.observe(box);
    return () => {
      shown.current = null;
      resized.disconnect();
      grid.destroy();
    };
  }, [isWhole]);

  useEffect(() => {
    const grid = shown.current!;
    grid.setData([...rows], true);
    grid.invalidate();
  }, [rows]);

  const column = sort?.column;
  const isDown = sort?.isDown ?? false;
  useEffect(() => {
    shown.current!.setSortColumns(column === undefined ? [] : [{ columnId: column, sortAsc: !isDown }]);
  }, [column, isDown]);

  return <div ref={place} className="lz-record-grid" aria-label={label} aria-busy={busy || undefined} style={height === undefined ? undefined : { blockSize: height }} />;
}
