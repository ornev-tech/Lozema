import type { CountForms, Language } from '@lozema/core';
import type { MessageTone } from '../index';

export const words = {
  ar: { title: 'رسائل الصفحة', all: 'الكل', kinds: 'نوع الرسائل', details: 'التفاصيل', dismiss: 'إزالة الرسالة: #', none: 'لا رسائل' },
  en: { title: 'Messages of this page', all: 'All', kinds: 'Kind of message', details: 'Details', dismiss: 'Remove the message: #', none: 'No messages' },
} satisfies Record<Language, Record<string, string>>;

export const toneNames: Record<Language, Record<MessageTone, string>> = {
  ar: { danger: 'أخطاء', warning: 'تحذيرات', info: 'معلومات', success: 'رسائل نجاح' },
  en: { danger: 'Errors', warning: 'Warnings', info: 'Information', success: 'Successes' },
};
/** Before one message, for screen readers. */
export const toneName: Record<Language, Record<MessageTone, string>> = {
  ar: { danger: 'خطأ', warning: 'تحذير', info: 'معلومة', success: 'تم' },
  en: { danger: 'Error', warning: 'Warning', info: 'Information', success: 'Success' },
};
export const toneCounts: Record<MessageTone, CountForms> = {
  danger: { ar: { zero: 'لا أخطاء', one: 'خطأ واحد', two: 'خطآن', few: '# أخطاء', many: '# خطأً', other: '# خطأ' }, en: { one: '1 error', other: '# errors' } },
  warning: { ar: { zero: 'لا تحذيرات', one: 'تحذير واحد', two: 'تحذيران', few: '# تحذيرات', many: '# تحذيرًا', other: '# تحذير' }, en: { one: '1 warning', other: '# warnings' } },
  info: { ar: { zero: 'لا معلومات', one: 'معلومة واحدة', two: 'معلومتان', few: '# معلومات', many: '# معلومة', other: '# معلومة' }, en: { one: '1 note', other: '# notes' } },
  success: { ar: { zero: 'لا رسائل نجاح', one: 'رسالة نجاح واحدة', two: 'رسالتا نجاح', few: '# رسائل نجاح', many: '# رسالة نجاح', other: '# رسالة نجاح' }, en: { one: '1 success', other: '# successes' } },
};
/** After the number of the worst ones. */
export const more: CountForms = {
  ar: { zero: '', one: 'وواحدة أخرى', two: 'واثنتان أخريان', few: 'و# أخرى', many: 'و# أخرى', other: 'و# أخرى' },
  en: { one: 'and 1 more', other: 'and # more' },
};
