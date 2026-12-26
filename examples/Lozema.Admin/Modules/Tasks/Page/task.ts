import type { ServiceResponse } from '@serenity-is/corelib';
import { zone } from '../../Shared/page.tsx';
import type { Task } from '../client.ts';

/** What a person can change on the page of a task. An empty field is null. */
export interface TaskForm {
  Title: string;
  Description: string;
  Kind: string;
  StatusId: number;
  Priority: Task['Priority'];
  Visibility: Task['Visibility'];
  ProjectId: number | null;
  SectionId: number | null;
  MilestoneId: number | null;
  CategoryId: number | null;
  TeamId: number | null;
  OwnerId: number;
  AssigneeId: number | null;
  AssigneeIds: number[];
  ReviewerIds: number[];
  FollowerIds: number[];
  StartDate: string | null;
  StartTime: string | null;
  DueDate: string | null;
  DueTime: string | null;
  EstimatedMinutes: number | null;
  Progress: number;
  Tags: string[];
}
export type FieldName = keyof TaskForm;

export interface TaskRights { MayEdit: boolean; MayAssign: boolean; MayShare: boolean; MayArchive: boolean; MayRestore: boolean; MayDelete: boolean }
export interface TaskRecord { RecordType: string; RecordId: string; Title: string; Detail?: string; Url: string; Icon: string }
/** The answer for one task: the task, what this person may do with it, and the names of everybody in its lists. */
export interface OpenTask extends ServiceResponse { Entity: Task; Rights: TaskRights; People: Record<string, string>; Records: TaskRecord[] }

export interface Choice { Id: number; Name: string; Code?: string }
export interface Choices extends ServiceResponse { Projects: Choice[]; Sections: Choice[]; Milestones: Choice[]; Teams: Choice[]; Categories: Choice[]; People: { UserId: number; Name: string }[] }

const day = (value: string | undefined) => value?.slice(0, 10) ?? null;

export const formOf = (task: Task): TaskForm => ({
  Title: task.Title, Description: task.Description ?? '', Kind: task.Kind, StatusId: task.StatusId, Priority: task.Priority, Visibility: task.Visibility,
  ProjectId: task.ProjectId ?? null, SectionId: task.SectionId ?? null, MilestoneId: task.MilestoneId ?? null, CategoryId: task.CategoryId ?? null, TeamId: task.TeamId ?? null,
  OwnerId: task.OwnerId, AssigneeId: task.AssigneeId ?? null, AssigneeIds: task.AssigneeIds ?? [], ReviewerIds: task.ReviewerIds ?? [], FollowerIds: task.FollowerIds ?? [],
  StartDate: day(task.StartDate), StartTime: task.StartTime ?? null, DueDate: day(task.DueDate), DueTime: task.DueTime ?? null,
  EstimatedMinutes: task.EstimatedMinutes ?? null, Progress: task.Progress, Tags: task.Tags ?? [],
});

const same = (a: unknown, b: unknown): boolean => JSON.stringify(a) === JSON.stringify(b);
export const changedFields = (saved: TaskForm, form: TaskForm): FieldName[] => (Object.keys(form) as FieldName[]).filter(field => !same(saved[field], form[field]));

/** Only the fields that the person changed, so nothing that somebody else changed meanwhile is written back. */
export function changesOf(saved: TaskForm, form: TaskForm, task: Pick<Task, 'TimeZone'>): Partial<Record<FieldName | 'TimeZone', unknown>> {
  const changed = changedFields(saved, form);
  const changes: Partial<Record<FieldName | 'TimeZone', unknown>> = Object.fromEntries(changed.map(field => [field, form[field]]));
  /* An hour needs a zone. One that is there already stays, because the hours on the page are in it. */
  if (!task.TimeZone && (form.StartTime || form.DueTime) && changed.some(field => field === 'StartTime' || field === 'DueTime')) changes.TimeZone = zone;
  return changes;
}

/** Puts what somebody else saved under what this person has typed. `both` names the fields that the two changed differently; there the typed value stays. */
export function mergeOver(saved: TaskForm, typed: TaskForm, now: TaskForm): { form: TaskForm; both: FieldName[] } {
  const mine = changedFields(saved, typed);
  return {
    form: { ...now, ...Object.fromEntries(mine.map(field => [field, typed[field]])) },
    both: mine.filter(field => !same(saved[field], now[field]) && !same(typed[field], now[field])),
  };
}
