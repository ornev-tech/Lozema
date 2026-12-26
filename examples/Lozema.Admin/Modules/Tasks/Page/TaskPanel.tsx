/** @jsxImportSource react */
import { Button, Callout, CloseButton, SidePanel, Skeleton, useLeaveGuard } from '@lozema/react';
import { useEffect, useState, type KeyboardEvent } from 'react';
import { say } from '../../Shared/page.tsx';
import { onNewTask } from '../client.ts';
import { StatusBadge, TaskNumber } from '../parts.tsx';
import { addressOf, TaskMenu } from './TaskMenu.tsx';
import { isPart, TaskParts } from './TaskParts.tsx';
import { useTask, type EditedTask } from './useTask.ts';

/* Beside the task in the address, so that a link opens the same tab. It replaces the entry of the history: Back closes the panel. */
const TAB = 'tab';
const tabInAddress = (): string => { const tab = new URLSearchParams(location.search).get(TAB); return tab && isPart(tab) ? tab : 'overview'; };
const writeTab = (tab: string) => {
  const url = new URL(location.href);
  if (tab === 'overview') url.searchParams.delete(TAB); else url.searchParams.set(TAB, tab);
  history.replaceState(history.state, '', url);
};

const text = (key: string) => say(`Site.TaskPage.${key}`);

/** A task over the page that lists it. `onChanged` runs after each change that is stored. */
export default function TaskPanel({ id, onClose, onChanged }: { id: number; onClose: () => void; onChanged: () => void }) {
  const editing = useTask(id, onChanged);
  const { task, problem, isDirty, isBusy, save, reload } = editing;
  const [open, setOpen] = useState(tabInAddress);
  const question = useLeaveGuard(isDirty);
  useEffect(() => onNewTask(reload), [reload]);
  useEffect(() => () => writeTab('overview'), []);
  const onKeyDown = (event: KeyboardEvent) => {
    /* By its place on the keyboard: with Arabic letters the same key types س. */
    if (event.code !== 'KeyS' || !(event.ctrlKey || event.metaKey) || event.altKey || event.shiftKey) return;
    event.preventDefault();
    if (isDirty && !event.repeat) void save();
  };
  const footer = task ? <>
    <a className="lz-btn" href={addressOf(id)}>{text('FullPage')}</a>
    <CloseButton />
    {task.Rights.MayEdit ? <Button variant="main" busy={isBusy} disabled={!isDirty} aria-keyshortcuts="Control+S Meta+S" onClick={save}>{text('Save')}</Button> : null}
  </> : undefined;
  return (
    <SidePanel open title={task?.Entity.Title ?? text('Task')} width="44rem" dirty={isDirty} onClose={onClose} footer={footer}>
      {/* oxlint-disable-next-line jsx-a11y/no-static-element-interactions -- only the shortcut for saving, from any field inside */}
      <div className="task-panel" onKeyDown={onKeyDown}>
        {task ? <>
          <div className="task-panel-head"><TaskNumber id={id} /><StatusBadge task={task.Entity} /><span className="task-panel-tools"><TaskMenu editing={editing as EditedTask} onGone={onClose} /></span></div>
          <TaskParts editing={editing as EditedTask} layout="tabbed" open={open} onOpen={tab => { setOpen(tab); writeTab(tab); }} />
        </> : problem ? <Callout tone="danger" title={text('NotOpened')} announce>{problem}</Callout> : <Skeleton shape="record" />}
      </div>
      {question}
    </SidePanel>
  );
}
