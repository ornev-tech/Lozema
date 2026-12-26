/** @jsxImportSource react */
import { ConfirmDialog, IconButton, MenuButton, showToast, type MenuEntry } from '@lozema/react';
import { resolveUrl, stringFormat } from '@serenity-is/corelib';
import { useState } from 'react';
import { say } from '../../Shared/page.tsx';
import { may, newTask, page } from '../client.ts';
import type { EditedTask } from './useTask.ts';

const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskPage.${key}`), ...values);
export const addressOf = (id: number): string => new URL(resolveUrl(`~/tasks/${id}`), location.href).href;

/** What a person can do with the open task besides its fields. `onGone` runs after it was deleted. */
export function TaskMenu({ editing, onGone }: { editing: EditedTask; onGone: () => void }) {
  const { id, task: { Entity: task, Rights: rights }, act, reload, isDirty } = editing;
  const [isAsking, setAsking] = useState(false);
  const follows = task.FollowerIds?.includes(page.Me) ?? false;
  const then = async (work: Promise<boolean>) => { if (await work) reload(); };
  const copy = () => navigator.clipboard.writeText(addressOf(id)).then(() => { showToast(text('LinkCopied')); }, () => { showToast(text('LinkNotCopied'), { tone: 'danger' }); });
  const items: MenuEntry[] = [
    { text: text('CopyLink'), icon: 'copy', onSelect: copy },
    { text: text(follows ? 'Unfollow' : 'Follow'), icon: 'eye', onSelect: () => then(act('Tasks/Task/Follow', { TaskId: id, Follow: !follows }, text(follows ? 'NotFollowed' : 'Followed'))) },
    { text: text(task.IsMuted ? 'Unmute' : 'Mute'), icon: 'bell', onSelect: () => then(act('Tasks/Mark/Mute', { TaskId: id, On: !task.IsMuted }, text(task.IsMuted ? 'Unmuted' : 'Muted'))) },
    ...(may('Create') && rights.MayEdit ? [{ text: text('AddSubtask'), icon: 'plus' as const, onSelect: () => newTask({ ParentId: id }) }] : []),
    /* The archive would take unsaved work with it. */
    ...(rights.MayArchive ? ['separator' as const, { text: text('Archive'), icon: 'box' as const, disabled: isDirty, onSelect: () => then(act('Tasks/Task/Archive', { TaskIds: [id] }, text('WasArchived'))) }] : []),
    ...(rights.MayRestore ? ['separator' as const, { text: text('Restore'), icon: 'refresh' as const, onSelect: () => then(act('Tasks/Task/Restore', { TaskIds: [id] }, text('WasRestored'))) }] : []),
    ...(rights.MayDelete ? [{ text: text('Delete'), icon: 'trash' as const, danger: true, onSelect: () => setAsking(true) }] : []),
  ];
  return (
    <>
      <IconButton icon="star" label={text(task.IsFavorite ? 'RemoveFavorite' : 'AddFavorite')} variant="quiet" className={task.IsFavorite ? 'task-favorite' : undefined} onClick={() => then(act('Tasks/Mark/Favorite', { TaskId: id, On: !task.IsFavorite }))} />
      <MenuButton label={text('More')} icon="more" iconOnly variant="quiet" items={items} />
      <ConfirmDialog open={isAsking} danger title={text('DeleteOne', task.Title)} confirmText={text('Delete')} onCancel={() => setAsking(false)} onConfirm={async () => { if (await act('Tasks/Task/Delete', { TaskIds: [id] }, text('WasDeleted'))) onGone(); else setAsking(false); }}>{text('DeleteMeaning')}</ConfirmDialog>
    </>
  );
}
