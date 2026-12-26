/** @jsxImportSource react */
import { Fragment, useSyncExternalStore, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Cells of the framework's grid whose components stay alive, such as a menu. The grid draws and drops its cells as it likes, so each one is only a place:
 * `place` goes into the column, and `Cells` stands once in the React part of the page and fills the places that are on the page.
 */
export function liveCells<Item>(): { place: (item: Item) => HTMLElement; Cells: (props: { children: (item: Item) => ReactNode }) => ReactNode } {
  let shown: readonly { key: number; at: HTMLElement; item: Item }[] = [];
  let fresh: { key: number; at: HTMLElement; item: Item }[] = [];
  let last = 0;
  const readers = new Set<() => void>();
  /* The grid puts all its new cells into the page first. */
  const tell = () => {
    shown = [...shown, ...fresh].filter(({ at }) => at.isConnected);
    fresh = [];
    for (const read of readers) read();
  };
  const listen = (read: () => void) => { readers.add(read); return () => { readers.delete(read); }; };
  return {
    place: item => {
      const at = document.createElement('span');
      if (!fresh.length) queueMicrotask(tell);
      fresh.push({ key: ++last, at, item });
      return at;
    },
    Cells: ({ children }) => useSyncExternalStore(listen, () => shown).map(({ key, at, item }) => <Fragment key={key}>{createPortal(children(item), at)}</Fragment>),
  };
}
