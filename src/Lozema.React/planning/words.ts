import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a name or a number, `$` for a time and `%` for a row. */
const words = {
  ar: {
    day: 'يوم', week: 'أسبوع', view: 'طريقة العرض', today: 'اليوم', earlier: 'السابق', later: 'التالي', noRows: 'لا أحد لجدولته بعد', add: 'موعد جديد: #', row: 'الصف', open: 'فتح السجل', moveTo: 'في صف', change: 'تغيير الموعد',
    sooner: 'أبكر', after: 'أبعد', shorter: 'أقصر', longer: 'أطول', moved: '«#»: $، %', undone: 'عاد «#» إلى موعده',
    days: 'أيام', weeks: 'أسابيع', months: 'أشهر', scale: 'المقياس', task: 'المهمة', dates: 'المدة', noTasks: 'لا مهام بعد', menu: 'تغيير: #', dayEarlier: 'يوم أبكر', dayLater: 'يوم أبعد', dayLonger: 'أطول بيوم', dayShorter: 'أقصر بيوم',
    follows: 'بعد: #', tooEarly: 'يبدأ قبل أن ينتهي: #', close: 'طي: #', show: 'إظهار ما تحت: #', milestone: 'حدث بارز', time: 'الساعات',
  },
  en: {
    day: 'Day', week: 'Week', view: 'View', today: 'Today', earlier: 'Earlier', later: 'Later', noRows: 'Nobody to plan for yet', add: 'New event: #', row: 'Row', open: 'Open the record', moveTo: 'In the row of', change: 'Change the time',
    sooner: 'Earlier', after: 'Later', shorter: 'Shorter', longer: 'Longer', moved: '“#”: $, %', undone: '“#” is back at its time',
    days: 'Days', weeks: 'Weeks', months: 'Months', scale: 'Scale', task: 'Task', dates: 'Dates', noTasks: 'No tasks yet', menu: 'Change: #', dayEarlier: 'One day earlier', dayLater: 'One day later', dayLonger: 'One day longer', dayShorter: 'One day shorter',
    follows: 'After: #', tooEarly: 'Starts before the end of: #', close: 'Close: #', show: 'Show what is below: #', milestone: 'Milestone', time: 'Hours',
  },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

export const eventCount: CountForms = {
  ar: { zero: 'لا مواعيد', one: 'موعد واحد', two: 'موعدان', few: '# مواعيد', many: '# موعدًا', other: '# موعد' },
  en: { one: '# event', other: '# events' },
};
