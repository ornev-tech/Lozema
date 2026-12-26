/** @jsxImportSource react */
/* The moving period in each of its states on one page, for the pictures. */
import { DynamicDateRange } from '../site/groups/dynamic-dates/samples';
import { DynamicAround, DynamicBetween, DynamicOff, DynamicOwn, DynamicQuarter, DynamicRead } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const dynamicDates: Example = t => (
  <>
    <h1>{t('الفترات المتحركة', 'Moving periods')}</h1>
    <Part title={t('عدد ووحدة', 'A number and a unit')}><DynamicDateRange t={t} /><DynamicAround t={t} /></Part>
    <Part title={t('بلا رقم ولا تاريخ', 'Without a number or a date')}><DynamicQuarter t={t} /><DynamicOwn t={t} /></Part>
    <Part title={t('بين تاريخين', 'Between two dates')}><DynamicBetween t={t} /></Part>
    <Part title={t('معطل وللقراءة فقط', 'Off and read only')}><DynamicOff t={t} /><DynamicRead t={t} /></Part>
  </>
);
