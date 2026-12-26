import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { kilobytes: 'ك.ب', drop: 'أفلت الصور هنا، أو اخترها من جهازك', choose: 'اختيار صور', upTo: 'حتى #', most: 'المسموح #، ولا مكان لغيرها. احذف صورة لتضيف أخرى.', tooMany: 'لا مكان لهذه الصورة. المسموح #.', waiting: 'في الانتظار', none: 'لا توجد صور', noneText: 'لم تُضف صور بعد.', main: 'الرئيسية', view: 'عرض الصورة #', pick: 'تحديد #', picked: 'المحدد:', unpick: 'إلغاء التحديد', earlier: 'نقل # إلى الأمام', later: 'نقل # إلى الخلف', options: 'خيارات #', viewIt: 'عرض', makeMain: 'تعيين كصورة رئيسية', remove: 'حذف', removePicked: 'حذف المحدد', removeOne: 'حذف الصورة؟', removeMany: 'حذف #؟', removeText: 'تُحذف الآن، ولا يمكن التراجع.', removed: 'حُذفت الصور', moved: 'الصورة الآن في الموضع # من #', notMoved: 'لم يُحفظ الترتيب، وعاد كما كان.', keys: 'Alt مع السهم يغيّر الترتيب', broken: 'تعذّر عرض الصورة' },
  en: { kilobytes: 'KB', drop: 'Drop images here, or choose them from your device', choose: 'Choose images', upTo: 'up to #', most: '# are allowed, and there is no room for more. Delete one to add another.', tooMany: 'There is no room for this image. # are allowed.', waiting: 'Waiting', none: 'No images', noneText: 'No images were added yet.', main: 'Main', view: 'View image #', pick: 'Select #', picked: 'Selected:', unpick: 'Clear selection', earlier: 'Move # earlier', later: 'Move # later', options: 'Options for #', viewIt: 'View', makeMain: 'Set as the main image', remove: 'Delete', removePicked: 'Delete selected', removeOne: 'Delete the image?', removeMany: 'Delete #?', removeText: 'This happens now and cannot be undone.', removed: 'The images were deleted', moved: 'The image is now # of #', notMoved: 'The order was not saved and is as it was before.', keys: 'Alt and an arrow key change the order', broken: 'The image cannot be shown' },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

export const imageCount: CountForms = {
  ar: { zero: 'لا صور', one: 'صورة واحدة', two: 'صورتان', few: '# صور', many: '# صورة', other: '# صورة' },
  en: { one: '# image', other: '# images' },
};
