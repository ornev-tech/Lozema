import { useCallback, useMemo, useState } from 'react';
import { keyOf, type PageMessage } from './list';

export interface Messages {
  /** All of them, for `MessageCenter`. */
  messages: readonly PageMessage[];
  /** Takes the place of everything this source said before, such as `form`, `server` or `import`. An empty list ends it. */
  put: (source: string, messages: readonly PageMessage[]) => void;
  /** Takes one message out, whoever said it. */
  remove: (message: PageMessage) => void;
  clear: () => void;
}

const NONE: ReadonlyMap<string, readonly PageMessage[]> = new Map();

/** Keeps the messages of a page by who said them, so that a new answer of the server does not take away what the form found. */
export const useMessages = (): Messages => {
  const [sources, setSources] = useState(NONE);
  const put = useCallback((source: string, list: readonly PageMessage[]) => setSources(now => {
    /* Nothing said before and nothing now: the page is not drawn again, also when an effect says so each time. */
    if (!list.length && !now.has(source)) return now;
    const next = new Map(now);
    if (list.length) next.set(source, list);
    else next.delete(source);
    return next;
  }), []);
  const remove = useCallback((message: PageMessage) => setSources(now => new Map([...now].map(([source, list]) => [source, list.filter(one => keyOf(one) !== keyOf(message))]))), []);
  const clear = useCallback(() => setSources(NONE), []);
  return useMemo(() => ({ messages: [...sources.values()].flat(), put, remove, clear }), [sources, put, remove, clear]);
};
