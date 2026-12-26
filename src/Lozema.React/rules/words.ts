import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a number, a name or a day, `$` for a second one. */
const words = {
  ar: {
    when: 'عندما', chooseEvent: 'اختر الحدث', if: 'إذا', conditions: 'شروط القاعدة', match: 'يجب أن يتحقق', thenDo: 'نفّذ', always: 'تعمل القاعدة في كل مرة. أضف شرطًا لتقييدها.', chooseFirst: 'اختر الحدث أولًا، ثم تظهر شروطه.', noFields: 'لا شروط لهذا الحدث.',
    step: 'الإجراء #', chooseStep: 'اختر الإجراء', addStep: 'إضافة إجراء', removeStep: 'حذف الإجراء #', stepUp: 'نقل الإجراء # إلى أعلى', stepDown: 'نقل الإجراء # إلى أسفل', noSteps: 'لا إجراءات بعد. أضف ما يجب أن يحدث.', stepMoved: 'الإجراء الآن رقم # من $',
    eventMissing: 'اختر الحدث الذي يبدأ القاعدة.', stepsMissing: 'أضف إجراءً واحدًا على الأقل.', stepMissing: 'اختر الإجراء.', valueMissing: 'هذه الخانة مطلوبة.', choose: 'اختر',
    every: 'كل', unit: 'الوحدة', day: 'يوم', week: 'أسبوع', month: 'شهر', year: 'سنة', on: 'في أيام', start: 'يبدأ', monthly: 'في الشهر', ends: 'ينتهي', never: 'لا ينتهي', until: 'في تاريخ', times: 'بعد عدد مرات', untilDay: 'آخر يوم', timesCount: 'عدد المرات', next: 'المواعيد القادمة', noNext: 'لا مواعيد في هذه القاعدة.',
    onDate: 'يوم # من الشهر', nth: '$ # من الشهر', n1: 'الأول', n2: 'الثاني', n3: 'الثالث', n4: 'الرابع', nLast: 'الأخير',
    dayMissing: 'اختر يومًا واحدًا على الأقل.', startMissing: 'اختر يوم البداية.', untilMissing: 'اختر آخر يوم.', untilEarly: 'آخر يوم قبل البداية.', everyWrong: 'اكتب عددًا من 1 إلى 999.', timesWrong: 'اكتب عدد المرات.',
    inDays: '#، $', dateIn: '#، في $', upTo: '#، حتى $', count: '#، $', monthDays: 'الأشهر الأقصر تأخذ آخر يوم فيها.',
  },
  en: {
    when: 'When', chooseEvent: 'Choose an event', if: 'If', conditions: 'Conditions of the rule', match: 'It must meet', thenDo: 'Then', always: 'The rule runs every time. Add a condition to narrow it.', chooseFirst: 'Choose the event first. Its conditions show then.', noFields: 'This event has no conditions.',
    step: 'Action #', chooseStep: 'Choose an action', addStep: 'Add an action', removeStep: 'Remove action #', stepUp: 'Move action # up', stepDown: 'Move action # down', noSteps: 'No actions yet. Add what should happen.', stepMoved: 'The action is now number # of $',
    eventMissing: 'Choose the event that starts the rule.', stepsMissing: 'Add at least one action.', stepMissing: 'Choose the action.', valueMissing: 'This is required.', choose: 'Choose',
    every: 'Every', unit: 'Unit', day: 'Day', week: 'Week', month: 'Month', year: 'Year', on: 'On', start: 'Starts', monthly: 'In the month', ends: 'Ends', never: 'Never', until: 'On a date', times: 'After a number of times', untilDay: 'Last day', timesCount: 'Number of times', next: 'Next dates', noNext: 'This rule gives no dates.',
    onDate: 'day # of the month', nth: 'the # $ of the month', n1: 'first', n2: 'second', n3: 'third', n4: 'fourth', nLast: 'last',
    dayMissing: 'Choose at least one day.', startMissing: 'Choose the first day.', untilMissing: 'Choose the last day.', untilEarly: 'The last day is before the start.', everyWrong: 'Write a number from 1 to 999.', timesWrong: 'Write the number of times.',
    inDays: '# on $', dateIn: '# on $', upTo: '#, until $', count: '#, $', monthDays: 'Shorter months use their last day.',
  },
} satisfies Record<Language, Record<string, string>>;

export type Words = (typeof words)['ar'];
export const wordsOf = (language: Language): Words => words[language];
export const useWords = (): Words => words[useReader().language];

export const everyForms: Record<'day' | 'week' | 'month' | 'year', CountForms> = {
  day: { ar: { zero: '', one: 'كل يوم', two: 'كل يومين', few: 'كل # أيام', many: 'كل # يومًا', other: 'كل # يوم' }, en: { one: 'Every day', other: 'Every # days' } },
  week: { ar: { zero: '', one: 'كل أسبوع', two: 'كل أسبوعين', few: 'كل # أسابيع', many: 'كل # أسبوعًا', other: 'كل # أسبوع' }, en: { one: 'Every week', other: 'Every # weeks' } },
  month: { ar: { zero: '', one: 'كل شهر', two: 'كل شهرين', few: 'كل # أشهر', many: 'كل # شهرًا', other: 'كل # شهر' }, en: { one: 'Every month', other: 'Every # months' } },
  year: { ar: { zero: '', one: 'كل سنة', two: 'كل سنتين', few: 'كل # سنوات', many: 'كل # سنة', other: 'كل # سنة' }, en: { one: 'Every year', other: 'Every # years' } },
};
export const timesForms: CountForms = {
  ar: { zero: '# مرة', one: 'مرة واحدة', two: 'مرتين', few: '# مرات', many: '# مرة', other: '# مرة' },
  en: { one: 'once', other: '# times' },
};
