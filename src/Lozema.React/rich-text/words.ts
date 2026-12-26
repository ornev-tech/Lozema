import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: {
    tools: 'تنسيق النص', style: 'نوع الفقرة', text: 'نص عادي', title: 'عنوان', smallTitle: 'عنوان فرعي', bold: 'عريض', italic: 'مائل', bullets: 'قائمة نقطية', numbers: 'قائمة مرقمة', rtl: 'الفقرة من اليمين إلى اليسار', ltr: 'الفقرة من اليسار إلى اليمين', undo: 'تراجع', redo: 'إعادة',
    link: 'رابط', address: 'عنوان الرابط', addressHint: 'مثل https://example.com', saveLink: 'حفظ الرابط', removeLink: 'إزالة الرابط', badLink: 'اكتب عنوان موقع أو بريدًا إلكترونيًا.', linkText: 'حدد النص أولًا، أو يُكتب العنوان نفسه.',
    placeholder: 'إدراج قيمة', table: 'جدول', addTable: 'إدراج جدول', rowAfter: 'إضافة صف بعده', columnAfter: 'إضافة عمود بعده', removeRow: 'حذف الصف', removeColumn: 'حذف العمود', removeTable: 'حذف الجدول', headRow: 'صف العناوين',
  },
  en: {
    tools: 'Formatting', style: 'Kind of paragraph', text: 'Text', title: 'Title', smallTitle: 'Smaller title', bold: 'Bold', italic: 'Italic', bullets: 'List', numbers: 'Numbered list', rtl: 'Paragraph from right to left', ltr: 'Paragraph from left to right', undo: 'Undo', redo: 'Redo',
    link: 'Link', address: 'Address of the link', addressHint: 'Such as https://example.com', saveLink: 'Save the link', removeLink: 'Remove the link', badLink: 'Write the address of a website or an email address.', linkText: 'Select the text first, or the address itself is written.',
    placeholder: 'Insert a value', table: 'Table', addTable: 'Insert a table', rowAfter: 'Add a row after this one', columnAfter: 'Add a column after this one', removeRow: 'Delete the row', removeColumn: 'Delete the column', removeTable: 'Delete the table', headRow: 'Row of names',
  },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];
