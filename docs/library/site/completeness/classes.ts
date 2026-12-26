/* The words and colors for how far an entry is. */
import type { Tone } from '@lozema/react';
import type { Class } from './measure.mjs';

export const classes: Record<Class, [ar: string, en: string, tone: Tone]> = {
  full: ['مبني ومعروض', 'Built and shown', 'success'],
  part: ['مبني جزئيًا', 'Partly built', 'warning'],
  undocumented: ['مبني بلا صفحة', 'Built, without a page', 'warning'],
  missing: ['غير موجود', 'Not built', 'danger'],
  other: ['مختلف عن قصد', 'Different on purpose', 'info'],
  owner: ['ينتظر قرار المالك', 'Waits for the owner', 'info'],
};
