import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../../index';

const words = {
  ar: { failed: 'تعذّر التحميل. اضغط للمحاولة مرة أخرى.', loading: 'جارٍ التحميل', comments: 'التعليقات', none: 'لا توجد تعليقات بعد', write: 'اكتب تعليقًا', writeReply: 'اكتب ردًا على #', mention: 'اكتب @ لذكر شخص', people: 'الأشخاص', add: 'إضافة', reply: 'رد', replyTo: 'رد على #', edit: 'تعديل', editOwn: 'تعديل تعليقك', save: 'حفظ', cancel: 'إلغاء', edited: 'معدّل', notSent: 'لم يُحفظ. النص ما زال هنا، حاول مرة أخرى.', previous: 'الصورة السابقة', next: 'الصورة التالية', larger: 'تكبير', smaller: 'تصغير', download: 'تنزيل', place: 'صورة # من #', noImage: 'تعذّر عرض الصورة', soon: 'ستنتهي جلستك قريبًا', left: 'سيُسجَّل خروجك بعد #.', stay: 'البقاء مسجّلًا', leave: 'تسجيل الخروج', over: 'انتهت جلستك', overText: 'ما كتبته ما زال في هذه الصفحة. سجّل الدخول في نافذة جديدة ثم عُد إليها.', signIn: 'تسجيل الدخول', close: 'إغلاق', remove: 'حذف', removeOwn: 'حذف تعليقك', removeAsk: 'حذف التعليق؟', removeText: 'يختفي النص، ويبقى الاسم والوقت ليظهر أن تعليقًا كان هنا.', gone: 'حُذف هذا التعليق', attach: 'إرفاق ملفات', files: 'ملفات التعليق', noStay: 'تعذّر تمديد الجلسة. حاول مرة أخرى.' },
  en: { failed: 'This could not be loaded. Press to try again.', loading: 'Loading', comments: 'Comments', none: 'No comments yet', write: 'Write a comment', writeReply: 'Write a reply to #', mention: 'Type @ to mention someone', people: 'People', add: 'Add', reply: 'Reply', replyTo: 'Reply to #', edit: 'Edit', editOwn: 'Edit your comment', save: 'Save', cancel: 'Cancel', edited: 'Edited', notSent: 'This was not saved. Your text is still here, try again.', previous: 'Previous image', next: 'Next image', larger: 'Zoom in', smaller: 'Zoom out', download: 'Download', place: 'Image # of #', noImage: 'The image cannot be shown', soon: 'Your session ends soon', left: 'You will be signed out in #.', stay: 'Stay signed in', leave: 'Sign out', over: 'Your session has ended', overText: 'What you wrote is still on this page. Sign in in a new window, then come back to it.', signIn: 'Sign in', close: 'Close', remove: 'Delete', removeOwn: 'Delete your comment', removeAsk: 'Delete the comment?', removeText: 'The text goes away. The name and the time stay, so that people see that a comment was here.', gone: 'This comment was deleted', attach: 'Attach files', files: 'Files of the comment', noStay: 'The session could not be kept. Try again.' },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

export const minuteCount: CountForms = {
  ar: { zero: '# دقيقة', one: 'دقيقة واحدة', two: 'دقيقتين', few: '# دقائق', many: '# دقيقة', other: '# دقيقة' },
  en: { one: '# minute', other: '# minutes' },
};
export const secondCount: CountForms = {
  ar: { zero: '# ثانية', one: 'ثانية واحدة', two: 'ثانيتين', few: '# ثوانٍ', many: '# ثانية', other: '# ثانية' },
  en: { one: '# second', other: '# seconds' },
};
