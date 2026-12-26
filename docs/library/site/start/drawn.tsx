/** @jsxImportSource react */
/* Runs in the build and not in a page. */
import type { Language } from '@lozema/core';
import { renderToString } from 'react-dom/server';
import { GuideCode } from './GuideCode';

/** The box that guide.tsx takes over. */
export const drawnCode = (code: string, at: number, language: Language) => `<div data-code="${at}">${renderToString(<GuideCode code={code} at={at} language={language} />, { identifierPrefix: `code${at}` })}</div>`;
