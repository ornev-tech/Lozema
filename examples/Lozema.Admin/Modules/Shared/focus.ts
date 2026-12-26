/* A step often takes away the button that was pressed: "Ship" is gone once the order is on its way. The browser then forgets where the reader was, and the
   next Tab starts at the top of the page. Here the focus goes to the heading of the part around that button, where a screen reader says what is there now.
   Not to the next button: a second press of Enter would take a step that nobody chose. */

/** The last element with the focus and everything around it, for the page and for each dialog. */
const paths = new WeakMap<Element, HTMLElement[]>();
const layerOf = (element: Element): Element => element.closest('dialog') ?? document.body;

/** Starts it for this page. */
export function keepFocus(): void {
  document.addEventListener('focusin', ({ target }) => {
    if (!(target instanceof HTMLElement) || target === document.body) return;
    const path: HTMLElement[] = [];
    for (let one: HTMLElement | null = target; one && one !== document.body; one = one.parentElement) path.push(one);
    paths.set(layerOf(target), path);
  });

  new MutationObserver(() => {
    const { activeElement } = document;
    if (activeElement && activeElement !== document.body) return;
    const layer = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.body;
    const path = paths.get(layer);
    /* Somebody may have pressed on an empty place, and a list draws its rows anew all the time. */
    if (!path || path[0]!.isConnected || path.some(one => one.classList.contains('slick-container'))) return;
    paths.delete(layer);
    const around = path.filter(one => one.isConnected && layer.contains(one));
    const heading = [...around, layer].map(one => one.querySelector<HTMLElement>('h1, h2, h3')).find(Boolean);
    if (!heading) return;
    heading.tabIndex = -1;
    heading.focus();
  }).observe(document.body, { childList: true, subtree: true });
}
