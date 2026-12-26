/** @jsxImportSource react */
/* The document viewer on one page, for the pictures. A PDF is drawn by the browser, so there is none here. */
import { DocumentViewer } from '../site/groups/document-viewer/samples';
import { DocumentBroken, DocumentPicture, DocumentSheets, DocumentSlides, DocumentText, DocumentUnknown } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const documentViewer: Example = t => (
  <>
    <h1>{t('عارض المستندات', 'Document viewer')}</h1>
    <Part title="Word" wide><DocumentViewer t={t} /></Part>
    <Part title="Excel" wide><DocumentSheets t={t} /></Part>
    <Part title="PowerPoint" wide><DocumentSlides t={t} /></Part>
    <Part title={t('صورة', 'A picture')} wide><DocumentPicture t={t} /></Part>
    <Part title={t('نص', 'Text')} wide><DocumentText t={t} /></Part>
    <Part title={t('ملف تالف', 'A damaged file')} wide><DocumentBroken t={t} /></Part>
    <Part title={t('نوع لا يُعرض', 'A type without a view')} wide><DocumentUnknown t={t} /></Part>
  </>
);
