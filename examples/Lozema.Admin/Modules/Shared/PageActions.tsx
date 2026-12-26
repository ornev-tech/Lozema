/** @jsxImportSource react */
import { useLayoutEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/** The buttons of a page of the menu: in the header beside its name on a wide screen, and where they are written on a narrow one. */
export function PageActions({ children }: { children: ReactNode }) {
  const [place, setPlace] = useState<Element | null>(null);
  useLayoutEffect(() => {
    const wide = matchMedia('(min-width: 992px)');
    const show = () => setPlace(wide.matches ? document.querySelector('[data-lz-page-actions]') : null);
    show();
    wide.addEventListener('change', show);
    return () => wide.removeEventListener('change', show);
  }, []);
  return place ? createPortal(children, place) : children;
}
