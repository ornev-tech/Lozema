/** @jsxImportSource react */
/* Diagrams on one page, for the pictures. */
import { FlowDiagram } from '../site/groups/diagram/samples';
import { FlowDown, FlowEmpty } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const diagram: Example = t => (
  <>
    <h1>{t('مخططات الخطوات', 'Diagrams')}</h1>
    <Part title={t('مخطط يُعدَّل', 'A diagram that can be changed')} wide><FlowDiagram t={t} /></Part>
    <Part title={t('من أعلى إلى أسفل', 'From the top down')} wide><FlowDown t={t} /></Part>
    <Part title={t('فارغ', 'Empty')} wide><FlowEmpty t={t} /></Part>
  </>
);
