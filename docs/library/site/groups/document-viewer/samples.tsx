/** @jsxImportSource react */
import * as Documents from '@lozema/react/document-viewer';
import { useState } from 'react';
import type { Sample } from '../../samples';
import { contract } from './files';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/document-viewer/document-viewer.css';

export const DocumentViewer: Sample = ({ t }) => {
  const [file] = useState(() => contract(t));
  return <Documents.DocumentViewer name={t('عقد التوريد.docx', 'Supply contract.docx')} src={file} height={560} />;
};
