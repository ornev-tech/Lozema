/** @jsxImportSource react */
import type { Language } from '@lozema/core';
import { LozemaProvider } from '@lozema/react';
import { Code } from '../Code';

/** The code number `at` of a guide. The build draws it and the page brings it to life, so both have to say the same. */
export function GuideCode({ code, at, language }: { code: string; at: number; language: Language }) {
  const t = (ar: string, en: string) => (language === 'ar' ? ar : en);
  return (
    <LozemaProvider language={language}>
      <Code code={code} label={`${t('شيفرة', 'Code')} ${at}`} copy={t('نسخ الشيفرة', 'Copy the code')} />
    </LozemaProvider>
  );
}
