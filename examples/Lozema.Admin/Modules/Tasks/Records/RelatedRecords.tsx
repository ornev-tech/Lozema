/** @jsxImportSource react */
import { Button, EmptyState, Icon, showToast } from '@lozema/react';
import type { IconName } from '@lozema/core';
import { resolveUrl, stringFormat } from '@serenity-is/corelib';
import { ask, say } from '../../Shared/page.tsx';
import type { PartProps } from '../Page/parts.ts';

const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskPage.${key}`), ...values);

/** The orders, customers and other records that the task is about. The server leaves out what the reader may not see. */
export default function RelatedRecords({ task: { Entity: { TaskId }, Records: records, Rights: rights }, reload }: PartProps) {
  const unlink = async (RecordType: string, RecordId: string) => {
    try {
      await ask('Tasks/Task/Unlink', { TaskId, RecordType, RecordId });
      showToast(text('Unlinked'));
      reload();
    } catch (error) {
      showToast((error as Error).message, { tone: 'danger' });
    }
  };
  if (!records.length) return <EmptyState kind="noData" level={3} title={text('NoRecords')} text={text('NoRecordsText')} />;
  return (
    <ul className="task-records">
      {records.map(record => (
        <li key={`${record.RecordType} ${record.RecordId}`}>
          <Icon name={record.Icon as IconName} />
          <div><a href={resolveUrl(record.Url)}><bdi>{record.Title}</bdi></a>{record.Detail ? <p><bdi>{record.Detail}</bdi></p> : null}</div>
          {rights.MayEdit ? <Button size="sm" variant="quiet" aria-label={text('UnlinkOne', record.Title)} onClick={() => unlink(record.RecordType, record.RecordId)}>{text('Unlink')}</Button> : null}
        </li>
      ))}
    </ul>
  );
}
