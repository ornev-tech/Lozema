import type { CellValue, ReadDocument, Sheet } from './model';
import { all, attribute, child, children, isOn, relationsOf } from './xml';
import { UnreadableDocument, type Parts } from './zip';

const WORKBOOK = 'xl/workbook.xml';
/* As much as somebody looks through. The file has the rest. */
export const MAX_ROWS = 500;
export const MAX_COLUMNS = 60;
const DAY = 86_400_000;

/** `BC12` as a column and a row, both from 0. */
export const placeOf = (reference: string): { column: number; row: number } => {
  const [, letters = 'A', digits = '1'] = /^\$?([A-Z]+)\$?(\d+)/u.exec(reference) ?? [];
  return { column: [...letters].reduce((sum, letter) => sum * 26 + letter.codePointAt(0)! - 64, 0) - 1, row: Number(digits) - 1 };
};
/* The formats that Excel names only by a number. */
const BUILT_IN: Record<number, string> = { 1: '0', 2: '0.00', 3: '#,##0', 4: '#,##0.00', 9: '0%', 10: '0.00%', 14: 'd/m/yyyy', 15: 'd-mmm-yy', 16: 'd-mmm', 17: 'mmm-yy', 18: 'h:mm', 19: 'h:mm:ss', 20: 'h:mm', 21: 'h:mm:ss', 22: 'd/m/yyyy h:mm', 37: '#,##0', 38: '#,##0', 39: '#,##0.00', 40: '#,##0.00', 45: 'mm:ss', 46: '[h]:mm:ss', 47: 'mm:ss' };

/** A number as its format means it: a day, a share, or a number with so many decimals. */
export const readNumber = (number: number, format: string, is1904: boolean): CellValue => {
  /* Words in quotes and colors in brackets are not signs of the format. `[h]` counts hours. */
  const signs = format.split(';')[0]!.replaceAll(/"[^"]*"|\\.|_.|\*.|\[[^\]]*\]/gu, '').toLowerCase();
  const isDate = /[yd]/u.test(signs) || /m{3}/u.test(signs);
  const isTime = /[hs]/u.test(signs);
  if (isDate || isTime) {
    /* Excel counts from the last day of 1899, and believes that 1900 had a 29 February. */
    const days = is1904 ? number + 1462 : number < 60 ? number + 1 : number;
    const at = new Date(Date.UTC(1899, 11, 30) + Math.round(days * DAY / 1000) * 1000);
    if (Number.isNaN(at.getTime())) return { text: String(number) };
    /* The same clock everywhere: a day in a table is not a moment. */
    return { date: new Date(at.getUTCFullYear(), at.getUTCMonth(), at.getUTCDate(), at.getUTCHours(), at.getUTCMinutes()), has: isDate && isTime ? 'both' : isDate ? 'date' : 'time' };
  }
  if (!/[0#?]/u.test(signs)) return { number };
  return { number, decimals: /\.([0#?]+)/u.exec(signs)?.[1]?.length ?? 0, isGrouped: /[0#?],[0#?]/u.test(signs), isPercent: signs.includes('%') };
};

/** Reads the values of an Excel file, one sheet after the other. Formulas are not worked out: the file keeps their last result. */
export const readExcel = async (parts: Parts): Promise<ReadDocument> => {
  const [workbook, strings, styles, relations] = [await parts.xml(WORKBOOK), await parts.xml('xl/sharedStrings.xml'), await parts.xml('xl/styles.xml'), await relationsOf(parts, WORKBOOK)];
  if (!workbook) throw new UnreadableDocument();
  /* `rPh` tells how Japanese words are spoken. */
  const textOf = (of: Element | undefined) => all(of, 't').filter(one => one.parentElement?.localName !== 'rPh').map(one => one.textContent).join('');
  const shared = children(strings, 'si').map(textOf);
  const custom = new Map(children(child(styles, 'numFmts'), 'numFmt').map(one => [Number(attribute(one, 'numFmtId')), attribute(one, 'formatCode') ?? '']));
  const bold = children(child(styles, 'fonts'), 'font').map(font => isOn(child(font, 'b')));
  const looks = children(child(styles, 'cellXfs'), 'xf').map(one => {
    const id = Number(attribute(one, 'numFmtId') ?? 0);
    return { format: custom.get(id) ?? BUILT_IN[id] ?? 'General', isBold: bold[Number(attribute(one, 'fontId') ?? 0)] ?? false };
  });
  const is1904 = ['1', 'true'].includes(attribute(child(workbook, 'workbookPr'), 'date1904') ?? '');

  const valueOf = (cell: Element): CellValue | null => {
    const type = attribute(cell, 't') ?? 'n';
    if (type === 'inlineStr') return { text: textOf(child(cell, 'is')) };
    const raw = child(cell, 'v')?.textContent;
    if (raw === undefined || raw === '') return null;
    if (type === 's') return { text: shared[Number(raw)] ?? '' };
    if (type === 'b') return { text: raw === '1' ? 'TRUE' : 'FALSE' };
    if (type !== 'n' || !Number.isFinite(Number(raw))) return { text: raw };
    const { format = 'General' } = looks[Number(attribute(cell, 's') ?? 0)] ?? {};
    return format.toLowerCase() === 'general' ? { number: Number(raw) } : readNumber(Number(raw), format, is1904);
  };
  const readSheet = async (element: Element): Promise<Sheet | null> => {
    const sheet = await parts.xml(relations.get(attribute(element, 'id') ?? '')?.target ?? '');
    if (sheet?.localName !== 'worksheet') return null;
    const spans = new Map<string, { columns: number; rows: number }>();
    const covered = new Set<string>();
    let [width, height, isCut] = [0, 0, false];
    const rows: Sheet['rows'] = [];
    const found: Map<number, Element>[] = [];
    let nextRow = 0;
    for (const row of children(child(sheet, 'sheetData'), 'row')) {
      /* The places may be left out: then each stands after the one before. */
      const at = Number(attribute(row, 'r') ?? nextRow + 1) - 1;
      nextRow = at + 1;
      let nextColumn = 0;
      for (const cell of children(row, 'c')) {
        const reference = attribute(cell, 'r');
        const column = reference === undefined ? nextColumn : placeOf(reference).column;
        nextColumn = column + 1;
        if (!child(cell, 'v') && !child(cell, 'is')) continue;
        if (at >= MAX_ROWS || column >= MAX_COLUMNS || !(at >= 0 && column >= 0)) {
          isCut = true;
          continue;
        }
        (found[at] ??= new Map()).set(column, cell);
        width = Math.max(width, column + 1);
        height = Math.max(height, at + 1);
      }
    }
    for (const merge of children(child(sheet, 'mergeCells'), 'mergeCell')) {
      const [from = 'A1', to = from] = (attribute(merge, 'ref') ?? '').split(':');
      const [start, stop] = [placeOf(from), placeOf(to)];
      if (start.row >= height || start.column >= width) continue;
      const [columns, down] = [Math.min(stop.column, width - 1) - start.column + 1, Math.min(stop.row, height - 1) - start.row + 1];
      if (columns < 1 || down < 1) continue;
      spans.set(`${start.column} ${start.row}`, { columns, rows: down });
      for (let y = 0; y < down; y++) for (let x = 0; x < columns; x++) if (x || y) covered.add(`${start.column + x} ${start.row + y}`);
    }
    for (let y = 0; y < height; y++) {
      const row: Sheet['rows'][number] = [];
      for (let x = 0; x < width; x++) {
        const key = `${x} ${y}`;
        if (covered.has(key)) continue;
        const cell = found[y]?.get(x);
        row.push({ value: cell ? valueOf(cell) : null, isBold: cell ? looks[Number(attribute(cell, 's') ?? 0)]?.isBold ?? false : false, ...(spans.get(key) ?? { columns: 1, rows: 1 }) });
      }
      rows.push(row);
    }
    return { name: attribute(element, 'name') ?? '', isRtl: ['1', 'true'].includes(attribute(child(sheet, 'sheetViews', 'sheetView'), 'rightToLeft') ?? ''), rows, isCut };
  };
  const shown = children(child(workbook, 'sheets'), 'sheet').filter(one => (attribute(one, 'state') ?? 'visible') === 'visible');
  const sheets: Sheet[] = [];
  // oxlint-disable-next-line no-await-in-loop -- what is unpacked is counted over all of them
  for (const one of shown) sheets.push(...[await readSheet(one)].filter(sheet => sheet !== null));
  return { content: { kind: 'sheets', sheets }, urls: [] };
};
