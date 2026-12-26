/** @jsxImportSource react */
/* The charts for reports on one page, for the pictures. */
import { ComboChart } from '../site/groups/business-charts/samples';
import { ComboBelowZero, ComboCut, ComboEmpty, ComboLtr, ComboOneAxis, ComboStacked } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const businessCharts: Example = t => (
  <>
    <h1>{t('رسوم التقارير', 'Charts for reports')}</h1>
    <Part title={t('رسم مركب', 'Combination chart')} wide><ComboChart t={t} /><ComboStacked t={t} /><ComboOneAxis t={t} /></Part>
    <Part title={t('قيم تحت الصفر، ومحور قرب القيم', 'Below zero, and an axis near the values')} wide><ComboBelowZero t={t} /><ComboCut t={t} /><ComboLtr t={t} /><ComboEmpty t={t} /></Part>
  </>
);
