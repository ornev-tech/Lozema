/** @jsxImportSource react */
/* The marks of records on one page, for the pictures. */
import { MarkToggle, RecordMark, StatusMark } from '../site/groups/record-marks/samples';
import { MarksPlaces, StatusesAll, StatusUnknown, ToggleOff, TogglesInList } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const recordMarks: Example = t => (
  <>
    <h1>{t('علامات السجلات', 'Marks on records')}</h1>
    <Part title={t('العلامات', 'Marks')}><RecordMark t={t} /><MarkToggle t={t} /><ToggleOff t={t} /></Part>
    <Part title={t('في أماكنها', 'In their places')} wide><MarksPlaces t={t} /><TogglesInList t={t} /></Part>
    <Part title={t('حالات الوحدة', 'States of a module')}><StatusMark t={t} /><StatusesAll t={t} /><StatusUnknown t={t} /></Part>
  </>
);
