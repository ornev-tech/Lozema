import { formatNumber } from '@lozema/core';
import { digitsOf, focusCell, gridOf, isArabic, viewOf, type Item, type List, type RowsView } from './framework.ts';

const words = {
  ar: { loading: 'جارٍ تحميل صفوف أخرى', shown: 'المعروض # من #', failed: 'تعذّر تحميل بقية الصفوف.', again: 'المحاولة مرة أخرى' },
  en: { loading: 'Loading more rows', shown: '# of # shown', failed: 'The other rows could not be loaded.', again: 'Try again' },
};
/* The framework offers these to a view that loads its rows in another way than page by page. */
interface OpenView extends RowsView {
  applyResponse(data: { Entities: Item[]; TotalCount: number; Skip?: number }): boolean | void;
  setRequestPaging(request: { Skip?: number; Take?: number }): void;
  keepServerTotals(): boolean;
}
/** So many screens before the end the next rows are asked for. */
const AHEAD = 1.5;

/** Loads the next rows of a very long list while a person scrolls, in place of pages. The list is made without a pager (`usePager` returns false). */
export function loadWhileScrolling(list: List, { size = 200 }: { size?: number } = {}): void {
  const [grid, view] = [gridOf(list), viewOf(list) as OpenView];
  const w = words[isArabic(list.domNode) ? 'ar' : 'en'];
  const reader = { language: isArabic(list.domNode) ? 'ar' : 'en', digits: digitsOf() } as const;
  const container = grid.getContainerNode();
  const id = view.getIdPropertyName();
  view.rowsPerPage = size;
  /* `received` counts what the server sent, which may be more than what is shown when a record came twice. */
  let [received, wantsMore, isMore, hasFailed] = [0, false, false, false];

  const bar = document.createElement('div');
  bar.className = 'lz-grid-more';
  const text = document.createElement('output');
  const again = document.createElement('button');
  Object.assign(again, { type: 'button', className: 'lz-btn lz-btn-sm', textContent: w.again, hidden: true });
  bar.append(text, again);
  container.after(bar);

  const gone = new AbortController();
  const total = () => view.getPagingInfo().totalCount ?? 0;
  const say = (message: string) => {
    if (text.textContent !== message) text.textContent = message;
  };
  const tell = () => {
    again.hidden = !hasFailed;
    container.toggleAttribute('aria-busy', wantsMore);
    if (wantsMore) container.setAttribute('aria-busy', 'true');
    say(hasFailed ? w.failed : wantsMore ? w.loading : total() ? [view.getItems().length, total()].reduce((all, number) => all.replace('#', formatNumber(number, reader)), w.shown) : '');
  };

  const [apply, page, totals] = [view.applyResponse.bind(view), view.setRequestPaging.bind(view), view.keepServerTotals.bind(view)];
  view.setRequestPaging = request => {
    isMore = wantsMore;
    if (!isMore) {
      page(request);
      return;
    }
    request.Skip = received;
    request.Take = size;
  };
  /* The sums under the list are those of all its rows, so they stay. */
  view.keepServerTotals = () => isMore || totals();
  view.applyResponse = data => {
    hasFailed = false;
    if (!isMore) {
      wantsMore = false;
      received = data.Entities.length;
      /* Another order or search is read from its start. */
      grid.scrollRowIntoView(0);
      return apply(data);
    }
    received += data.Entities.length;
    /* A cell that was opened since these rows were asked for keeps what is typed as a change. */
    grid.getEditorLock().commitCurrentEdit();
    /* Somebody may have added or deleted a record since the last rows. */
    const news = data.Entities.filter(item => view.getItemById(item[id]) === undefined);
    /* Nothing came, so this is the end, whatever the count said. */
    const end = data.Entities.length ? data.TotalCount : received;
    wantsMore = false;
    const items = [...view.getItems(), ...news];
    apply({ ...data, Skip: 0, TotalCount: Math.max(end, items.length), Entities: items });
    return undefined;
  };

  /* On a phone the grid can be as high as its rows, and the page scrolls. It then counts every row as visible, and takes its height
     only some frames after the rows came, so its end is worked out from the number of rows. */
  const isWhole = () => grid.getOptions().autoHeight === true;
  const left = () => container.getBoundingClientRect().top + grid.getDataLength() * (grid.getOptions().rowHeight ?? 0) - window.innerHeight;
  const more = () => {
    /* New rows draw the list anew, which would close a cell that somebody writes in. */
    if (wantsMore || hasFailed || !received || received >= total() || grid.getEditorLock().isActive()) return;
    if (isWhole()) {
      if (left() > window.innerHeight * AHEAD) return;
    } else {
      const { top, bottom } = grid.getViewport();
      if (bottom + (bottom - top) * AHEAD < grid.getDataLength()) return;
    }
    ask();
  };
  const ask = () => {
    hasFailed = false;
    wantsMore = true;
    tell();
    view.populate();
  };
  again.addEventListener('click', () => {
    /* The button goes away. */
    focusCell(grid);
    ask();
  });
  grid.onScroll.subscribe(more);
  document.addEventListener('scroll', () => { if (isWhole()) more(); }, { capture: true, passive: true, signal: gone.signal });
  grid.onBeforeDestroy.subscribe(() => { gone.abort(); });
  /* The cell is closed a moment later. */
  grid.onBeforeCellEditorDestroy.subscribe(() => queueMicrotask(more));
  view.onDataLoaded.subscribe(() => {
    /* The answer sets it back. When it is still set, there was none. */
    if (wantsMore && !view.getPagingInfo().loading) {
      wantsMore = false;
      hasFailed = true;
    }
    tell();
    more();
  });
  tell();
}
