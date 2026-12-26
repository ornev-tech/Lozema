/** @jsxImportSource react */
import { createRoot } from 'react-dom/client';
import { give, type Examples } from '../example-of';
import { dataBeside, language } from './page';
import type { PartData } from '../page-data';
import { PartPage } from '../PartPage';

/** Draws the page of one part. */
export const showPart = (examples: Examples) => {
  give(examples);
  const place = document.querySelector('[data-part]')!;
  createRoot(place).render(<PartPage language={language} data={dataBeside<PartData>(place)} />);
};
