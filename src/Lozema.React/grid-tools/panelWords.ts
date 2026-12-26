import type { Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a part that changes. */
const words = {
  ar: {
    columns: 'الأعمدة', columnsHint: 'مفتاحا السهم لأعلى ولأسفل ينقلان العمود، ومفتاح المسافة يظهره أو يخفيه.', earlier: 'تقديم #', later: 'تأخير #', pin: 'تثبيت # في البداية', pinEnd: 'تثبيت # في النهاية', wider: 'توسيع #', narrower: 'تضييق #', usual: 'الأعمدة الأصلية', moved: '#: المكان # من #', isUsual: 'عادت الأعمدة الأصلية', pixels: 'عرض #: # بكسل',
    onPage: 'المحدد في هذه الصفحة: #', onAll: 'كل النتائج محددة: #', some: 'المحدد: #', chooseAll: 'تحديد كل النتائج (#)', none: 'إلغاء التحديد', chosen: 'الصفوف المحددة', running: 'تم # من #', refused: 'لم يتم ذلك في #', why: 'السجل والسبب',
    view: 'شكل القائمة', table: 'جدول', cards: 'بطاقات',
    export: 'تصدير', exportList: 'تصدير القائمة', rows: 'الصفوف', all: 'كل النتائج', page: 'هذه الصفحة', chosenRows: 'الصفوف المحددة', count: '(#)', which: 'الأعمدة', shown: 'الأعمدة الظاهرة بترتيبها', every: 'كل الأعمدة', pick: 'اختيار الأعمدة', format: 'نوع الملف', xlsx: 'Excel', csv: 'CSV', csvHint: 'نص يفتحه أي برنامج جداول', xlsxHint: 'بالأعداد والتواريخ جاهزة للحساب', totals: 'صف بالإجماليات في النهاية', most: 'الملف يتسع لعدد # من الصفوف. ضيّق البحث، أو صدّر هذه الصفحة أو المحدد.', needColumn: 'اختر عمودًا واحدًا على الأقل.', preparing: 'جارٍ تجهيز الملف', failed: 'لم يُصدَّر الملف',
  },
  en: {
    columns: 'Columns', columnsHint: 'Arrow up and down move a column, and Space shows or hides it.', earlier: 'Move # earlier', later: 'Move # later', pin: 'Pin # to the start', pinEnd: 'Pin # to the end', wider: 'Make # wider', narrower: 'Make # narrower', usual: 'Usual columns', moved: '#: place # of #', isUsual: 'The usual columns are back', pixels: 'Width of #: # pixels',
    onPage: 'Selected on this page: #', onAll: 'All results are selected: #', some: 'Selected: #', chooseAll: 'Select all results (#)', none: 'Clear the selection', chosen: 'Selected rows', running: '# of # done', refused: 'Not done for #', why: 'Record and reason',
    view: 'Look of the list', table: 'Table', cards: 'Cards',
    export: 'Export', exportList: 'Export the list', rows: 'Rows', all: 'All results', page: 'This page', chosenRows: 'Selected rows', count: '(#)', which: 'Columns', shown: 'The visible columns, in their order', every: 'All columns', pick: 'Choose columns', format: 'Type of file', xlsx: 'Excel', csv: 'CSV', csvHint: 'Text that every spreadsheet program opens', xlsxHint: 'With numbers and dates ready to calculate', totals: 'A row with totals at the end', most: 'A file holds # rows. Narrow the search, or export this page or the selected rows.', needColumn: 'Choose at least one column.', preparing: 'Preparing the file', failed: 'The file was not exported',
  },
} satisfies Record<Language, Record<string, string>>;
export const usePanelWords = () => words[useReader().language];
