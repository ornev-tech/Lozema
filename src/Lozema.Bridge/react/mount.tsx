/** @jsxImportSource react */
import { isLanguage } from '@lozema/core';
import { LozemaProvider } from '@lozema/react';
import type { ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import type { Fluent } from './framework.ts';

/** Draws React inside an element of the framework, such as the content of a dialog. It goes away with the element, or when the returned function is called. */
export function mountReact(fluent: Fluent, place: HTMLElement, content: ReactNode): () => void {
  const lang = (place.closest('[lang]') ?? document.documentElement).getAttribute('lang')?.slice(0, 2);
  const root = createRoot(place);
  root.render(<LozemaProvider language={isLanguage(lang) ? lang : 'ar'}>{content}</LozemaProvider>);
  let mounted = true;
  const remove = () => {
    if (!mounted) return;
    mounted = false;
    fluent.off(place, 'disposing.lozema', remove);
    /* Later, because the element may leave while React draws something else. */
    queueMicrotask(() => root.unmount());
  };
  fluent.on(place, 'disposing.lozema', remove);
  return remove;
}
