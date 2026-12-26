import type { Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for the name of a filter, `$` for its place and `%` for how many there are. */
const words = {
  ar: {
    choose: 'اختيار الفلاتر', active: 'الفلاتر المطبقة', none: 'لا توجد فلاتر مطبقة', any: 'الكل', find: 'البحث عن فلتر', nothing: 'لا توجد نتائج.', hint: 'اختر ما يظهر فوق القائمة، ورتبه بالسهمين. إخفاء الفلتر لا يلغي قيمته.', always: 'يظهر دائمًا',
    earlier: 'نقل # إلى الأمام', later: 'نقل # إلى الخلف', moved: '«#» الآن في الموضع $ من %', usual: 'العودة إلى الترتيب المعتاد', save: 'حفظ',
    operator: 'المقارنة', value: 'القيمة', upTo: 'إلى', fill: 'أكمل القيمة.', order: 'النهاية قبل البداية.', apply: 'تطبيق', clear: 'مسح', yes: 'نعم', no: 'لا',
  },
  en: {
    choose: 'Choose filters', active: 'Active filters', none: 'No active filters', any: 'All', find: 'Find a filter', nothing: 'No results.', hint: 'Choose what stands above the list, and put it in order with the arrows. Hiding a filter keeps its value.', always: 'Always shown',
    earlier: 'Move # earlier', later: 'Move # later', moved: '“#” is now at place $ of %', usual: 'Back to the usual order', save: 'Save',
    operator: 'Comparison', value: 'Value', upTo: 'To', fill: 'Complete the value.', order: 'The end is before the start.', apply: 'Apply', clear: 'Clear', yes: 'Yes', no: 'No',
  },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];
