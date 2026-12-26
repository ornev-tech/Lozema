import type { Grid } from './grid.ts';

/* More rows would keep the browser busy for seconds; such a list is exported instead. */
const MOST = 1000;

const cellOf = (source: Element | null | undefined, name: 'td' | 'th') => {
  const cell = document.createElement(name);
  cell.append(...(source?.cloneNode(true).childNodes ?? []));
  for (const element of cell.querySelectorAll('[id]')) element.removeAttribute('id');
  if (source?.matches('.align-right')) cell.className = 'align-right';
  return cell;
};
const rowOf = (cells: readonly HTMLElement[]) => {
  const row = document.createElement('tr');
  row.append(...cells);
  return row;
};

/** The rows as a table that only paper shows. The grid itself holds the rows that can be seen, each at a fixed place and in one line, and a pinned column apart from its row. */
function tableOf(grid: Grid): HTMLTableElement {
  const container = grid.getContainerNode();
  const heads = [...container.querySelectorAll('.slick-header-column')];
  const totals = [...container.querySelectorAll('.slick-footerrow-column')];
  /* A column without a name, or with a box to choose all rows, says nothing on paper. */
  const columns = heads.flatMap((head, index) => (head.textContent.trim() && !head.querySelector('.check-box, input[type="checkbox"]') ? [index] : []));
  const table = document.createElement('table');
  table.className = 'lz-print-table';
  table.createTHead().append(rowOf(columns.map(index => {
    const cell = cellOf(heads[index]?.querySelector('.slick-column-name'), 'th');
    cell.className = heads[index]?.matches('.align-right') ? 'align-right' : '';
    return cell;
  })));
  const body = table.createTBody();
  for (let row = 0; row < grid.getDataLength(); row++) {
    const nodes = heads.map((_, index) => grid.getCellNode(row, index));
    /* The title of a group is one cell over the whole line. */
    const title = nodes.find(node => node?.matches('.slick-group-cell'));
    const cells = title ? [cellOf(title, 'td')] : columns.map(index => cellOf(nodes[index], 'td'));
    if (title && cells[0]) cells[0].colSpan = columns.length;
    body.append(rowOf(cells));
  }
  if (totals.some(total => total.textContent.trim()) && grid.getOptions().showFooterRow) table.createTFoot().append(rowOf(columns.map(index => cellOf(totals[index], 'td'))));
  return table;
}

/** Puts all rows on paper, and leaves the grid as it was. */
export function printAllRows(grid: Grid): () => void {
  const container = grid.getContainerNode();
  let table: HTMLTableElement | null = null;
  let measure: (() => void) | null = null;
  const after = () => {
    table?.remove();
    table = null;
    if (!measure) return;
    grid.resizeCanvas = measure;
    measure = null;
    grid.resizeCanvas();
  };
  const before = () => {
    /* Safari can ask twice. The rows may have changed since then. */
    after();
    const rows = grid.getDataLength();
    if (!rows || rows > MOST || !container.checkVisibility()) return;
    /* The grid draws a row only when there is room for it. */
    const height = container.style.blockSize;
    container.style.setProperty('block-size', `${(rows + 8) * (grid.getOptions().rowHeight ?? 30)}px`);
    grid.resizeCanvas();
    table = tableOf(grid);
    container.after(table);
    container.style.setProperty('block-size', height);
    grid.resizeCanvas();
    /* Paper does not show the grid itself. Measured then, it has no width, lets go of its pinned columns and draws its head again afterwards. */
    const { resizeCanvas } = grid;
    measure = () => { resizeCanvas.call(grid); };
    grid.resizeCanvas = () => {};
  };
  addEventListener('beforeprint', before);
  addEventListener('afterprint', after);
  return () => {
    after();
    removeEventListener('beforeprint', before);
    removeEventListener('afterprint', after);
  };
}
