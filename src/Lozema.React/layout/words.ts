import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { width: 'عرض: #', height: 'ارتفاع: #', close: 'إغلاق: #', open: 'فتح: #', isClosed: 'مغلق' },
  en: { width: 'Width: #', height: 'Height: #', close: 'Close: #', open: 'Open: #', isClosed: 'Closed' },
} satisfies Record<Language, Record<string, string>>;

export const useWords = () => words[useReader().language];
