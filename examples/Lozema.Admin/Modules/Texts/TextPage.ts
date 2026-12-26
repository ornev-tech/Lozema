import { gridPageInit } from '@serenity-is/corelib';
import { TextGrid } from './TextGrid.ts';

const place = document.getElementById('GridDiv')!;
/* The tools find their height and the first rows push the pager down. Until that is done, the list keeps its place and shows nothing.
   The class stands on the list itself: a rule with `:has()` would be checked again for every cell that is drawn, which took seconds. */
place.classList.add('host-late');
const list = gridPageInit(new TextGrid({ element: place }));
const show = () => { place.classList.remove('host-late'); };
/* Also when the server gives no rows or no answer. */
let isAnswered = false;
list.view.onDataLoaded.subscribe(() => {
  if (isAnswered) return;
  isAnswered = true;
  const grid = list.slickGrid;
  /* On a phone the grid is as high as its rows, but only some frames after they came. */
  if (!grid.getOptions().autoHeight || !grid.getDataLength()) return show();
  const table = grid.getContainerNode();
  const before = table.offsetHeight;
  const watch = new ResizeObserver(() => { if (table.offsetHeight !== before) end(); });
  const end = () => { watch.disconnect(); show(); };
  watch.observe(table);
  /* A few rows may need no other height. */
  setTimeout(end, 500);
});
