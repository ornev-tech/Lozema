import type { Language } from '@lozema/core';
import { useReader } from '../index';

/* The charts bring their words along, so that pages without a chart do not load them. */
const words = {
  ar: { read: 'قراءة القيم', table: 'عرض البيانات في جدول', note: 'ملاحظة', at: 'النقطة', oldest: 'الأقدم', latest: 'الأحدث', none: 'لا توجد بيانات', missing: 'لا قيمة', series: 'السلاسل', last: 'لا يمكن إخفاء آخر سلسلة', up: 'زيادة', down: 'انخفاض', same: 'بلا تغيير', better: 'أفضل', worse: 'أسوأ', near: 'قريب من الحد', past: 'تجاوز الحد', of: 'من', leftward: 'الزمن من اليمين إلى اليسار', rightward: 'الزمن من اليسار إلى اليمين' },
  en: { read: 'Read the values', table: 'Show data as a table', note: 'Note', at: 'Point', oldest: 'Oldest', latest: 'Latest', none: 'No data', missing: 'No value', series: 'Series', last: 'The last series cannot be hidden', up: 'up', down: 'down', same: 'no change', better: 'better', worse: 'worse', near: 'Near the limit', past: 'Past the limit', of: 'of', leftward: 'Time runs from right to left', rightward: 'Time runs from left to right' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
