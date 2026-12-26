/** @jsxImportSource react */
/* The messages of a page, in their states on one page, for the pictures. */
import { MessageCenter } from '../site/groups/messages/samples';
import { MessagesErrors, MessagesGood } from '../site/scenes';
import type { Example } from './main';
import { Part } from './Part';

export const messages: Example = t => (
  <>
    <h1>{t('رسائل الصفحة', 'Messages of a page')}</h1>
    <Part title={t('من النموذج والخادم معًا', 'From the form and the server together')}><MessageCenter t={t} /></Part>
    <Part title={t('أخطاء فقط', 'Only errors')}><MessagesErrors t={t} /></Part>
    <Part title={t('بلا أخطاء', 'Without errors')}><MessagesGood t={t} /></Part>
  </>
);
