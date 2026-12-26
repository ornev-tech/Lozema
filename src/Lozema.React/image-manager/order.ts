/** The ids with one of them at another place. */
export const moved = (ids: readonly string[], id: string, to: number): string[] => {
  const rest = ids.filter(other => other !== id);
  return [...rest.slice(0, to), id, ...rest.slice(to)];
};
/** The items in an order that is not saved yet. Those that it does not know, such as one that was just added, come last. */
export const inOrder = <Item extends { id: string }>(items: readonly Item[], order: readonly string[] | null): readonly Item[] => {
  if (!order) return items;
  const place = (item: Item) => (order.includes(item.id) ? order.indexOf(item.id) : order.length);
  return items.toSorted((a, b) => place(a) - place(b));
};

/** Saves orders one after the other. While one is being saved only the newest of the others is kept. */
export const orderSaver = (save: (ids: string[]) => Promise<unknown>, done: (isSaved: boolean) => void) => {
  let waiting: string[] | null = null;
  let isRunning = false;
  return async (ids: string[]) => {
    waiting = ids;
    if (isRunning) return;
    isRunning = true;
    let isSaved = true;
    while (waiting && isSaved) {
      const now: string[] = waiting;
      waiting = null;
      try {
        await save(now);
      } catch {
        isSaved = false;
      }
    }
    waiting = null;
    isRunning = false;
    done(isSaved);
  };
};
