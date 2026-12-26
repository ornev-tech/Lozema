import type { Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a part that changes. */
const words = {
  ar: { all: 'اختيار كل الصفوف الظاهرة', row: 'اختيار #', details: 'تفاصيل #', open: 'التفاصيل', loading: 'جارٍ تحميل التفاصيل', failed: 'تعذّر تحميل التفاصيل', nothing: 'لا توجد تفاصيل', actions: 'الإجراءات', sort: 'الترتيب', unsorted: 'بلا ترتيب', up: '#، تصاعدي', down: '#، تنازلي', sorted: 'رُتبت حسب #', pages: 'الصفحات', size: 'عدد الصفوف في الصفحة', range: '#–# من #', none: 'لا صفوف', first: 'الصفحة الأولى', before: 'الصفحة السابقة', after: 'الصفحة التالية', last: 'الصفحة الأخيرة' },
  en: { all: 'Select all visible rows', row: 'Select #', details: 'Details of #', open: 'Details', loading: 'Loading the details', failed: 'The details could not be loaded', nothing: 'There are no details', actions: 'Actions', sort: 'Sort', unsorted: 'Not sorted', up: '#, ascending', down: '#, descending', sorted: 'Sorted by #', pages: 'Pages', size: 'Rows per page', range: '#–# of #', none: 'No rows', first: 'First page', before: 'Previous page', after: 'Next page', last: 'Last page' },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];
/** Puts the parts in one after the other. They are put in by a function, because a name may hold `$&`. */
export const fill = (text: string, ...parts: string[]): string => { let at = 0; return text.replace(/#/g, () => parts[at++] ?? ''); };
