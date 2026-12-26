/** @jsxImportSource react */
import * as Files from '@lozema/react/attachments';
import { useState } from 'react';
import type { Sample } from '../../samples';
import { pageStorage } from './storage';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/attachments/attachments.css';

export const AttachmentManager: Sample = ({ t }) => {
  const [storage] = useState(() => pageStorage(t));
  return <Files.AttachmentManager label={t('ملفات الطلب', 'Files of the order')} storage={storage} accept=".pdf,.docx,image/*" maxSize={5 * 1024 * 1024} maxFiles={8} />;
};
