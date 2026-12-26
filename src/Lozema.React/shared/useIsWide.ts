import { useSyncExternalStore } from 'react';

const WIDE = '(min-width: 768px)';
const watchWidth = (listener: () => void) => {
  const query = window.matchMedia(WIDE);
  query.addEventListener('change', listener);
  return () => query.removeEventListener('change', listener);
};
/** Is there room for more than a phone shows? The server answers yes. */
export const useIsWide = () => useSyncExternalStore(watchWidth, () => window.matchMedia(WIDE).matches, () => true);
