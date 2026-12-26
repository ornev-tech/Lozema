import type { IconName } from '@lozema/core';

/** The name of each icon in Arabic and in English. Behind a comma stands another word people look for. A new icon does not build without its names. */
export const iconWords: Record<IconName, readonly [ar: string, en: string]> = {
  menu: ['قائمة', 'Menu'], search: ['بحث', 'Search'], bell: ['جرس, إشعارات', 'Bell, notifications'], globe: ['كرة أرضية, لغة', 'Globe, language'], sun: ['شمس, مظهر', 'Sun, theme'], moon: ['قمر, ليل', 'Moon, night'],
  user: ['مستخدم', 'User'], users: ['مستخدمون, فريق', 'Users, team'], home: ['بيت رئيسية', 'Home'], box: ['صندوق, منتج', 'Box, product'], cart: ['عربة, طلبات', 'Cart, orders'], gear: ['ترس, إعدادات', 'Gear, settings'],
  book: ['كتاب', 'Book'], palette: ['لوحة ألوان', 'Palette, colors'], history: ['سجل', 'History'], shield: ['درع, حماية', 'Shield, protection'], text: ['نص', 'Text'], plus: ['زائد, إضافة', 'Plus, add'],
  x: ['إكس, إغلاق', 'X, close'], check: ['صح', 'Check'], next: ['التالي', 'Next'], back: ['السابق', 'Back'], last: ['الأخير', 'Last'], first: ['الأول', 'First'], down: ['أسفل', 'Down'], up: ['أعلى', 'Up'],
  arrow: ['سهم', 'Arrow'], more: ['المزيد', 'More'], edit: ['قلم, تعديل', 'Pencil, edit'], trash: ['سلة, حذف', 'Trash, delete'], copy: ['نسخ', 'Copy'], download: ['تنزيل', 'Download'], upload: ['رفع', 'Upload'],
  refresh: ['تحديث', 'Refresh'], filter: ['تصفية', 'Filter'], columns: ['أعمدة', 'Columns'], list: ['قائمة نقاط', 'List'], cards: ['بطاقات', 'Cards'], eye: ['عين, عرض', 'Eye, view'], calendar: ['تقويم', 'Calendar'],
  clock: ['ساعة, وقت', 'Clock, time'], info: ['معلومة', 'Information'], alert: ['تنبيه, تحذير', 'Alert, warning'], stop: ['توقف, خطأ', 'Stop, error'], done: ['تم, نجاح', 'Done, success'], image: ['صورة', 'Image'], file: ['ملف', 'File'],
  lock: ['قفل', 'Lock'], out: ['خروج', 'Sign out'], pin: ['دبوس, تثبيت', 'Pin'], panel: ['لوحة جانبية', 'Side panel'], chart: ['رسم بياني', 'Chart'], phone: ['هاتف', 'Phone'], mail: ['بريد', 'Mail'], star: ['نجمة', 'Star'],
  key: ['مفتاح', 'Key'], send: ['إرسال', 'Send'],
};

export const iconName = (words: readonly [ar: string, en: string], at: 0 | 1): string => words[at].split(',')[0]!;
