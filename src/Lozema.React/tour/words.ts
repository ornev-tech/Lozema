import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { skip: 'تخطي الجولة', back: 'السابق', next: 'التالي', done: 'تم', place: '# من *' },
  en: { skip: 'Skip the tour', back: 'Back', next: 'Next', done: 'Done', place: '# of *' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
