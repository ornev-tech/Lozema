import type { Period, Task } from '../client.ts';

export const PERIODS: readonly Period[] = ['Overdue', 'Today', 'Tomorrow', 'Week', 'Upcoming', 'NoDate'];
const RANKS = { urgent: 0, high: 1, normal: 2, low: 3, none: 4 } as const;

const compare = (a: Task, b: Task): number =>
  /* What the person has put in order comes first, in that order. */
  (a.MyPlace ?? Infinity) === (b.MyPlace ?? Infinity)
    ? (a.DueAt ?? a.DueDate ?? '~').localeCompare(b.DueAt ?? b.DueDate ?? '~') || RANKS[a.Priority] - RANKS[b.Priority] || b.TaskId - a.TaskId
    : (a.MyPlace ?? Infinity) - (b.MyPlace ?? Infinity);

export const inMyOrder = (tasks: readonly Task[]): Task[] => [...tasks].toSorted(compare);

/** The tasks of each period, without the empty ones. */
export const sectionsOf = (tasks: readonly Task[], periodOf: (task: Task) => Period): { period: Period; tasks: Task[] }[] =>
  PERIODS.map(period => ({ period, tasks: inMyOrder(tasks.filter(task => periodOf(task) === period)) })).filter(section => section.tasks.length);

/** The numbers of the tasks after one of them went a step up or down, or null when it stands at the end already. */
export function moved(tasks: readonly Task[], id: number, step: -1 | 1): number[] | null {
  const ids = tasks.map(task => task.TaskId);
  const from = ids.indexOf(id);
  const to = from + step;
  if (from < 0 || to < 0 || to >= ids.length) return null;
  [ids[from], ids[to]] = [ids[to]!, ids[from]!];
  return ids;
}
