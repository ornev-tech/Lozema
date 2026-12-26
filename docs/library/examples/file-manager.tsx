/** @jsxImportSource react */
/* The file manager on one page, for the pictures. */
import * as Folders from '@lozema/react/file-manager';
import { useState } from 'react';
import { FileManager } from '../site/groups/file-manager/samples';
import { treeStorage } from '../site/groups/file-manager/storage';
import type { Sample } from '../site/samples';
import { FolderBroken, FolderEmpty, FolderReadOnly } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

const Cards: Sample = ({ t }) => {
  const [storage] = useState(() => treeStorage(t, undefined, 0));
  return <Folders.FileManager label={t('ملفات الفريق', 'Files of the team')} storage={storage} view="cards" />;
};
export const fileManager: Example = t => (
  <>
    <h1>{t('مدير الملفات', 'File manager')}</h1>
    <Part title={t('قائمة', 'List')} wide><FileManager t={t} /></Part>
    <Part title={t('بطاقات', 'Cards')} wide><Cards t={t} /></Part>
    <Part title={t('للقراءة فقط', 'Read only')} wide><FolderReadOnly t={t} /></Part>
    <Part title={t('مجلد فارغ', 'An empty folder')} wide><FolderEmpty t={t} /></Part>
    <Part title={t('بلا اتصال', 'Without a connection')} wide><FolderBroken t={t} /></Part>
  </>
);
