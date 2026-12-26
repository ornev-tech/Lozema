import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: {
    skip: 'تجاوز إلى المحتوى', side: 'القائمة الجانبية', back: 'الرجوع إلى الصفحة السابقة', search: 'ابحث عن صفحة', language: 'اللغة', theme: 'المظهر', device: 'مثل الجهاز', contrast: 'تباين عالٍ',
    notices: 'الإشعارات', fresh: 'الجديد:', readAll: 'تحديد الكل كمقروء', none: 'لا إشعارات بعد', all: 'كل الإشعارات', unread: 'غير مقروء', account: 'حساب', sections: 'أقسام التطبيق', menu: 'القائمة الرئيسية',
    pages: 'عدد الصفحات', find: 'ابحث في الصفحات', noPage: 'لا توجد صفحة بهذا الاسم', opensNew: 'يفتح في نافذة جديدة',
  },
  en: {
    skip: 'Skip to content', side: 'Side menu', back: 'Back to the previous page', search: 'Search pages', language: 'Language', theme: 'Theme', device: 'Same as the device', contrast: 'High contrast',
    notices: 'Notices', fresh: 'new:', readAll: 'Mark all as read', none: 'No notices yet', all: 'All notices', unread: 'Unread', account: 'Account of', sections: 'Sections', menu: 'Main menu',
    pages: 'Pages', find: 'Find a page', noPage: 'No page has this name', opensNew: 'opens in a new window',
  },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
