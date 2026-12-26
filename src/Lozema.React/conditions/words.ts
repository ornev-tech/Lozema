import type { Language } from '@lozema/core';

/* `#` stands for the name of a field, then for its comparison, then for its value. */
export const sentences = {
  ar: { whole: '# # #', without: '# #', yes: '#: نعم', no: '#: لا', between: 'بين # و#', comma: '، ', text: '«#»' },
  en: { whole: '# # #', without: '# #', yes: '#: yes', no: '#: no', between: 'is between # and #', comma: ', ', text: '“#”' },
} satisfies Record<Language, Record<string, string>>;

/** What a condition can compare. The same operator reads differently for a text, a number and a day. */
export const operatorNames = {
  ar: { contains: 'يحتوي على', without: 'لا يحتوي على', is: 'يساوي', isNot: 'لا يساوي', starts: 'يبدأ بـ', ends: 'ينتهي بـ', more: 'أكبر من', atLeast: 'أكبر من أو يساوي', less: 'أصغر من', atMost: 'أصغر من أو يساوي', between: 'بين', on: 'في يوم', before: 'قبل', after: 'بعد', oneOf: 'واحد من', noneOf: 'ليس واحدًا من', empty: 'فارغ', filled: 'غير فارغ' },
  en: { contains: 'contains', without: 'does not contain', is: 'is', isNot: 'is not', starts: 'starts with', ends: 'ends with', more: 'is more than', atLeast: 'is at least', less: 'is less than', atMost: 'is at most', between: 'is between', on: 'is on', before: 'is before', after: 'is after', oneOf: 'is one of', noneOf: 'is none of', empty: 'is empty', filled: 'is not empty' },
} satisfies Record<Language, Record<string, string>>;
export type Operator = keyof typeof operatorNames.en;
