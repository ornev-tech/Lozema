/** @jsxImportSource react */
/* Filters that people choose, in their states on one page, for the pictures. */
import { ConditionFilter, FilterButton, FilterSet } from '../site/groups/filter-set/samples';
import { ConditionOff, FiltersHidden, FiltersNone } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const filterSet: Example = t => (
  <>
    <h1>{t('فلاتر يختارها المستخدم', 'Chosen filters')}</h1>
    <Part title={t('مع فلاتر مطبقة', 'With active filters')}><FilterSet t={t} /></Part>
    <Part title={t('فلتر مخفي وما زال مطبقًا', 'A hidden filter that is still on')}><FiltersHidden t={t} /></Part>
    <Part title={t('بلا فلاتر مطبقة', 'No active filters')}><FiltersNone t={t} /></Part>
    <Part title={t('فلتر وحده', 'One filter alone')}><ConditionFilter t={t} /><FilterButton t={t} /><ConditionOff t={t} /></Part>
  </>
);
