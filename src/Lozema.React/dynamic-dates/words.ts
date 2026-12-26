import type { CountForms, Language } from '@lozema/core';
import { useReader } from '../index';

/* `#` stands for a number or a date. */
export const sentences = {
  ar: {
    any: 'أي تاريخ', between: 'من # إلى #', since: 'من # فصاعدًا', until: 'حتى #', around: 'من # قبل اليوم إلى # بعده',
    'this-day': 'اليوم', 'this-week': 'هذا الأسبوع', 'this-month': 'هذا الشهر', 'this-quarter': 'ربع السنة الحالي', 'this-year': 'هذه السنة', 'previous-day': 'أمس', 'previous-week': 'الأسبوع الماضي', 'previous-month': 'الشهر الماضي', 'previous-quarter': 'ربع السنة الماضي', 'previous-year': 'السنة الماضية', 'following-day': 'غدًا', 'following-week': 'الأسبوع القادم', 'following-month': 'الشهر القادم', 'following-quarter': 'ربع السنة القادم', 'following-year': 'السنة القادمة', 'toDate-week': 'من أول الأسبوع حتى اليوم', 'toDate-month': 'من أول الشهر حتى اليوم', 'toDate-quarter': 'من أول ربع السنة حتى اليوم', 'toDate-year': 'من أول السنة حتى اليوم',
  },
  en: {
    any: 'Any date', between: '# to #', since: 'Since #', until: 'Until #', around: '# before today to # after it',
    'this-day': 'Today', 'this-week': 'This week', 'this-month': 'This month', 'this-quarter': 'This quarter', 'this-year': 'This year', 'previous-day': 'Yesterday', 'previous-week': 'Last week', 'previous-month': 'Last month', 'previous-quarter': 'Last quarter', 'previous-year': 'Last year', 'following-day': 'Tomorrow', 'following-week': 'Next week', 'following-month': 'Next month', 'following-quarter': 'Next quarter', 'following-year': 'Next year', 'toDate-week': 'Week to date', 'toDate-month': 'Month to date', 'toDate-quarter': 'Quarter to date', 'toDate-year': 'Year to date',
  },
} satisfies Record<Language, Record<string, string>>;

const words = {
  ar: {
    period: 'الفترة', count: 'العدد', unit: 'الوحدة', before: 'أيام قبل اليوم', after: 'أيام بعد اليوم', date: 'التاريخ', from: 'من', to: 'إلى', order: 'النهاية قبل البداية.', own: 'فترات جاهزة',
    'at-day': 'يوم', 'at-this': 'الفترة الحالية', 'at-previous': 'الفترة الماضية', 'at-following': 'الفترة القادمة', 'at-toDate': 'حتى اليوم', 'at-counted': 'بعدد تختاره', 'at-fixed': 'تواريخ ثابتة',
    last: 'آخر عدد من…', next: 'القادم: عدد من…', around: 'قبل اليوم وبعده…', since: 'من تاريخ…', until: 'حتى تاريخ…', between: 'بين تاريخين…',
    day: 'أيام', week: 'أسابيع', month: 'أشهر', quarter: 'أرباع سنة', year: 'سنوات', number: 'اكتب عددًا.', missing: 'اختر التاريخ.',
  },
  en: {
    period: 'Period', count: 'Number', unit: 'Unit', before: 'Days before today', after: 'Days after today', date: 'Date', from: 'From', to: 'To', order: 'The end is before the start.', own: 'Ready periods',
    'at-day': 'One day', 'at-this': 'Current', 'at-previous': 'Previous', 'at-following': 'Next', 'at-toDate': 'Until today', 'at-counted': 'A number you choose', 'at-fixed': 'Fixed dates',
    last: 'Last number of…', next: 'Next number of…', around: 'Before and after today…', since: 'Since a date…', until: 'Until a date…', between: 'Between two dates…',
    day: 'days', week: 'weeks', month: 'months', quarter: 'quarters', year: 'years', number: 'Enter a number.', missing: 'Choose the date.',
  },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

export const counted = {
  days: { ar: { zero: '# يوم', one: 'يوم واحد', two: 'يومين', few: '# أيام', many: '# يومًا', other: '# يوم' }, en: { one: '# day', other: '# days' } },
  last: {
    day: { ar: { zero: 'آخر # يوم', one: 'اليوم', two: 'آخر يومين', few: 'آخر # أيام', many: 'آخر # يومًا', other: 'آخر # يوم' }, en: { one: 'Today', other: 'Last # days' } },
    week: { ar: { zero: 'آخر # أسبوع', one: 'الأسبوع الماضي', two: 'آخر أسبوعين', few: 'آخر # أسابيع', many: 'آخر # أسبوعًا', other: 'آخر # أسبوع' }, en: { one: 'Last week', other: 'Last # weeks' } },
    month: { ar: { zero: 'آخر # شهر', one: 'الشهر الماضي', two: 'آخر شهرين', few: 'آخر # أشهر', many: 'آخر # شهرًا', other: 'آخر # شهر' }, en: { one: 'Last month', other: 'Last # months' } },
    quarter: { ar: { zero: 'آخر # ربع سنة', one: 'ربع السنة الماضي', two: 'آخر ربعين من السنة', few: 'آخر # أرباع سنة', many: 'آخر # ربع سنة', other: 'آخر # ربع سنة' }, en: { one: 'Last quarter', other: 'Last # quarters' } },
    year: { ar: { zero: 'آخر # سنة', one: 'السنة الماضية', two: 'آخر سنتين', few: 'آخر # سنوات', many: 'آخر # سنة', other: 'آخر # سنة' }, en: { one: 'Last year', other: 'Last # years' } },
  },
  next: {
    day: { ar: { zero: '# يوم من اليوم', one: 'اليوم', two: 'اليوم وغدًا', few: '# أيام من اليوم', many: '# يومًا من اليوم', other: '# يوم من اليوم' }, en: { one: 'Today', other: 'Next # days' } },
    week: { ar: { zero: '# أسبوع قادم', one: 'الأسبوع القادم', two: 'الأسبوعان القادمان', few: '# أسابيع قادمة', many: '# أسبوعًا قادمًا', other: '# أسبوع قادم' }, en: { one: 'Next week', other: 'Next # weeks' } },
    month: { ar: { zero: '# شهر قادم', one: 'الشهر القادم', two: 'الشهران القادمان', few: '# أشهر قادمة', many: '# شهرًا قادمًا', other: '# شهر قادم' }, en: { one: 'Next month', other: 'Next # months' } },
    quarter: { ar: { zero: '# ربع سنة قادم', one: 'ربع السنة القادم', two: 'الربعان القادمان من السنة', few: '# أرباع سنة قادمة', many: '# ربع سنة قادم', other: '# ربع سنة قادم' }, en: { one: 'Next quarter', other: 'Next # quarters' } },
    year: { ar: { zero: '# سنة قادمة', one: 'السنة القادمة', two: 'السنتان القادمتان', few: '# سنوات قادمة', many: '# سنة قادمة', other: '# سنة قادمة' }, en: { one: 'Next year', other: 'Next # years' } },
  },
} satisfies { days: CountForms; last: Record<string, CountForms>; next: Record<string, CountForms> };
