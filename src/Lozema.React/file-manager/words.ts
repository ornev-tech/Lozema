import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: {
    root: 'كل الملفات', path: 'المكان', upload: 'رفع ملفات', newFolder: 'مجلد جديد', folderName: 'اسم المجلد', create: 'إنشاء', search: 'بحث في هذا المجلد', view: 'طريقة العرض', list: 'قائمة', cards: 'بطاقات',
    name: 'الاسم', size: 'الحجم', changed: 'آخر تعديل', folder: 'مجلد', selectAll: 'اختيار الكل', select: 'اختيار #', actions: 'إجراءات #',
    open: 'فتح #', openIt: 'فتح', download: 'تنزيل #', downloadIt: 'تنزيل', rename: 'إعادة تسمية', newName: 'الاسم الجديد', save: 'حفظ', move: 'نقل', moveTitle: 'نقل # إلى', moveHere: 'نقل إلى هنا', noFolders: 'لا مجلدات هنا', moving: 'نقل # إلى «*»', movingNowhere: 'نقل #', remove: 'حذف', removeTitle: 'حذف #؟', removeText: 'لا يمكن التراجع عن الحذف.', removeFolders: 'سيُحذف كل ما في المجلدات أيضًا. لا يمكن التراجع عن الحذف.',
    selected: 'المختار: #', clear: 'إلغاء الاختيار', drop: 'أفلت الملفات هنا لرفعها إلى «#»', uploads: 'ملفات في الطريق', loading: 'جارٍ تحميل الملفات', notLoaded: 'تعذر عرض المجلد', empty: 'المجلد فارغ', emptyAdd: 'ارفع ملفات أو أنشئ مجلدًا.', emptyRead: 'لا توجد ملفات هنا.', noHits: 'لا نتائج', noHitsText: 'لا يوجد في هذا المجلد ما يطابق «#».',
    renamed: 'تغيّر اسم #', moved: 'نُقل # إلى «*»', removed: 'حُذف #', created: 'أُنشئ مجلد «#»', some: 'لم يكتمل الأمر مع: #', isEmpty: 'الملف فارغ', kilobytes: 'ك.ب', bytes: 'بايت', shown: 'المعروض: #',
  },
  en: {
    root: 'All files', path: 'Place', upload: 'Upload files', newFolder: 'New folder', folderName: 'Name of the folder', create: 'Create', search: 'Search in this folder', view: 'View', list: 'List', cards: 'Cards',
    name: 'Name', size: 'Size', changed: 'Last change', folder: 'Folder', selectAll: 'Select all', select: 'Select #', actions: 'Actions for #',
    open: 'Open #', openIt: 'Open', download: 'Download #', downloadIt: 'Download', rename: 'Rename', newName: 'New name', save: 'Save', move: 'Move', moveTitle: 'Move # to', moveHere: 'Move here', noFolders: 'No folders here', moving: 'Move # to “*”', movingNowhere: 'Move #', remove: 'Delete', removeTitle: 'Delete #?', removeText: 'This cannot be undone.', removeFolders: 'All that is in the folders goes too. This cannot be undone.',
    selected: 'Selected: #', clear: 'Clear the selection', drop: 'Drop files here to upload them to “#”', uploads: 'Files on their way', loading: 'Loading the files', notLoaded: 'The folder cannot be shown', empty: 'The folder is empty', emptyAdd: 'Upload files or make a folder.', emptyRead: 'There are no files here.', noHits: 'No results', noHitsText: 'Nothing in this folder matches “#”.',
    renamed: '# has a new name', moved: '# moved to “*”', removed: '# deleted', created: 'The folder “#” was made', some: 'This did not work for: #', isEmpty: 'The file is empty', kilobytes: 'KB', bytes: 'bytes', shown: 'Shown: #',
  },
} satisfies Record<Language, Record<string, string>>;
export const useWords = (): (typeof words)['en'] => words[useReader().language];

/* What the server answers, by its code. A code that is not here gives the last one. */
const problems = {
  ar: { offline: 'لا يوجد اتصال بالخادم', denied: 'ليس لديك صلاحية لهذا الإجراء', missing: 'لم يعد موجودًا', nameTaken: 'يوجد هنا عنصر بهذا الاسم', name: 'اسم غير صالح. لا تستخدم / \\ : * ? " < > |', tooLarge: 'الملف أكبر من المسموح', kind: 'نوع الملف غير مسموح، أو محتواه لا يطابق اسمه', unsafe: 'رفض الفحص الأمني هذا الملف', changed: 'تغيّر المجلد أثناء الطلب. حاول مرة أخرى', token: 'انتهت صلاحية الصفحة. حدّثها ثم حاول مرة أخرى', inside: 'لا يمكن نقل مجلد إلى داخله', full: 'لا توجد مساحة كافية', failed: 'لم يكتمل الطلب. حاول مرة أخرى' },
  en: { offline: 'There is no connection to the server', denied: 'You may not do this', missing: 'It is not there any more', nameTaken: 'There is something with this name here already', name: 'This name cannot be used. Leave out / \\ : * ? " < > |', tooLarge: 'The file is larger than allowed', kind: 'This kind of file is not allowed, or its content does not match its name', unsafe: 'The security check refused this file', changed: 'The folder changed meanwhile. Try again', token: 'This page is too old. Load it again and try once more', inside: 'A folder cannot move into itself', full: 'There is not enough room', failed: 'The request did not succeed. Try again' },
} satisfies Record<Language, Record<string, string>>;
export type FileProblem = keyof (typeof problems)['en'];
export const problemText = (language: Language, code: string): string => problems[language][code as FileProblem] ?? problems[language].failed;
