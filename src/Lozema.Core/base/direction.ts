export const languages = ['ar', 'en'] as const;
export type Language = (typeof languages)[number];
export type Direction = 'rtl' | 'ltr';

/** Arabic is shown when nobody has chosen; the language of the browser is not asked. */
export const defaultLanguage: Language = 'ar';

export const isLanguage = (value: unknown): value is Language => languages.some(l => l === value);

/** The value of `dir` for a language. The server writes `lang` and `dir` together, before the first paint. */
export const directionOf = (language: Language): Direction => (language === 'ar' ? 'rtl' : 'ltr');

/** The direction an element is shown in. A part of a page can differ from the page around it. */
export const isRtl = (element: Element): boolean => getComputedStyle(element).direction === 'rtl';

/**
 * What a sideways arrow key does in a row of tabs, menu items or cells: 1 for the next one, -1 for the previous one, 0 for any other key.
 * It follows the eye: in Arabic the next one is on the left.
 */
export const arrowStep = (key: string, direction: Direction): -1 | 0 | 1 => {
  if (key !== 'ArrowLeft' && key !== 'ArrowRight') return 0;
  return (key === 'ArrowRight') === (direction === 'ltr') ? 1 : -1;
};
