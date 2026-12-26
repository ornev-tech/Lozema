import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { search: 'بحث', loading: 'جارٍ التحميل', choose: 'اختيار', chosen: 'المختار', count: 'عدد المختار: #', all: 'اختيار كل ما في الصفحة', nothing: 'لا توجد نتائج', nothingText: 'جرّب كلمة أخرى.', failed: 'تعذّر تحميل القائمة', again: 'إعادة المحاولة', before: 'الصفحة السابقة', after: 'الصفحة التالية', place: '# إلى # من #', needOne: 'اختر سجلًا أولًا.' },
  en: { search: 'Search', loading: 'Loading', choose: 'Choose', chosen: 'Chosen', count: 'Chosen: #', all: 'Choose all on this page', nothing: 'No results', nothingText: 'Try another word.', failed: 'The list could not be loaded', again: 'Try again', before: 'Previous page', after: 'Next page', place: '# to # of #', needOne: 'Choose a record first.' },
} satisfies Record<Language, Record<string, string>>;
export const useWords = () => words[useReader().language];

/* Only for the parts that open later. */
const partWords = {
  ar: { list: 'القائمة', codes: 'لصق رموز', rule: 'بشرط', chosen: 'المختار', filters: 'الفلاتر', paste: 'الرموز', pasteHint: 'الصق عمودًا من جدول، أو اكتب رمزًا في كل سطر. تصلح أيضًا الفاصلة بين الرموز.', find: 'البحث عن الرموز', finding: 'جارٍ البحث: # من $', failed: 'توقف البحث قبل أن يكتمل', again: 'متابعة', added: 'أُضيف إلى المختار: #', twice: 'مكرر: #', unknown: 'غير معروف: #', refused: 'لا يمكن اختياره: #', noCodes: 'الصق رمزًا واحدًا على الأقل.', copy: 'نسخ الرموز', none: 'لم يُختر شيء بعد', noneText: 'ما تختاره يظهر هنا.', remove: 'إزالة #', removeAll: 'إزالة الكل', before: 'الصفحة السابقة', after: 'الصفحة التالية', place: '# إلى # من #', ruleHint: 'تنطبق الشروط على السجلات التي تُضاف لاحقًا أيضًا. وما اخترته بنفسك يبقى معها.', matches: 'ينطبق الآن على: #', unfinished: 'أكمل الشروط لترى عدد السجلات.', loading: 'جارٍ التحميل' },
  en: { list: 'List', codes: 'Paste codes', rule: 'By condition', chosen: 'Chosen', filters: 'Filters', paste: 'Codes', pasteHint: 'Paste a column of a spreadsheet, or write one code on each line. Commas between them work too.', find: 'Find the codes', finding: 'Searching: # of $', failed: 'The search stopped before the end', again: 'Go on', added: 'Added to the chosen: #', twice: 'Twice: #', unknown: 'Unknown: #', refused: 'Cannot be chosen: #', noCodes: 'Paste at least one code.', copy: 'Copy the codes', none: 'Nothing chosen yet', noneText: 'What you choose appears here.', remove: 'Remove #', removeAll: 'Remove all', before: 'Previous page', after: 'Next page', place: '# to # of #', ruleHint: 'The conditions also hold for records that are added later. What you chose yourself stays beside them.', matches: 'Fits now: #', unfinished: 'Complete the conditions to see how many records fit.', loading: 'Loading' },
} satisfies Record<Language, Record<string, string>>;
export const usePartWords = () => partWords[useReader().language];
