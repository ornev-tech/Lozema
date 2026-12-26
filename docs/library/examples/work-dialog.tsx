/** @jsxImportSource react */
/* A dialog for longer work, open, for the pictures. */
import { Button, CloseButton, Field, TextArea } from '@lozema/react';
import { WorkDialog } from '@lozema/react/work-dialog';
import type { Example } from './main';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../src/Lozema.Core/components/work-dialog/work-dialog.css';

export const workDialog: Example = t => (
  <>
    <h1>{t('نافذة العمل', 'A dialog for longer work')}</h1>
    <WorkDialog
      open movable resizable canFill title={t('رد على الطلب 11077', 'Answer to order 11077')} onClose={() => {}}
      footer={<><Button variant="main">{t('إرسال', 'Send')}</Button><CloseButton /></>}
    >
      <Field label={t('الرد', 'Answer')}><TextArea value={t('وصل الطلب إلى المخزن اليوم.', 'The order reached the warehouse today.')} onChange={() => {}} rows={5} /></Field>
    </WorkDialog>
  </>
);
