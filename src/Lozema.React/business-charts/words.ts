import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { right: 'المحور الأيمن', left: 'المحور الأيسر', goal: 'هدف #', kinds: 'معنى الألوان', start: 'البداية', rise: 'زيادة', fall: 'نقص', sum: 'مجموع', step: 'البند', change: 'التغير', level: 'المجموع حتى هنا', value: 'القيمة', target: 'الهدف', difference: 'الفرق عن الهدف', above: 'أعلى من الهدف بمقدار #', below: 'أقل من الهدف بمقدار #', on: 'عند الهدف', range: 'النطاق', none: 'لا توجد بيانات', missing: 'لا قيمة', read: 'قراءة القيم', last: 'لا يمكن إخفاء آخر مجموعة', groups: 'المجموعات', group: 'المجموعة', together: 'في المكان نفسه', area: 'المساحة', along: 'أفقيًا', up: 'رأسيًا' },
  en: { right: 'right axis', left: 'left axis', goal: 'Goal of #', kinds: 'What the colors mean', start: 'Start', rise: 'Rise', fall: 'Fall', sum: 'Total', step: 'Step', change: 'Change', level: 'Total so far', value: 'Value', target: 'Target', difference: 'Difference from the target', above: '# above the target', below: '# below the target', on: 'On the target', range: 'Range', none: 'No data', missing: 'No value', read: 'Read the values', last: 'The last group cannot be hidden', groups: 'Groups', group: 'Group', together: 'In the same place', area: 'Area', along: 'Across', up: 'Up' },
} satisfies Record<Language, Record<string, string>>;

export const useOwnWords = () => words[useReader().language];
