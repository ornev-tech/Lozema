/** @jsxImportSource react */
import { addDays } from '@lozema/core';
import { showToast, type MenuEntry } from '@lozema/react';
import { lazy, Suspense } from 'react';
import { archiveTasks, changeTasks, may, nameOf, nextStatuses, page, restoreTasks, todayHere, turnedStatus, type Failure, type Priority, type Task } from './client.ts';
import { number, text } from './parts.tsx';

export const failed = (error: unknown) => { showToast((error as Error).message, { tone: 'danger' }); };

/** Says what did not change and why, in the words of the server. */
function report(failures: readonly Failure[], done: () => void): void {
  if (!failures.length) return done();
  const reasons = [...new Set(failures.map(failure => failure.Message))].slice(0, 3).join(' ');
  showToast(`${text('NotChanged', number(failures.length))} ${reasons}`, { tone: 'danger' });
}

/** What a person can do with some tasks from any list. After each change `reload` reads the list anew. */
export function taskActions(reload: () => void) {
  const run = async (work: () => Promise<Failure[]>, done: () => void) => {
    try {
      report(await work(), done);
    } catch (error) {
      failed(error);
    }
    reload();
  };
  const change = (tasks: readonly Task[], entity: Parameters<typeof changeTasks>[1]) =>
    run(() => changeTasks(tasks.map(task => task.TaskId), entity), () => showToast(text('Changed', number(tasks.length))));
  return {
    change,
    /** Completes open tasks and opens completed ones again. Undo brings back the status that each had. */
    turn(tasks: readonly Task[]) {
      const to = tasks.flatMap(task => { const status = turnedStatus(task); return status ? [{ task, status: status.StatusId }] : []; });
      const byStatus = (pairs: readonly { task: Task; status: number }[]) => async () =>
        (await Promise.all([...new Set(pairs.map(pair => pair.status))].map(status => changeTasks(pairs.filter(pair => pair.status === status).map(pair => pair.task.TaskId), { StatusId: status })))).flat();
      const undo = () => run(byStatus(tasks.map(task => ({ task, status: task.StatusId }))), () => {});
      const isDone = tasks.length === 1 && turnedStatus(tasks[0]!)?.Category === 'done';
      return run(byStatus(to), () => showToast(isDone ? text('Done', tasks[0]!.Title) : text('Changed', number(to.length)), { action: { text: text('Undo'), run: undo } }));
    },
    archive(tasks: readonly Task[]) {
      const ids = tasks.map(task => task.TaskId);
      const undo = may('Restore') ? { action: { text: text('Undo'), run: () => run(() => restoreTasks(ids), () => {}) } } : {};
      return run(() => archiveTasks(ids), () => showToast(text('Archived', number(ids.length)), undo));
    },
  };
}
export type TaskActions = ReturnType<typeof taskActions>;

/** What a menu asks for that needs a dialog of its own, see `TaskDialogs`. */
export type Asking = { what: 'day' | 'person'; tasks: readonly Task[] } | null;

export const priorityItems = (tasks: readonly Task[], { change }: TaskActions): MenuEntry[] =>
  (Object.keys(page.Priorities) as Priority[]).map(priority => ({ text: page.Priorities[priority], choice: 'one', checked: tasks.every(task => task.Priority === priority), onSelect: () => change(tasks, { Priority: priority }) }));

export function dayItems(tasks: readonly Task[], { change }: TaskActions, ask: (asking: Asking) => void): MenuEntry[] {
  const to = (days: number) => () => change(tasks, { DueDate: addDays(todayHere(), days) });
  return [
    { text: text('Today'), onSelect: to(0) }, { text: text('Tomorrow'), onSelect: to(1) }, { text: text('NextWeek'), onSelect: to(7) }, { text: text('OtherDay'), onSelect: () => ask({ what: 'day', tasks }) },
    ...(tasks.some(task => task.DueDate) ? ['separator' as const, { text: text('ClearDate'), onSelect: () => change(tasks, { DueDate: null, DueTime: null }) }] : []),
  ];
}

/** The menu of one task: its status, priority, day and person, and the archive. A list adds its own entries. */
export function taskMenu(task: Task, actions: TaskActions, ask: (asking: Asking) => void): MenuEntry[] {
  if (!task.MayEdit) return [];
  const statuses = nextStatuses(task);
  return [
    ...(statuses.length ? [{ text: text('SetStatus'), icon: 'check' as const, items: statuses.map(status => ({ text: nameOf(status), onSelect: () => actions.change([task], { StatusId: status.StatusId }) })) }] : []),
    { text: text('SetPriority'), icon: 'up', items: priorityItems([task], actions) },
    { text: text('SetDue'), icon: 'calendar', items: dayItems([task], actions, ask) },
    ...(may('Assign') ? [{ text: text('Delegate'), icon: 'user' as const, onSelect: () => ask({ what: 'person', tasks: [task] }) }] : []),
    ...(may('Archive') ? ['separator' as const, { text: text('Archive'), icon: 'box' as const, onSelect: () => actions.archive([task]) }] : []),
  ];
}

const Dialogs = lazy(() => import('./dialogs.tsx'));
/** The dialog that a menu asked for. */
export const TaskDialogs = ({ asking, ...rest }: { asking: Asking; actions: TaskActions; onClose: () => void }) => (asking ? <Suspense><Dialogs asking={asking} {...rest} /></Suspense> : null);
