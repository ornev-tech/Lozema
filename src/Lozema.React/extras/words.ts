import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* These parts bring their words along, so that pages without them do not load them. `#` stands for a number, `%` for how many there are. */
const words = {
  ar: {
    score: '# من %', noScore: 'بلا تقييم', clearScore: 'مسح التقييم',
    draw: 'رسم', type: 'كتابة', way: 'طريقة التوقيع', pad: 'مساحة التوقيع', empty: 'لا يوجد توقيع', signed: 'موقّع', typed: 'الاسم الكامل', clear: 'مسح التوقيع', undo: 'تراجع عن آخر خط', drawHint: 'وقّع هنا بالإصبع أو القلم أو الفأرة',
    images: 'صور', previous: 'الصورة السابقة', next: 'الصورة التالية', place: '# من %', open: 'تكبير الصورة', broken: 'تعذّر عرض الصورة', noImages: 'لا توجد صور',
    zoomIn: 'تكبير', zoomOut: 'تصغير', whole: 'عرض الخريطة كلها', table: 'عرض البيانات في جدول', name: 'المكان', value: 'القيمة', missing: 'لا قيمة', from: 'من # إلى %', noMap: 'لا توجد أماكن', keys: 'حرّك الخريطة بمفاتيح الأسهم', noTiles: 'تعذّر تحميل خلفية الخريطة',
    version: 'الإصدار', links: 'روابط الصفحة', opensNew: 'يفتح في نافذة جديدة',
  },
  en: {
    score: '# of %', noScore: 'No rating', clearScore: 'Clear the rating',
    draw: 'Draw', type: 'Type', way: 'How to sign', pad: 'Signature area', empty: 'No signature', signed: 'Signed', typed: 'Full name', clear: 'Clear the signature', undo: 'Undo the last line', drawHint: 'Sign here with a finger, a pen or the mouse',
    images: 'Images', previous: 'Previous image', next: 'Next image', place: '# of %', open: 'Show the image large', broken: 'The image cannot be shown', noImages: 'No images',
    zoomIn: 'Zoom in', zoomOut: 'Zoom out', whole: 'Show the whole map', table: 'Show data as a table', name: 'Place', value: 'Value', missing: 'No value', from: '# to %', noMap: 'No places', keys: 'Move the map with the arrow keys', noTiles: 'The background of the map did not load',
    version: 'Version', links: 'Links of the page', opensNew: 'opens in a new window',
  },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];

export const reviews: CountForms = {
  ar: { zero: 'لا تقييمات', one: 'تقييم واحد', two: 'تقييمان', few: '# تقييمات', many: '# تقييمًا', other: '# تقييم' },
  en: { one: '# review', other: '# reviews' },
};
