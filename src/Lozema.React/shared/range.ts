import { arrowStep, isRtl } from '@lozema/core';
import type { KeyboardEvent } from 'react';

/** For `onKeyDown` of a range input: the arrow keys follow the eye. Safari moves the value up with the right arrow in Arabic too. */
export const moveByArrow = (event: KeyboardEvent<HTMLInputElement>): void => {
  const input = event.currentTarget;
  const step = event.altKey || event.ctrlKey || event.metaKey ? 0 : arrowStep(event.key, isRtl(input) ? 'rtl' : 'ltr');
  if (!step) return;
  event.preventDefault();
  if (step > 0) input.stepUp();
  else input.stepDown();
  input.dispatchEvent(new Event('input', { bubbles: true }));
};
