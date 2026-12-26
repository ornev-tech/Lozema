/** @jsxImportSource react */
/* The special charts on one page, for the pictures. */
import { PolarChart, RangeSelector, SankeyChart, TreeMap } from '../site/groups/special-charts/samples';
import { PolarEmpty, PolarGap, PolarHours, RangeOff, RangePlain, SankeyEmpty, TreeMapEmpty, TreeMapPlain } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const specialCharts: Example = t => (
  <>
    <h1>{t('رسوم متخصصة', 'Special charts')}</h1>
    <Part title={t('مخطط التدفق', 'Sankey chart')} wide><SankeyChart t={t} /><SankeyEmpty t={t} /></Part>
    <Part title={t('خريطة الأجزاء', 'Tree map')} wide><TreeMap t={t} /><TreeMapPlain t={t} /><TreeMapEmpty t={t} /></Part>
    <Part title={t('الرسم القطبي', 'Polar chart')} wide><PolarChart t={t} /><PolarHours t={t} /><PolarGap t={t} /><PolarEmpty t={t} /></Part>
    <Part title={t('محدد الفترة', 'Range selector')} wide><RangeSelector t={t} /><RangePlain t={t} /><RangeOff t={t} /></Part>
  </>
);
