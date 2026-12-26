import { normalize } from '@lozema/core';
import type { Framework } from './framework.ts';

export const ARABIC = /[٠-٩۰-۹٫٬]/;
/* decimalQ and integerQ take one key at a time and refuse every key that is not 0 to 9; int64 is a plain field. */
const GUARDED = '.decimalQ, .integerQ';
const NUMBERS = `${GUARDED}, .int64`;

/** `١٬٢٥٠٫٥` as the fields of the framework write it. */
export function latin(typed: string, decimalSeparator: string): string {
  return ARABIC.test(typed) ? normalize(typed.replaceAll('٬', '').replaceAll('٫', decimalSeparator)) : typed;
}

/** Lets a number be typed or pasted in Arabic digits. */
export function readArabicNumbers(root: Document, { Culture }: Framework): void {
  const field = (e: Event) => (e.target instanceof HTMLInputElement && e.target.matches(NUMBERS) && !e.target.readOnly ? e.target : null);

  /* The field gets the same key with its Latin digit, so its own rules for limits and places still count. */
  for (const type of ['keydown', 'keypress'] as const)
    root.addEventListener(type, e => {
      const isDown = type === 'keydown';
      /* An Arabic key can go down without the number of its place on the keyboard, and the field then takes it for a key that writes nothing. */
      if ((isDown && e.keyCode) || !field(e)?.matches(GUARDED) || !ARABIC.test(e.key)) return;
      if (!isDown) e.preventDefault();
      e.stopPropagation();
      const key = isDown ? '0' : latin(e.key, Culture.decimalSeparator);
      if (!key) return;
      const keyCode = key.charCodeAt(0);
      const event = new KeyboardEvent(type, { key, keyCode, bubbles: true, cancelable: true });
      /* The field reads `which`, and only Chromium fills it in for an event that is made here. */
      Object.defineProperty(event, 'which', { value: keyCode });
      e.target!.dispatchEvent(event);
    }, true);

  /* A pasted text, and the keyboard of a phone, which sends no keys. */
  const repair = (e: Event) => {
    const input = field(e);
    if (!input || (e as InputEvent).isComposing || !ARABIC.test(input.value)) return;
    const before = latin(input.value.slice(0, input.selectionStart ?? input.value.length), Culture.decimalSeparator).length;
    input.value = latin(input.value, Culture.decimalSeparator);
    if (e.type === 'input') input.setSelectionRange(before, before);
  };
  for (const type of ['input', 'compositionend', 'focusout']) root.addEventListener(type, repair, true);
}
