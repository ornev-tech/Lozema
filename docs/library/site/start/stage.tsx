/** @jsxImportSource react */
import { createRoot } from 'react-dom/client';
import { exampleOf, give, type Examples } from '../example-of';
import { dataBeside } from './page';
import type { PartData } from '../page-data';
import { Stage } from '../Stage';

/** Draws the example of one part alone, inside a frame. */
export const showStage = (examples: Examples) => {
  give(examples);
  const place = document.querySelector('[data-stage]')!;
  const data = dataBeside<PartData>(place);
  createRoot(place).render(<Stage data={data} example={exampleOf(data.name)} />);
};
