import { compareTexts, type Language } from '@lozema/core';
import type { ReactNode } from 'react';

export interface TableColumn<Row> {
  id: string;
  title: string;
  cell: (row: Row) => ReactNode;
  /** Aligns numbers and money to the end of the column, so that their digits stand below each other. */
  number?: boolean | undefined;
  sortable?: boolean | undefined;
  /** What the column is sorted by when the table sorts its rows itself. Null and an empty text come last in both directions. */
  value?: ((row: Row) => string | number | boolean | Date | null | undefined) | undefined;
  /** Left out of the cards of a narrow screen. */
  tableOnly?: boolean | undefined;
}
export interface TableSort {
  column: string;
  isDown: boolean;
}

/** Up, down, and then the usual order again. */
export const nextSort = (sort: TableSort | null | undefined, column: string): TableSort | null => (sort?.column !== column ? { column, isDown: false } : sort.isDown ? null : { column, isDown: true });

const isNothing = (value: unknown) => value === null || value === undefined || value === '' || Number.isNaN(value);

/** The rows in another order. Rows that are the same stay as they were. */
export function sortRows<Row>(rows: readonly Row[], sort: TableSort | null | undefined, columns: readonly TableColumn<Row>[], language: Language): readonly Row[] {
  const value = columns.find(column => column.id === sort?.column)?.value;
  if (!sort || !value) return rows;
  const texts = compareTexts(language);
  const way = sort.isDown ? -1 : 1;
  return rows.toSorted((one, other) => {
    const [a, b] = [value(one), value(other)];
    if (isNothing(a) || isNothing(b)) return Number(isNothing(a)) - Number(isNothing(b));
    return way * (typeof a === 'string' && typeof b === 'string' ? texts(a, b) : Number(a) - Number(b));
  });
}

/** What is chosen after a press with Shift: everything from the last row to this one gets the state of this one. */
export function chooseTo(ids: readonly string[], chosen: ReadonlySet<string>, from: string | null, to: string, isOn: boolean): Set<string> {
  const [a, b] = [from === null ? -1 : ids.indexOf(from), ids.indexOf(to)];
  const next = new Set(chosen);
  for (const id of ids.slice(a < 0 ? b : Math.min(a, b), Math.max(a, b) + 1)) {
    if (isOn) next.add(id);
    else next.delete(id);
  }
  return next;
}
