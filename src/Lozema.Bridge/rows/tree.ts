import { arrowStep, isRtl } from '@lozema/core';
import { press, set } from '../shared.ts';
import { focusCell, gridOf, keepFocus, viewOf, type List } from './framework.ts';

/** Makes a tree of the framework usable without a mouse, and tells screen readers the level of each row. Call it after `new TreeGridMixin(...)`. */
export function adaptTree(list: List): void {
  const [grid, view] = [gridOf(list), viewOf(list)];
  const container = grid.getContainerNode();
  const byCell = Boolean(grid.getOptions().enableCellNavigation);
  if (byCell) set(container, 'role', 'treegrid');
  const toggleOf = (row: Element) => row.querySelector<HTMLElement>('.s-TreeExpand, .s-TreeCollapse');
  const canvases = Array.from(grid.getCanvases());

  const describe = () => {
    observer.disconnect();
    for (const canvas of canvases)
      for (const row of canvas.querySelectorAll<HTMLElement>('.slick-row')) {
        const item = view.getItem(Number(row.dataset['row']));
        const toggle = toggleOf(row);
        const isOpen = toggle ? String(toggle.classList.contains('s-TreeCollapse')) : null;
        if (byCell) {
          set(row, 'aria-level', Number(item?.['_indent'] ?? 0) + 1);
          set(row, 'aria-expanded', isOpen);
        } else if (toggle && !toggle.hasAttribute('role')) {
          /* In a plain table the mark is the only thing that can be pressed. */
          set(toggle, 'role', 'button');
          set(toggle, 'tabindex', 0);
          set(toggle, 'aria-label', toggle.parentElement!.textContent.trim());
          set(toggle, 'aria-expanded', isOpen);
          toggle.addEventListener('keydown', press);
        }
      }
    for (const canvas of canvases) observer.observe(canvas, { childList: true, subtree: true });
  };
  const observer = new MutationObserver(describe);
  describe();

  /* A pressed mark is drawn anew, and the focus goes to the new one. */
  if (!byCell)
    container.addEventListener('click', event => {
      const row = (event.target as Element).closest('.s-TreeToggle')?.closest<HTMLElement>('.slick-row');
      if (row) queueMicrotask(() => { describe(); toggleOf(container.querySelector(`.slick-row[data-row="${row.dataset['row']}"]`) ?? row)?.focus(); });
    });

  /* The arrow toward the text opens a branch, and then goes on. The other one closes it, and then goes to the row above it in the tree. */
  grid.onKeyDown.subscribe(event => {
    const key = event as unknown as KeyboardEvent & { originalEvent?: KeyboardEvent; stopImmediatePropagation(): void };
    const pressed = key.originalEvent ?? key;
    const active = grid.getActiveCell();
    const node = grid.getActiveCellNode();
    if (!active || !node?.querySelector('.s-TreeToggle') || grid.getEditorLock().isActive() || pressed.ctrlKey || pressed.altKey || pressed.shiftKey || pressed.metaKey) return;
    const step = arrowStep(pressed.key, isRtl(container) ? 'rtl' : 'ltr');
    if (!step) return;
    const toggle = toggleOf(node);
    if (toggle?.classList.contains(step > 0 ? 's-TreeExpand' : 's-TreeCollapse')) keepFocus(grid, () => toggle.click());
    else if (step < 0) {
      const level = Number(view.getItem(active.row)?.['_indent'] ?? 0);
      let row = active.row - 1;
      while (row >= 0 && Number(view.getItem(row)?.['_indent'] ?? 0) >= level) row -= 1;
      if (row < 0 || !level) return;
      grid.scrollRowIntoView(row);
      grid.setActiveCell(row, active.cell);
      focusCell(grid);
    } else return;
    pressed.preventDefault();
    key.stopImmediatePropagation();
  });
}
