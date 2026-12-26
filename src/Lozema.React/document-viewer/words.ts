import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: {
    loading: 'جارٍ فتح #', notOpened: 'تعذر فتح الملف', broken: 'الملف تالف أو محمي بكلمة مرور', tooLarge: 'الملف كبير على العرض هنا', tooLargeText: 'نزّله لتفتحه في برنامجه.', noView: 'لا عرض لهذا النوع من الملفات', noViewText: 'نزّله لتفتحه في برنامجه.', noConnection: 'لا يوجد اتصال بالخادم', denied: 'ليس لديك صلاحية لهذا الملف', gone: 'الملف لم يعد موجودًا', refused: 'تعذر جلب الملف. حاول مرة أخرى',
    empty: 'المستند فارغ', emptyText: 'لا يوجد فيه نص ولا صور.', noPdf: 'هذا المتصفح لا يعرض ملفات PDF داخل الصفحة', openPdf: 'فتح في صفحة جديدة', download: 'تنزيل', larger: 'تكبير', smaller: 'تصغير', sheet: 'الورقة', slide: 'شريحة #', cut: 'يظهر أول الملف فقط. نزّله لترى الباقي.', cutSheet: 'يظهر أول # صف و* عمودًا. نزّل الملف لترى الباقي.', content: 'هذا محتوى الملف. شكل الصفحات كما هو في الملف نفسه.', inside: 'محتوى #', yes: 'نعم', no: 'لا', picture: 'صورة بلا وصف',
  },
  en: {
    loading: 'Opening #', notOpened: 'The file could not be opened', broken: 'The file is damaged or protected by a password', tooLarge: 'The file is too large to show here', tooLargeText: 'Download it to open it in its own program.', noView: 'This type of file cannot be shown', noViewText: 'Download it to open it in its own program.', noConnection: 'There is no connection to the server', denied: 'You may not open this file', gone: 'The file is not there any more', refused: 'The file could not be fetched. Try again',
    empty: 'The document is empty', emptyText: 'It has no text and no pictures.', noPdf: 'This browser does not show PDF files inside a page', openPdf: 'Open in a new page', download: 'Download', larger: 'Larger', smaller: 'Smaller', sheet: 'Sheet', slide: 'Slide #', cut: 'Only the start of the file is shown. Download it to see the rest.', cutSheet: 'The first # rows and * columns are shown. Download the file to see the rest.', content: 'This is the content of the file. The file itself has the exact pages.', inside: 'Content of #', yes: 'Yes', no: 'No', picture: 'A picture without a description',
  },
} satisfies Record<Language, Record<string, string>>;
export type Words = (typeof words)['en'];
export const useWords = (): Words => words[useReader().language];
