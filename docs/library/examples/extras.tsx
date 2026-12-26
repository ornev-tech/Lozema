/** @jsxImportSource react */
/* The examples of the library site for the parts that came last, all on one page, for the pictures. */
import { Footer, ImageCarousel, MapView, Rating, SignaturePad } from '../site/groups/extras/samples';
import { ChartLegend, LookupCreate, Sparkline } from '../site/samples';
import type { Example } from './main';
import { Part } from './Part';

export const extras: Example = t => (
  <>
    <h1>{t('مكونات إضافية', 'More components')}</h1>
    <Part title={t('التقييم', 'Rating')}><Rating t={t} /></Part>
    <Part title={t('التوقيع', 'Signature')} wide><SignaturePad t={t} /></Part>
    <Part title={t('اختيار سجل أو إضافته', 'Lookup with a new record')} wide><div className="lib-form"><LookupCreate t={t} values={{}} /></div></Part>
    <Part title={t('عارض الصور', 'Image carousel')} wide><ImageCarousel t={t} /></Part>
    <Part title={t('الخريطة', 'Map')} wide><MapView t={t} /></Part>
    <Part title={t('مفتاح الرسم والرسم المصغّر', 'Chart legend and sparkline')} wide><ChartLegend t={t} /><Sparkline t={t} /></Part>
    <Part title={t('تذييل الصفحة', 'Footer')} wide><Footer t={t} /></Part>
  </>
);
