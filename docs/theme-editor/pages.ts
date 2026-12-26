import { useEffect, useState } from 'react';

/** A page of the component library that can be tried in a frame: LANG/stage/NAME.html. */
export interface LibraryPage {
  name: string;
  title: Record<'ar' | 'en', string>;
  group: string;
  covers: string[];
  /** Settings of the example, with the value it starts with. */
  controls: { name: string; start?: string | number | boolean }[];
  /** A whole document with a header, a menu and content. */
  frame: boolean;
  /** With the real data grid of the admin framework. */
  framework: boolean;
  /** Large: the page with all components draws it after the others. */
  later: boolean;
}
export const EVERYTHING = 'all-components';

/** The build lists all pages in pages.json, so a new page can be tried here without a change of the editor. `from` is the way to that file. */
export const usePages = (from: string): readonly LibraryPage[] => {
  const [pages, setPages] = useState<readonly LibraryPage[]>([]);
  useEffect(() => {
    const control = new AbortController();
    void (async () => {
      try {
        const answer = await fetch(from, { signal: control.signal });
        if (answer.ok) setPages(((await answer.json()) as { pages: LibraryPage[] }).pages);
      } catch {
        /* Without the list the editor still shows the page with all components. */
      }
    })();
    return () => control.abort();
  }, [from]);
  return pages;
};
