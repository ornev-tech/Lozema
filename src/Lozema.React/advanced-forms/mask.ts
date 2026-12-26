import { normalize } from '@lozema/core';

/** `#` is a digit, `A` a Latin letter. Every other character is a sign that stands there by itself; it is never a digit or a letter. */
export const isPlace = (sign: string | undefined): boolean => sign === '#' || sign === 'A';
const fits = (sign: string, letter: string) => (sign === '#' ? /\d/ : /[A-Z]/).test(letter);

/** What was typed or pasted without the signs of the mask, in Latin digits and capital letters. `more` tells that something did not fit in. */
export const readMask = (mask: string, typed: string): { value: string; more: boolean } => {
  const places = [...mask].filter(isPlace);
  let value = '';
  let more = false;
  for (const letter of normalize(typed).toUpperCase()) {
    const place = places[value.length];
    if (place && fits(place, letter)) value += letter;
    else if (!place && /[A-Z\d]/.test(letter)) more = true;
  }
  return { value, more };
};

/** The value with the signs of the mask, up to its last letter. */
export const showMask = (mask: string, value: string): string => {
  let shown = '';
  let at = 0;
  for (const sign of mask) {
    if (at >= value.length) break;
    shown += isPlace(sign) ? value[at++] : sign;
  }
  return shown;
};

/** Where the caret stands after so many letters of the value. */
export const caretAfter = (mask: string, count: number): number => {
  if (count === 0) return 0;
  let seen = 0;
  for (let i = 0; i < mask.length; i++) if (isPlace(mask[i]) && ++seen === count) return i + 1;
  return mask.length;
};
