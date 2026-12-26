import type { Grid } from './grid.ts';

/* The height that the grid has when the page does not ask for another one. */
const FRAMEWORK_DEFAULT = 30;

/** Gives the rows the height of the chosen density (data-grid-density), and follows it when it changes, also with another theme. A page that sets its own height keeps it. */
export function followRowHeight(grid: Grid): () => void {
  if ((grid.getOptions().rowHeight ?? FRAMEWORK_DEFAULT) !== FRAMEWORK_DEFAULT) return () => {};
  const container = grid.getContainerNode();
  /* As high as a row should be, and out of sight. */
  const ruler = container.ownerDocument.createElement('div');
  ruler.className = 'lz-grid-ruler';
  container.append(ruler);
  const apply = () => {
    /* A grid with more than 100 columns has its height in a style sheet of its own. */
    if (!container.classList.contains('sleek-vars')) return;
    const height = Math.round(ruler.getBoundingClientRect().height);
    if (!height || height === grid.getOptions().rowHeight) return;
    const pixels = (name: string) => Number.parseFloat(container.style.getPropertyValue(name)) || 0;
    const outside = pixels('--sg-row-height') - pixels('--sg-cell-height');
    container.style.setProperty('--sg-row-height', `${height}px`);
    container.style.setProperty('--sg-cell-height', `${height - outside}px`);
    grid.setOptions({ rowHeight: height });
    grid.invalidate();
    grid.resizeCanvas();
  };
  apply();

  /* A touch screen and a theme come down to another height of the ruler. The grid changes in the next frame:
     Safari reports an error when sizes change again while it tells about a size. */
  let frame = 0;
  const watch = new ResizeObserver(() => {
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(apply);
  });
  watch.observe(ruler);
  /* A person who chooses a density sees it at once, without a frame in between. */
  const choice = new MutationObserver(apply);
  choice.observe(container.ownerDocument.documentElement, { attributes: true, attributeFilter: ['data-grid-density'] });
  return () => {
    cancelAnimationFrame(frame);
    watch.disconnect();
    choice.disconnect();
    ruler.remove();
  };
}
