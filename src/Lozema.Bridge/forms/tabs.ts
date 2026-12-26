import { set } from '../shared.ts';

const TAB = 'li > :is(a, button)';
const listening = new WeakSet<Element>();
let count = 0;

const open = (list: Element) => [...list.querySelectorAll<HTMLElement>(TAB)].filter(tab => tab.getClientRects().length);

function move(e: KeyboardEvent): void {
  const list = e.currentTarget as HTMLElement;
  const tabs = open(list);
  const here = tabs.indexOf((e.target as Element).closest<HTMLElement>(TAB)!);
  const next = getComputedStyle(list).direction === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
  const step = e.key === next ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowRight' ? -1 : 0;
  const to = e.key === 'Home' ? tabs[0] : e.key === 'End' ? tabs.at(-1) : step ? tabs.at((here + step) % tabs.length) : undefined;
  if (here < 0 || !to) return;
  /* The framework moves by itself after the first click, and to the wrong side in Arabic. */
  e.preventDefault();
  e.stopPropagation();
  to.click();
  to.focus();
}

/** The tabs of a form: names, the open one, and the arrow keys in the direction of reading. */
export function describeTabs(list: HTMLElement): void {
  for (const tab of list.querySelectorAll<HTMLElement>(TAB)) {
    const active = tab.classList.contains('active');
    set(tab.parentElement!, 'role', 'presentation');
    set(tab, 'role', 'tab');
    set(tab, 'aria-selected', String(active));
    set(tab, 'tabindex', active ? '0' : '-1');
    const href = tab.getAttribute('href') ?? '';
    const pane = href.length > 1 ? document.getElementById(href.slice(1)) : null;
    if (!pane) continue;
    tab.id ||= `lz-tab-${++count}`;
    set(tab, 'aria-controls', pane.id);
    set(pane, 'aria-labelledby', tab.id);
  }
  if (listening.has(list)) return;
  listening.add(list);
  list.addEventListener('keydown', move, true);
}
