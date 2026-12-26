/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Work from '@lozema/react/work-dialog';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/work-dialog/work-dialog.css';

export const WorkDialog: Sample = ({ t }) => {
  const [isOpen, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const close = () => {
    setNote('');
    setOpen(false);
  };
  return (
    <>
      <L.Button onClick={() => setOpen(true)}>{t('رد على العميل', 'Answer the customer')}</L.Button>
      <Work.WorkDialog
        open={isOpen} title={t('رد على الطلب 11077', 'Answer to order 11077')}
        movable resizable canFill minSize={{ width: 360 }}
        dirty={note !== ''} onClose={close} onSubmit={close}
        footer={<><L.Button variant="main" type="submit">{t('إرسال', 'Send')}</L.Button><L.CloseButton /></>}
      >
        <L.Field label={t('الرد', 'Answer')}><L.TextArea value={note} onChange={setNote} rows={5} /></L.Field>
      </Work.WorkDialog>
    </>
  );
};
