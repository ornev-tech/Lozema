import { useState } from 'react';

const keyOf = (id: string) => `lozema-tour-${id}`;
/* A browser can refuse to keep anything. Then the tour starts again next time, and nothing breaks. */
const wasSeen = (id: string) => {
  try {
    return localStorage.getItem(keyOf(id)) !== null;
  } catch {
    return true;
  }
};
const keep = (id: string) => {
  try {
    localStorage.setItem(keyOf(id), new Date().toISOString());
  } catch { /* See above. */ }
};

/** Opens a tour the first time somebody comes, once in each browser. Change the id when the tour tells something new. */
export const useTour = (id: string): { open: boolean; start: () => void; end: () => void } => {
  const [open, setOpen] = useState(() => !wasSeen(id));
  return {
    open,
    start: () => setOpen(true),
    end: () => {
      keep(id);
      setOpen(false);
    },
  };
};
