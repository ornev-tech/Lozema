import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* These fields bring their words along, so that pages without them do not load them. `#` stands for a number or a value. */
const words = {
  ar: {
    country: 'الدولة', phone: 'رقم الهاتف', notPhone: 'اكتب أرقامًا فقط، مثل 0112345678.', shortPhone: 'رقم الهاتف ناقص.', longPhone: 'رقم الهاتف أطول من المسموح.', noCode: 'رمز الدولة غير معروف.',
    unfinished: 'القيمة ناقصة. المطلوب: #.', tooMany: 'القيمة أطول من المطلوب: #.',
    notColor: 'اكتب لونًا مثل ‎#138296.', colors: 'ألوان جاهزة', onWhite: 'الكتابة البيضاء أوضح فوق هذا اللون. التباين #.', onBlack: 'الكتابة السوداء أوضح فوق هذا اللون. التباين #.',
    from: 'من', to: 'إلى', chooseIcon: 'اختر أيقونة', findIcon: 'ابحث عن أيقونة', noIcon: 'لا توجد أيقونة بهذا الاسم.', iconGroup: 'المجموعة', allIcons: 'كل الأيقونات', baseIcons: 'الأساسية',
    chooseDays: 'اختر الأيام', days: 'الأيام المختارة', chooseMonth: 'اختر الشهر', year: 'السنة', previousYear: 'السنة السابقة', nextYear: 'السنة التالية',
    twice: '«#» مضاف من قبل.', tagHint: 'اضغط Enter بعد كل وسم.', added: 'أُضيف #', removed: 'حُذف #', suggestions: 'اقتراحات',
    edit: 'تعديل', save: 'حفظ', cancel: 'إلغاء', empty: 'فارغ', notSaved: 'لم يُحفظ. حاول مرة أخرى.', clear: 'مسح',
  },
  en: {
    country: 'Country', phone: 'Phone number', notPhone: 'Write digits only, such as 0112345678.', shortPhone: 'The phone number is not complete.', longPhone: 'The phone number is too long.', noCode: 'This country code is not known.',
    unfinished: 'The value is not complete. Needed: #.', tooMany: 'The value is longer than needed: #.',
    notColor: 'Write a color such as #138296.', colors: 'Ready colors', onWhite: 'White text is easier to read on this color. Contrast #.', onBlack: 'Black text is easier to read on this color. Contrast #.',
    from: 'From', to: 'To', chooseIcon: 'Choose an icon', findIcon: 'Find an icon', noIcon: 'No icon has this name.', iconGroup: 'Group', allIcons: 'All icons', baseIcons: 'Basic',
    chooseDays: 'Choose days', days: 'Chosen days', chooseMonth: 'Choose a month', year: 'Year', previousYear: 'Previous year', nextYear: 'Next year',
    twice: '“#” is there already.', tagHint: 'Press Enter after each tag.', added: 'Added #', removed: 'Removed #', suggestions: 'Suggestions',
    edit: 'Edit', save: 'Save', cancel: 'Cancel', empty: 'Empty', notSaved: 'Not saved. Try again.', clear: 'Clear',
  },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];

export const characters: CountForms = {
  ar: { zero: '# خانة', one: 'خانة واحدة', two: 'خانتان', few: '# خانات', many: '# خانة', other: '# خانة' },
  en: { one: '# character', other: '# characters' },
};
export const dayCount: CountForms = {
  ar: { zero: 'لا أيام', one: 'يوم واحد', two: 'يومان', few: '# أيام', many: '# يومًا', other: '# يوم' },
  en: { one: '# day', other: '# days' },
};
