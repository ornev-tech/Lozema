import { useEffect, useState } from 'react';
import { withView, type Opening } from './views.ts';

/** The open view and the order of a list. `keep` writes the filters and the view into the address, and leaves the `record` there that stands beside the list. */
export function useViews(grid: { hearOrder: (tell: (sort: readonly string[]) => void) => void }, opening: Opening, record?: string) {
  const [view, setView] = useState(opening.view);
  const [sort, setSort] = useState(opening.sort);
  useEffect(() => { grid.hearOrder(setSort); }, [grid]);
  const keep = (address: string, open = view) => {
    setView(open);
    history.replaceState(null, '', location.pathname + withView(address, open, record));
  };
  return { view, sort, setSort, keep };
}
