import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { kilobytes: 'ك.ب', images: 'صور', drop: 'أفلت الملفات هنا، أو اخترها من جهازك', choose: 'اختيار ملفات', upTo: 'حتى #', most: 'المسموح #، ولا مكان لغيرها. احذف ملفًا لتضيف آخر.', tooMany: 'لا مكان لهذا الملف. المسموح #.', isEmpty: 'الملف فارغ', waiting: 'في الانتظار', loading: 'جارٍ تحميل المرفقات', notLoaded: 'تعذّر تحميل المرفقات', notLoadedText: 'لم يُحذف شيء. حاول مرة أخرى.', none: 'لا توجد مرفقات', noneText: 'لم تُضف ملفات بعد.', view: 'عرض #', download: 'تنزيل #', remove: 'حذف #', removeOne: 'حذف المرفق؟', removeText: 'يُحذف # الآن، ولا يمكن التراجع.', removeIt: 'حذف', removed: 'حُذف #', failed: 'تعذّر فتح الملف. حاول مرة أخرى.', noPdf: 'هذا المتصفح لا يعرض ملفات PDF داخل الصفحة.', openPdf: 'فتح الملف في صفحة جديدة', noConnection: 'لا يوجد اتصال بالخادم. حاول مرة أخرى.', refused: 'رفض الخادم الطلب', notAllowed: 'ليس لديك صلاحية لهذا', tooLarge: 'الملف أكبر من أن يقبله الخادم' },
  en: { kilobytes: 'KB', images: 'images', drop: 'Drop files here, or choose them from your device', choose: 'Choose files', upTo: 'up to #', most: '# are allowed, and there is no room for more. Delete one to add another.', tooMany: 'There is no room for this file. # are allowed.', isEmpty: 'The file is empty', waiting: 'Waiting', loading: 'Loading the attachments', notLoaded: 'The attachments could not be loaded', notLoadedText: 'Nothing was deleted. Try again.', none: 'No attachments', noneText: 'No files were added yet.', view: 'View #', download: 'Download #', remove: 'Delete #', removeOne: 'Delete the attachment?', removeText: '# is deleted now, and this cannot be undone.', removeIt: 'Delete', removed: '# was deleted', failed: 'The file could not be opened. Try again.', noPdf: 'This browser does not show PDF files inside a page.', openPdf: 'Open the file in a new page', noConnection: 'There is no connection to the server. Try again.', refused: 'The server refused the request', notAllowed: 'You do not have permission for this', tooLarge: 'The file is larger than the server accepts' },
} satisfies Record<Language, Record<string, string>>;
export const wordsOf = (language: Language) => words[language];
export const useWords = () => words[useReader().language];

export const fileCount: CountForms = {
  ar: { zero: 'لا ملفات', one: 'ملف واحد', two: 'ملفان', few: '# ملفات', many: '# ملفًا', other: '# ملف' },
  en: { one: '# file', other: '# files' },
};
