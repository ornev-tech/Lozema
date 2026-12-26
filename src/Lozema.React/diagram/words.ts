import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { none: 'لا توجد خطوات', newStep: 'خطوة جديدة', tools: 'أدوات المخطط', add: 'إضافة خطوة', name: 'اسم الخطوة', connect: 'وصل بخطوة', cutLink: 'فك الوصلة', kind: 'النوع', step: 'خطوة', decision: 'قرار', end: 'بداية أو نهاية', remove: 'حذف الخطوة', arrange: 'ترتيب تلقائي', size: 'الحجم: #', fit: 'ملء المكان', leads: 'يؤدي إلى: #', last: 'لا يؤدي إلى شيء', added: 'أضيفت «#»', removed: 'حُذفت «#»', moved: 'نُقلت «#»', connected: 'وُصلت «#» بـ «*»', cut: 'فُكت الوصلة بين «#» و«*»', arranged: 'رُتب المخطط', comma: '، ' },
  en: { none: 'No steps', newStep: 'New step', tools: 'Tools of the diagram', add: 'Add a step', name: 'Name of the step', connect: 'Connect to', cutLink: 'Remove a link', kind: 'Kind', step: 'Step', decision: 'Decision', end: 'Start or end', remove: 'Delete the step', arrange: 'Arrange', size: 'Size: #', fit: 'Fit the place', leads: 'Leads to: #', last: 'Leads nowhere', added: '“#” was added', removed: '“#” was deleted', moved: '“#” was moved', connected: '“#” is connected to “*”', cut: 'The link from “#” to “*” was removed', arranged: 'The diagram was arranged', comma: ', ' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
