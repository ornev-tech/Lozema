/** @jsxImportSource react */
import * as Folders from '@lozema/react/file-manager';
import { useState } from 'react';
import type { Sample } from '../../samples';
import { treeStorage } from './storage';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/file-manager/file-manager.css';

export const FileManager: Sample = ({ t }) => {
  const [storage] = useState(() => treeStorage(t));
  return <Folders.FileManager label={t('ملفات المشروع', 'Files of the project')} storage={storage} accept=".pdf,.docx,.xlsx,.txt,image/*" maxSize={25 * 1024 * 1024} />;
};
