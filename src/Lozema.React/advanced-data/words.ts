import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { total: 'الإجمالي', none: 'لا توجد بيانات', near: 'قريب من الحد', past: 'تجاوز الحد', of: 'من', ofFirst: 'من الخطوة الأولى', lost: 'فُقد', oldest: 'الأقدم', latest: 'الأحدث', success: 'ناجح', warning: 'بتحذير', danger: 'فاشل' },
  en: { total: 'Total', none: 'No data', near: 'Near the limit', past: 'Past the limit', of: 'of', ofFirst: 'of the first step', lost: 'Lost', oldest: 'Oldest', latest: 'Latest', success: 'Successful', warning: 'With a warning', danger: 'Failed' },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

export const runCount: CountForms = {
  ar: { zero: 'لا مرات', one: 'مرة واحدة', two: 'مرتان', few: '# مرات', many: '# مرة', other: '# مرة' },
  en: { one: '# run', other: '# runs' },
};
