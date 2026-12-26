/** @jsxImportSource react */
/* The first parts of the second inventory, all on one page, for the pictures. */
import { AttachmentManager } from '../site/groups/attachments/samples';
import { Divider, Splitter } from '../site/groups/layout/samples';
import { QrCode } from '../site/groups/qr-code/samples';
import { AttachmentsEmpty, AttachmentsLoading, QrCodeEmpty, QrCodeTooLong, SplitterClosed, SplitterFixed } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const essentials: Example = t => (
  <>
    <h1>{t('مكونات أساسية', 'Essential components')}</h1>
    <Part title={t('الفاصل', 'Divider')} wide><Divider t={t} /></Part>
    <Part title={t('لوحات بحجم متغيّر', 'Splitter')} wide><Splitter t={t} /></Part>
    <Part title={t('لوحة مغلقة، وحدود ثابتة', 'A closed panel, and bars that stand still')} wide><SplitterClosed t={t} /><SplitterFixed t={t} /></Part>
    <Part title={t('رمز QR', 'QR code')} wide><QrCode t={t} /><QrCodeEmpty t={t} /><QrCodeTooLong t={t} /></Part>
    <Part title={t('مدير المرفقات', 'Attachment manager')} wide><AttachmentManager t={t} /></Part>
    <Part title={t('بلا مرفقات، وأثناء التحميل', 'Without attachments, and while they load')} wide><AttachmentsEmpty t={t} /><AttachmentsLoading t={t} /></Part>
  </>
);
