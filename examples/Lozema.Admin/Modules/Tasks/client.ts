import { addDays, fromMoment } from '@lozema/core';
import type { ListResponse, ServiceResponse } from '@serenity-is/corelib';
import { ask, pageData, reader, zone } from '../Shared/page.tsx';

export type Tone = 'neutral' | 'info' | 'success' | 'warning' | 'danger';
export type State = 'backlog' | 'todo' | 'active' | 'review' | 'waiting' | 'blocked' | 'done' | 'cancelled';
export type Priority = 'urgent' | 'high' | 'normal' | 'low' | 'none';
export type Visibility = 'private' | 'people' | 'team' | 'project' | 'company';

/** A row of the server's TaskRow. What a person may not see is missing. */
export interface Task {
  TaskId: number;
  Title: string;
  /** Only in the answer for one task. */
  Description?: string;
  Kind: string;
  ProjectId?: number;
  ProjectName?: string;
  ProjectCode?: string;
  SectionId?: number;
  SectionName?: string;
  MilestoneId?: number;
  MilestoneName?: string;
  ParentId?: number;
  ParentTitle?: string;
  CategoryId?: number;
  CategoryArabicName?: string;
  CategoryEnglishName?: string;
  StatusId: number;
  StatusArabicName: string;
  StatusEnglishName?: string;
  StatusTone: Tone;
  State: State;
  Priority: Priority;
  Visibility: Visibility;
  OwnerId: number;
  OwnerName: string;
  AssigneeId?: number;
  AssigneeName?: string;
  TeamId?: number;
  TeamArabicName?: string;
  TeamEnglishName?: string;
  /** A day, the same for every reader. */
  StartDate?: string;
  StartTime?: string;
  DueDate?: string;
  /** With it the task is due at a moment, `DueAt`. */
  DueTime?: string;
  DueAt?: string;
  TimeZone?: string;
  EstimatedMinutes?: number;
  Progress: number;
  CompletedDate?: string;
  ArchivedDate?: string;
  Version: number;
  CreatorName?: string;
  InsertDate?: string;
  LastChanged: string;
  Subtasks: number;
  SubtasksDone: number;
  IsFavorite: boolean;
  IsMuted: boolean;
  SeenAt?: string;
  MyPlace?: number;
  AssigneeIds?: number[];
  ReviewerIds?: number[];
  FollowerIds?: number[];
  Tags?: string[];
  MayEdit?: boolean;
}

export interface WorkflowStatus { StatusId: number; ArabicName: string; EnglishName?: string; Category: State; Tone: Tone; IsDefault: boolean; NeedsApproval: boolean }
export interface Workflow { WorkflowId: number; ArabicName: string; EnglishName?: string; IsDefault: boolean; OnlyListed: boolean; Statuses: WorkflowStatus[]; Steps: { FromStatusId: number; ToStatusId: number; Needs: string[] }[] }
export type Right = 'Create' | 'EditOwn' | 'EditTeam' | 'EditProject' | 'Assign' | 'Archive' | 'Restore' | 'Delete' | 'Export' | 'Projects' | 'Teams' | 'Settings' | 'All';

/** TaskPageModel of the server. */
export interface TaskPage {
  Me: number;
  Priorities: Record<Priority, string>;
  Kinds: Record<string, string>;
  Visibilities: Record<Visibility, string>;
  Workflows: Workflow[];
  Rights: Right[];
}
export const page = pageData<TaskPage>();
/** Only hides what would be refused. The server decides. */
export const may = (right: Right): boolean => page.Rights.includes(right);

export interface TaskFilter {
  Scope?: 'assigned' | 'created' | 'delegated' | 'watching' | 'reviewing' | 'teams' | 'favorites' | 'seen';
  Due?: 'overdue' | 'today' | 'tomorrow' | 'week' | 'upcoming' | 'none';
  Open?: boolean;
  Archived?: boolean;
  TopOnly?: boolean;
  PersonId?: number;
  Tags?: string[];
  RecordType?: string;
  RecordId?: string;
}
export interface TaskListRequest { Filter?: TaskFilter; EqualityFilter?: Record<string, unknown>; ContainsText?: string; Sort?: string[]; Skip?: number; Take?: number }
export interface TaskListResponse extends ListResponse<Task> { People: Record<string, string> }
export interface Failure { TaskId: number; Title?: string; ErrorCode: string; Message: string }
export interface Person { UserId: number; Name: string }

export const listTasks = (request: TaskListRequest): Promise<TaskListResponse> => ask('Tasks/Task/List', { ...request, TimeZone: zone });

/** Writes the same into each of the tasks. The answer names those that did not change. `null` empties a field. */
export const changeTasks = async (ids: readonly number[], entity: { [Field in keyof Task]?: Task[Field] | null }): Promise<Failure[]> =>
  (await ask<ServiceResponse & { Failed: Failure[] }>('Tasks/Task/UpdateMany', { TaskIds: ids, Entity: entity })).Failed;
export const archiveTasks = async (ids: readonly number[]): Promise<Failure[]> => (await ask<ServiceResponse & { Failed: Failure[] }>('Tasks/Task/Archive', { TaskIds: ids })).Failed;
export const restoreTasks = async (ids: readonly number[]): Promise<Failure[]> => (await ask<ServiceResponse & { Failed: Failure[] }>('Tasks/Task/Restore', { TaskIds: ids })).Failed;

let people: Promise<Person[]> | undefined;
/** Everybody a task can be given to. Asked once for each page. */
export const everybody = (): Promise<Person[]> => {
  people ??= ask<ServiceResponse & { People: Person[] }>('Tasks/Task/People', {}).then(answer => answer.People);
  /* The next one asks again. */
  people.catch(() => { people = undefined; });
  return people;
};

/** What a page knows already about a task that somebody wants to add. */
export interface NewTask { Title?: string; DueDate?: string; ProjectId?: number; StatusId?: number; ParentId?: number; AssigneeId?: number; SectionId?: number; MilestoneId?: number; Records?: { RecordType: string; RecordId: string }[] }
/** Opens the small form over the page, see Quick/quickTask.tsx. */
export const newTask = (detail: NewTask = {}): void => { document.dispatchEvent(new CustomEvent('tasks:new', { detail })); };
/** Runs after a task was added with that form. Returns what ends it. */
export const onNewTask = (run: (id: number) => void): (() => void) => {
  const listener = (event: Event) => run((event as CustomEvent<{ TaskId: number }>).detail.TaskId);
  document.addEventListener('tasks:created', listener);
  return () => document.removeEventListener('tasks:created', listener);
};

/** The name in the language of the reader, or the Arabic one. */
export const nameOf = (one: { ArabicName: string; EnglishName?: string }): string => (reader.language === 'en' && one.EnglishName) || one.ArabicName;
export const statusName = (task: Task): string => (reader.language === 'en' && task.StatusEnglishName) || task.StatusArabicName;
export const isOpen = (task: Task): boolean => task.State !== 'done' && task.State !== 'cancelled';

export const todayHere = (): string => fromMoment(new Date().toISOString(), zone).date;
/** The day on which it is due for this reader. */
export const dueDay = (task: Task): string | null => (task.DueAt ? fromMoment(task.DueAt, zone).date : task.DueDate?.slice(0, 10) ?? null);
/** The hour, for a task that has one. */
export const dueHour = (task: Task): string | null => (task.DueAt ? fromMoment(task.DueAt, zone).time : null);
export const isOverdue = (task: Task): boolean => isOpen(task) && (task.DueAt ? Date.parse(task.DueAt) < Date.now() : Boolean(task.DueDate) && task.DueDate!.slice(0, 10) < todayHere());

export type Period = 'Overdue' | 'Today' | 'Tomorrow' | 'Week' | 'Upcoming' | 'NoDate';
/** The same borders as TaskDue on the server. Here each task has one place, the first that fits. */
export function periodOf(task: Task, today = todayHere()): Period {
  const day = dueDay(task);
  if (!day) return 'NoDate';
  if (isOverdue(task)) return 'Overdue';
  if (day <= today) return 'Today';
  if (day === addDays(today, 1)) return 'Tomorrow';
  return day <= addDays(today, 6) ? 'Week' : 'Upcoming';
}

const workflowOf = (task: Task) => page.Workflows.find(one => one.Statuses.some(status => status.StatusId === task.StatusId));
/** Where the task can go from its status. What a step needs first, the server says when it is missing. */
export function nextStatuses(task: Task): WorkflowStatus[] {
  const workflow = workflowOf(task);
  if (!workflow) return [];
  const steps = new Set(workflow.Steps.filter(step => step.FromStatusId === task.StatusId).map(step => step.ToStatusId));
  return workflow.Statuses.filter(status => status.StatusId !== task.StatusId && (!workflow.OnlyListed || steps.has(status.StatusId)));
}
/** The status that the round button beside a task leads to: completed, or open again. */
export const turnedStatus = (task: Task): WorkflowStatus | undefined => {
  const next = nextStatuses(task);
  return isOpen(task) ? next.find(status => status.Category === 'done') : next.find(status => status.IsDefault) ?? next.find(status => status.Category !== 'done' && status.Category !== 'cancelled');
};
