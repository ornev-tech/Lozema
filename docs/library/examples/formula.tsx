/** @jsxImportSource react */
/* The formula editor on one page, for the pictures. */
import { FormulaEditor } from '../site/groups/formula/samples';
import { FormulaOff, FormulaRead, FormulaWrong, FormulaZero } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const formula: Example = t => (
  <>
    <h1>{t('المعادلات', 'Formulas')}</h1>
    <Part title={t('محرر المعادلات', 'Formula editor')} wide><FormulaEditor t={t} /></Part>
    <Part title={t('خطأ', 'A mistake')} wide><FormulaWrong t={t} /></Part>
    <Part title={t('بلا نتيجة', 'Without a result')} wide><FormulaZero t={t} /></Part>
    <Part title={t('معطل وللقراءة فقط', 'Off and read only')} wide><FormulaOff t={t} /><FormulaRead t={t} /></Part>
  </>
);
