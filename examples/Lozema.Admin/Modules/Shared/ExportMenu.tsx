/** @jsxImportSource react */
import { Button, Icon } from '@lozema/react';
import { lazy, Suspense, useState } from 'react';
import type { ExportProps } from './ExportList.tsx';
import { say } from './page.tsx';

const ExportList = lazy(async () => ({ default: (await import('./ExportList.tsx')).ExportList }));

/** Downloads the list with its search, filters and order. A dialog asks which rows and columns, and which type of file. */
export function ExportMenu(props: ExportProps) {
  const [isOpen, setOpen] = useState(false);
  return (
    <>
      <Button aria-haspopup="dialog" onClick={() => setOpen(true)}><Icon name="download" />{say('Site.Export.Export')}</Button>
      {isOpen ? <Suspense><ExportList {...props} onClose={() => setOpen(false)} /></Suspense> : null}
    </>
  );
}
