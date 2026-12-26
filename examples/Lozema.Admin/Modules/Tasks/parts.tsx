/** @jsxImportSource react */
import { formatDate, formatNumber } from '@lozema/core';
import { Badge, Icon, StatusDot } from '@lozema/react';
import { stringFormat } from '@serenity-is/corelib';
import type { ReactNode } from 'react';
import { reader, say } from '../Shared/page.tsx';
import { dueDay, dueHour, isOverdue, page, statusName, type Task } from './client.ts';

/** The words that all pages of the tasks share. A page asks for one of its own part with `say`. */
export const text = (key: string, ...values: string[]): string => stringFormat(say(`Site.Tasks.${key}`), ...values);
export const number = (value: number): string => formatNumber(value, reader);

/** T-1042. The same in both languages, and the search finds it. */
export const TaskNumber = ({ id }: { id: number }) => <bdi className="lz-num task-number" dir="ltr">T-{id}</bdi>;

export const StatusBadge = ({ task }: { task: Task }) => <Badge tone={task.StatusTone}>{statusName(task)}</Badge>;

const PRIORITY_TONES = { urgent: 'danger', high: 'warning', normal: 'info', low: 'neutral', none: 'neutral' } as const;
/** Nothing for a task without a priority. */
export const PriorityMark = ({ priority }: { priority: Task['Priority'] }) =>
  priority === 'none' ? null : <StatusDot tone={PRIORITY_TONES[priority]}><span className="lz-sr">{text('SetPriority')}: </span>{page.Priorities[priority]}</StatusDot>;

/** When it is due, in the zone of the reader. A late one says so in words, not only by its color. */
export function DueText({ task }: { task: Task }) {
  const day = dueDay(task);
  if (!day) return null;
  const hour = dueHour(task);
  const isLate = isOverdue(task);
  return (
    <span className={isLate ? 'task-due task-late' : 'task-due'}>
      <Icon name={isLate ? 'alert' : 'calendar'} />
      <span className="lz-sr">{text(isLate ? 'Overdue' : 'SetDue')}: </span>
      <time dateTime={hour ? `${day}T${hour}` : day}><bdi className="lz-num" dir="ltr">{formatDate(day, reader)}{hour ? ` ${hour}` : ''}</bdi></time>
    </span>
  );
}

/** Small facts in one line, with a dot between them. */
export const Facts = ({ children }: { children: ReactNode }) => <p className="task-facts">{children}</p>;
