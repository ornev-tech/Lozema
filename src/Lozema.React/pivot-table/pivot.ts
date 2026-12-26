export type PivotRow = Readonly<Record<string, string | number | null>>;
export interface PivotField {
  id: string;
  title: string;
  /** `group` can be put in rows and columns, `number` can be added up. */
  kind: 'group' | 'number';
  /** The texts of the values, in the order they are shown. Other values follow after them. */
  options?: readonly { value: string; text: string }[] | undefined;
}
export interface PivotLayout {
  /** One or two fields. The second one stands under each value of the first. */
  rows: readonly string[];
  column: string | null;
  /** The number that is added up, or `null` to count the records. */
  measure: string | null;
}
export interface PivotLine {
  /** `null` stands for records without a value. */
  value: string | null;
  text: string | null;
  cells: readonly (number | null)[];
  total: number;
  lines: PivotLine[];
}
/** One number of the table. A key that is missing counts for all, `null` for records without a value. */
export interface PivotPlace {
  /** The values of the row fields: none in the last line, one for a group, two inside it. */
  rows: readonly (string | null)[];
  column?: string | null | undefined;
}
export interface Pivot {
  columns: { value: string | null; text: string | null }[];
  lines: PivotLine[];
  totals: (number | null)[];
  total: number;
}

/* Amounts are added as whole numbers, so that 0.1 and 0.2 make 0.3. */
const PARTS = 10_000;

const valueOf = (record: PivotRow, id: string) => {
  const value = record[id];
  return value === null || value === undefined || value === '' ? null : String(value);
};
/** The records behind one number. */
export const recordsAt = (records: readonly PivotRow[], { rows, column }: PivotLayout, place: PivotPlace): PivotRow[] =>
  records.filter(record => place.rows.every((value, at) => valueOf(record, rows[at]!) === value) && (place.column === undefined || column === null || valueOf(record, column) === place.column));

const group = (list: readonly PivotRow[], by: (record: PivotRow) => string | null) => {
  const groups = new Map<string | null, PivotRow[]>();
  for (const record of list) {
    const key = by(record);
    const known = groups.get(key);
    if (known) known.push(record);
    else groups.set(key, [record]);
  }
  return groups;
};

/** `count` is the field that says how many records a row stands for. */
export const makePivot = (records: readonly PivotRow[], fields: readonly PivotField[], { rows, column, measure }: PivotLayout, compare: (a: string, b: string) => number, count: string | null = null): Pivot => {
  /* The number that is added up. `null` when each record counts as one. */
  const added = measure ?? count;
  const headsOf = (list: readonly PivotRow[], id: string) => {
    const options = fields.find(field => field.id === id)?.options ?? [];
    const place = (value: string) => {
      const at = options.findIndex(option => option.value === value);
      return at < 0 ? options.length : at;
    };
    return [...new Set(list.map(record => valueOf(record, id)))]
      .toSorted((a, b) => (a === null ? 1 : b === null ? -1 : place(a) - place(b) || compare(a, b)))
      .map(value => ({ value, text: options.find(option => option.value === value)?.text ?? value }));
  };
  const sum = (list: readonly PivotRow[]) => (added === null ? list.length : list.reduce((all, record) => all + Math.round(Number(record[added] ?? 0) * PARTS), 0) / PARTS);
  const columns = column === null ? [] : headsOf(records, column);
  const cellsOf = (list: readonly PivotRow[]) => {
    const byColumn = group(list, record => valueOf(record, column!));
    return columns.map(({ value }) => {
      const found = byColumn.get(value);
      return found ? sum(found) : null;
    });
  };
  const linesOf = (list: readonly PivotRow[], [id, ...rest]: readonly string[]): PivotLine[] => {
    if (id === undefined) return [];
    const byValue = group(list, record => valueOf(record, id));
    return headsOf(list, id).map(head => {
      const own = byValue.get(head.value) ?? [];
      return { ...head, cells: column === null ? [] : cellsOf(own), total: sum(own), lines: linesOf(own, rest) };
    });
  };
  return { columns, lines: linesOf(records, rows), totals: column === null ? [] : cellsOf(records), total: sum(records) };
};

/** One line of a CSV file. A text that a spreadsheet would run as a formula is kept as text (SEC-13). */
const line = (cells: readonly (string | number | null)[]) => cells.map(cell => {
  if (typeof cell === 'number') return String(cell);
  const text = cell ?? '';
  return `"${(/^[=+\-@\t\r]/.test(text) ? `'${text}` : text).replaceAll('"', '""')}"`;
}).join(',');

/** The table as a CSV file that Excel opens with Arabic texts intact. */
export const pivotCsv = (pivot: Pivot, heads: readonly string[], words: { empty: string; total: string }): string => {
  const name = (text: string | null) => text ?? words.empty;
  const isDeep = heads.length > 1;
  const cells = ({ cells: list, total }: PivotLine) => [...list, total];
  const lines = pivot.lines.flatMap(outer => (isDeep ? outer.lines.map(inner => line([name(outer.text), name(inner.text), ...cells(inner)])) : [line([name(outer.text), ...cells(outer)])]));
  return `\uFEFF${[line([...heads, ...pivot.columns.map(column => name(column.text)), words.total]), ...lines, line([words.total, ...(isDeep ? [''] : []), ...pivot.totals, pivot.total])].join('\r\n')}\r\n`;
};
