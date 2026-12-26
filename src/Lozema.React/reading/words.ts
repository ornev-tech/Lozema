import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a name or a number. */
const words = {
  ar: { more: 'عرض المزيد', less: 'عرض أقل', copy: 'نسخ الشيفرة', nobody: 'لا أحد' },
  en: { more: 'Show more', less: 'Show less', copy: 'Copy the code', nobody: 'Nobody' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];

export const others: CountForms = {
  ar: { zero: 'لا آخرون', one: 'شخص آخر', two: 'شخصان آخران', few: '# آخرون', many: '# آخرون', other: '# آخرون' },
  en: { one: '# other', other: '# others' },
};
