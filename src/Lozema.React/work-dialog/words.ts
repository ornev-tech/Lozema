import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { move: 'تُحرَّك النافذة بالأسهم، ومع Shift بخطوات أكبر، ويعيدها Home إلى الوسط.', size: 'حجم النافذة', resize: 'يتغير بالأسهم، ومع Shift بخطوات أكبر.', isAtRight: '# من اليمين، # من الأعلى', isAtLeft: '# من اليسار، # من الأعلى', isSized: 'العرض #، الارتفاع #', fill: 'ملء الشاشة', shrink: 'الحجم السابق' },
  en: { move: 'The arrow keys move the dialog, with Shift in larger steps. Home puts it back in the middle.', size: 'Size of the dialog', resize: 'The arrow keys change it, with Shift in larger steps.', isAtRight: '# from the right, # from the top', isAtLeft: '# from the left, # from the top', isSized: 'Width #, height #', fill: 'Full screen', shrink: 'Previous size' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
