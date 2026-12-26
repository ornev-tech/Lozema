import type { Language } from '@lozema/core';
import { useReader } from '../index';

const words = {
  ar: { right: 'المحور الأيمن', left: 'المحور الأيسر', goal: 'هدف #' },
  en: { right: 'right axis', left: 'left axis', goal: 'Goal of #' },
} satisfies Record<Language, Record<string, string>>;

export const useOwnWords = () => words[useReader().language];
