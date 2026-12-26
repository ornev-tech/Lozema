import { useSyncExternalStore } from 'react';

export const CHANGED = 'lozema:address';
export const subscribe = (listener: () => void) => {
  window.addEventListener('popstate', listener);
  window.addEventListener(CHANGED, listener);
  return () => {
    window.removeEventListener('popstate', listener);
    window.removeEventListener(CHANGED, listener);
  };
};

/**
 * Keeps which record is open in the address, as `?order=11077`, so that Back works and the address can be sent to somebody.
 * For pages without a router of their own.
 */
export const useAddress = (name: string): [value: string | null, open: (value: string | null) => void] => {
  const value = useSyncExternalStore(subscribe, () => new URLSearchParams(window.location.search).get(name), () => null);
  const open = (next: string | null) => {
    const url = new URL(window.location.href);
    if (next === url.searchParams.get(name)) return;
    if (next === null) url.searchParams.delete(name);
    else url.searchParams.set(name, next);
    window.history.pushState(window.history.state, '', url);
    window.dispatchEvent(new Event(CHANGED));
  };
  return [value, open];
};
