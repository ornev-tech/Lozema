import type { Language } from '@lozema/core';
import { useReader } from '../index';

/** For each function what it does, and the names of what it takes. */
type Meaning = readonly [does: string, takes: string];
const functions: Record<Language, Record<string, Meaning>> = {
  ar: {
    IF: ['إذا تحقق شرط', 'الشرط، إذا تحقق، وإلا'], AND: ['كل الشروط', 'شرط، شرط، …'], OR: ['أحد الشروط', 'شرط، شرط، …'], NOT: ['عكس الشرط', 'شرط'], ISEMPTY: ['هل هو فارغ', 'قيمة'], IFEMPTY: ['بديل للفارغ', 'قيمة، البديل'],
    SUM: ['المجموع', 'رقم، رقم، …'], MIN: ['الأصغر', 'رقم، رقم، …'], MAX: ['الأكبر', 'رقم، رقم، …'], ROUND: ['تقريب', 'رقم، عدد الخانات'], FLOOR: ['تقريب لأسفل', 'رقم'], CEILING: ['تقريب لأعلى', 'رقم'], ABS: ['بلا إشارة', 'رقم'],
    LENGTH: ['عدد الحروف', 'نص'], LEFT: ['أول الحروف', 'نص، العدد'], RIGHT: ['آخر الحروف', 'نص، العدد'], TRIM: ['حذف الفراغات', 'نص'], UPPER: ['حروف كبيرة', 'نص'], LOWER: ['حروف صغيرة', 'نص'], CONTAINS: ['هل يحتوي', 'نص، الجزء'],
    TODAY: ['اليوم', ''], DATE: ['تاريخ', 'السنة، الشهر، اليوم'], YEAR: ['السنة', 'تاريخ'], MONTH: ['الشهر', 'تاريخ'], DAY: ['اليوم من الشهر', 'تاريخ'], DAYS: ['الأيام بين تاريخين', 'من، إلى'], ADDDAYS: ['إضافة أيام', 'تاريخ، عدد الأيام'],
  },
  en: {
    IF: ['If a condition holds', 'condition, then, otherwise'], AND: ['All conditions', 'condition, condition, …'], OR: ['One of the conditions', 'condition, condition, …'], NOT: ['The opposite', 'condition'], ISEMPTY: ['Is it empty', 'value'], IFEMPTY: ['Instead of empty', 'value, instead'],
    SUM: ['Sum', 'number, number, …'], MIN: ['Smallest', 'number, number, …'], MAX: ['Largest', 'number, number, …'], ROUND: ['Round', 'number, digits'], FLOOR: ['Round down', 'number'], CEILING: ['Round up', 'number'], ABS: ['Without its sign', 'number'],
    LENGTH: ['Number of letters', 'text'], LEFT: ['First letters', 'text, count'], RIGHT: ['Last letters', 'text, count'], TRIM: ['Without spaces around', 'text'], UPPER: ['Capital letters', 'text'], LOWER: ['Small letters', 'text'], CONTAINS: ['Contains', 'text, part'],
    TODAY: ['Today', ''], DATE: ['Date', 'year, month, day'], YEAR: ['Year', 'date'], MONTH: ['Month', 'date'], DAY: ['Day of the month', 'date'], DAYS: ['Days between two dates', 'from, to'], ADDDAYS: ['Add days', 'date, days'],
  },
};
/** The functions as the menu shows them. */
export const kinds = { logic: 'IF AND OR NOT ISEMPTY IFEMPTY', numbers: 'SUM MIN MAX ROUND FLOOR CEILING ABS', texts: 'LENGTH LEFT RIGHT TRIM UPPER LOWER CONTAINS', dates: 'TODAY DATE YEAR MONTH DAY DAYS ADDDAYS' };

const words = {
  ar: {
    field: 'إدراج حقل', function: 'إدراج دالة', logic: 'شروط', numbers: 'أرقام', texts: 'نصوص', dates: 'تواريخ', result: 'النتيجة بقيم المثال', correct: 'المعادلة صحيحة', unfinished: 'لم تكتمل بعد', empty: 'فارغ', yes: 'نعم', no: 'لا', show: 'إظهار الموضع', found: 'الاقتراحات: #',
    types: { number: 'رقم', text: 'نص', yesno: 'نعم أو لا', date: 'تاريخ', order: 'رقم أو تاريخ' },
    problems: {
      empty: 'المعادلة فارغة.', long: 'المعادلة أو رقم فيها أطول من المسموح.', deep: 'الأقواس متداخلة أكثر من المسموح.', character: 'الرمز «#» لا مكان له هنا. النص يُكتب بين علامتي "…"، والحقل بين قوسين […].', quote: 'نص لم يُغلق. أضف علامة " في نهايته.', bracket: 'اسم حقل لم يُغلق. أضف ] في نهايته.',
      field: 'لا يوجد حقل باسم «#».', function: 'لا توجد دالة باسم «#».', missing: 'تنقص قيمة هنا.', close: 'قوس لم يُغلق. أضف ) في نهايته.', extra: 'لا يُنتظر شيء هنا. ربما تنقص علامة مثل + أو فاصلة.', arguments: 'عدد القيم في «#» غير صحيح.', type: 'المطلوب هنا: #.', gives: 'نتيجة المعادلة يجب أن تكون: #.',
    },
    failures: { zero: 'لا نتيجة بقيم المثال: قسمة على صفر.', large: 'لا نتيجة بقيم المثال: القيمة أكبر من المسموح.', date: 'لا نتيجة بقيم المثال: تاريخ غير موجود.' },
  },
  en: {
    field: 'Insert a field', function: 'Insert a function', logic: 'Conditions', numbers: 'Numbers', texts: 'Text', dates: 'Dates', result: 'Result with the example values', correct: 'The formula is correct', unfinished: 'Not finished yet', empty: 'empty', yes: 'Yes', no: 'No', show: 'Show the place', found: 'Suggestions: #',
    types: { number: 'a number', text: 'text', yesno: 'yes or no', date: 'a date', order: 'a number or a date' },
    problems: {
      empty: 'The formula is empty.', long: 'The formula, or a number in it, is longer than allowed.', deep: 'There are more brackets in each other than allowed.', character: '“#” has no place here. Text stands in "…", a field in […].', quote: 'A text is not closed. Add " at its end.', bracket: 'The name of a field is not closed. Add ] at its end.',
      field: 'There is no field named “#”.', function: 'There is no function named “#”.', missing: 'A value is missing here.', close: 'A bracket is not closed. Add ) at its end.', extra: 'Nothing is expected here. Perhaps a sign such as + or a comma is missing.', arguments: '“#” has the wrong number of values.', type: 'Expected here: #.', gives: 'The result of the formula has to be #.',
    },
    failures: { zero: 'No result with the example values: a division by zero.', large: 'No result with the example values: it is larger than allowed.', date: 'No result with the example values: there is no such date.' },
  },
};
export type FormulaWords = (typeof words)['en'];
export const useWords = (): FormulaWords & { functions: Record<string, Meaning> } => {
  const { language } = useReader();
  return { ...words[language], functions: functions[language] };
};
