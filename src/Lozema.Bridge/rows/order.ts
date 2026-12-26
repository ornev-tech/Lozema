import { set } from '../shared.ts';
import { gridOf, isArabic, type List } from './framework.ts';

interface SortedGrid {
  getColumns(): unknown;
  getCanvases(): ArrayLike<HTMLElement>;
  getSortColumns(): { columnId: string; sortAsc?: boolean }[];
}
const words = { ar: { order: 'الترتيب #', up: 'تصاعدي', down: 'تنازلي' }, en: { order: 'Order #', up: 'ascending', down: 'descending' } };
/** The rows are put in order when nothing was drawn for this long, so that scrolling stays quick. */
const REST = 200;

/**
 * Two things for readers of the screen. With an order of several columns each of them says its place and direction, while the standard lets only the first one
 * be "sorted". And the rows stand in the page in the order in which they are seen: the grid adds the rows that come into sight at the end, also those above.
 */
export function readInOrder(list: List): void {
  const grid = list.slickGrid as SortedGrid;
  const container = gridOf(list).getContainerNode();
  const w = words[isArabic(list.domNode) ? 'ar' : 'en'];

  const describe = () => {
    if (!grid.getColumns()) return;
    const sorted = grid.getSortColumns();
    for (const head of container.querySelectorAll<HTMLElement>('.slick-header-column')) {
      const at = sorted.length > 1 ? sorted.findIndex(one => one.columnId === head.dataset['id']) : -1;
      const name = head.querySelector('.slick-column-name');
      if (name) set(name, 'aria-description', at < 0 ? null : `${w.order.replace('#', String(at + 1))}, ${sorted[at]!.sortAsc === false ? w.down : w.up}`);
    }
  };
  describe();
  const heads = new MutationObserver(describe);
  for (const head of container.querySelectorAll('.slick-header')) heads.observe(head, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });

  const canvases = Array.from(grid.getCanvases());
  const place = (row: Element) => Number((row as HTMLElement).dataset['row']);
  const arrange = () => {
    for (const canvas of canvases) {
      const rows = [...canvas.querySelectorAll(':scope > .slick-row')];
      if (rows.every((row, at) => !at || place(rows[at - 1]!) <= place(row))) continue;
      rows.sort((a, b) => place(a) - place(b));
      /* A row that is moved loses the focus and what is open in it, so the others are moved around that one. */
      const kept = rows.findIndex(row => row.contains(document.activeElement));
      canvas.append(...rows.slice(kept + 1));
      if (kept > 0) rows[kept]!.before(...rows.slice(0, kept));
    }
  };
  let timer = 0;
  const later = new MutationObserver(() => {
    clearTimeout(timer);
    timer = window.setTimeout(arrange, REST);
  });
  for (const canvas of canvases) later.observe(canvas, { childList: true });
}
