/** @jsxImportSource react */
/* The charts for reports on one page, for the pictures. */
import { BulletChart, ComboChart, ScatterChart, WaterfallChart } from '../site/groups/business-charts/samples';
import { BulletBelowZero, BulletEmpty, BulletOpens, BulletUnits, ComboBelowZero, ComboCut, ComboEmpty, ComboLtr, ComboOneAxis, ComboStacked, ScatterBubbles, ScatterEmpty, ScatterMany, ScatterOpens, ScatterTogether, WaterfallBelowZero, WaterfallCosts, WaterfallEmpty, WaterfallOpens } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const businessCharts: Example = t => (
  <>
    <h1>{t('رسوم التقارير', 'Charts for reports')}</h1>
    <Part title={t('رسم مركب', 'Combination chart')} wide><ComboChart t={t} /><ComboStacked t={t} /><ComboOneAxis t={t} /></Part>
    <Part title={t('قيم تحت الصفر، ومحور قرب القيم', 'Below zero, and an axis near the values')} wide><ComboBelowZero t={t} /><ComboCut t={t} /><ComboLtr t={t} /><ComboEmpty t={t} /></Part>
    <Part title={t('رسم الشلال', 'Waterfall chart')} wide><WaterfallChart t={t} /><WaterfallBelowZero t={t} /><WaterfallCosts t={t} /><WaterfallOpens t={t} /><WaterfallEmpty t={t} /></Part>
    <Part title={t('الأداء مقابل الهدف', 'Bullet chart')} wide><BulletChart t={t} /><BulletUnits t={t} /><BulletBelowZero t={t} /><BulletOpens t={t} /><BulletEmpty t={t} /></Part>
    <Part title={t('نقاط وفقاعات', 'Points and bubbles')} wide><ScatterChart t={t} /><ScatterBubbles t={t} /><ScatterTogether t={t} /><ScatterMany t={t} /><ScatterOpens t={t} /><ScatterEmpty t={t} /></Part>
  </>
);
