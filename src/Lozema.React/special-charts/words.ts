import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { read: 'قراءة القيم', table: 'عرض البيانات في جدول', none: 'لا توجد بيانات', from: 'من', to: 'إلى', comes: 'يأتي من', goes: 'يذهب إلى', value: 'القيمة', name: 'الاسم', group: 'المجموعة', share: 'من الإجمالي', ofGroup: 'من المجموعة', total: 'الإجمالي', open: 'فتح #', all: 'العودة إلى الكل', opened: 'فُتحت مجموعة #', less: 'أقل', more: 'أكثر', start: 'بداية الفترة', end: 'نهاية الفترة', whole: 'كل الفترة' },
  en: { read: 'Read the values', table: 'Show data as a table', none: 'No data', from: 'From', to: 'To', comes: 'Comes from', goes: 'Goes to', value: 'Value', name: 'Name', group: 'Group', share: 'of the total', ofGroup: 'of the group', total: 'Total', open: 'Open #', all: 'Back to all', opened: '# is open', less: 'Less', more: 'More', start: 'Start of the period', end: 'End of the period', whole: 'Whole period' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
