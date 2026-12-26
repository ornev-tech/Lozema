/** @jsxImportSource react */
import * as L from '@lozema/react';
import * as Marks from '@lozema/react/record-marks';
import { useState } from 'react';
import type { Sample } from '../../samples';
// oxlint-disable-next-line import/no-unassigned-import -- a style sheet has nothing to assign
import '../../../../../src/Lozema.Core/components/record-marks/record-marks.css';

export const RecordMark: Sample = ({ t }) => (
  <div className="lz-actions">
    <Marks.RecordMark kind="draft" />
    <Marks.RecordMark kind="locked" by={t('سارة أحمد', 'Sara Ahmed')} />
    <Marks.RecordMark kind="unsaved" />
    <Marks.RecordMark kind="flagged" />
    <Marks.RecordMark kind="favorite" />
  </div>
);

export const MarkToggle: Sample = ({ t }) => {
  const [marks, setMarks] = useState({ flag: false, favorite: true });
  /* Your service. When it fails, the button goes back and says why. */
  const keep = async (kind: 'flag' | 'favorite', on: boolean) => {
    await new Promise(done => setTimeout(done, 300));
    setMarks(now => ({ ...now, [kind]: on }));
  };
  return (
    <div className="lz-actions">
      <strong>{t('كرسي مكتب', 'Office chair')}</strong>
      <Marks.MarkToggle kind="favorite" on={marks.favorite} onChange={on => keep('favorite', on)} />
      <Marks.MarkToggle kind="flag" on={marks.flag} onChange={on => keep('flag', on)} />
    </div>
  );
};

export const StatusMark: Sample = ({ t }) => {
  const [value, setValue] = useState<string | null>('waiting');
  /* Once for the whole module, outside the component. Their order is the order in which they are listed and sorted. */
  const statuses = Marks.defineStatuses([
    { id: 'new', name: { ar: 'جديد', en: 'New' }, tone: 'info', icon: 'plus' },
    { id: 'waiting', name: { ar: 'بانتظار الاعتماد', en: 'Waiting for approval' }, tone: 'warning', icon: 'clock' },
    { id: 'approved', name: { ar: 'معتمد', en: 'Approved' }, tone: 'success', icon: 'check' },
    { id: 'closed', name: { ar: 'مغلق', en: 'Closed' }, icon: 'stop' },
  ]);
  return (
    <>
      <L.Field label={t('الحالة', 'State')}><L.Select items={statuses.options(t('ar', 'en') as 'ar' | 'en')} value={value} onChange={setValue} /></L.Field>
      {value ? <Marks.StatusMark statuses={statuses} value={value} /> : null}
    </>
  );
};
