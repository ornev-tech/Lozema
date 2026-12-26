import { formatDate } from '@lozema/core';
import { stringFormat } from '@serenity-is/corelib';
import { reader, say } from '../../Shared/page.tsx';
import { nameOf, page, type Priority } from '../client.ts';

export interface Change { Field: string; Type: string; Old?: string; New?: string }
export interface TaskEvent {
  EventId: number;
  Kind: string;
  UserId?: number;
  Time: string;
  Data: { Fields?: Change[]; From?: string; To?: string; FromState?: string; ToState?: string; Role?: string; Added?: number[]; Removed?: number[]; RecordType?: string; RecordId?: string };
}
/** One sentence about an event, without who did it and when. `person` gives the name behind a number. */
export type Sentence = (data: TaskEvent['Data'], person: (id: number | string) => string) => string;

const text = (key: string, ...values: string[]) => stringFormat(say(`Site.TaskPage.${key}`), ...values);
const list = (words: readonly string[]) => words.join(reader.language === 'ar' ? '، ' : ', ');
const statuses = new Map(page.Workflows.flatMap(workflow => workflow.Statuses.map(status => [String(status.StatusId), nameOf(status)])));
const status = (id: string | undefined) => (id && statuses.get(id)) ?? text('Unknown');
/* 2027-01-20, or 2027-01-20T16:30 Asia/Riyadh. */
const due = (value: string) => { const [day, time] = value.split('T'); return `${formatDate(day!, reader)}${time ? ` ${time}` : ''}`; };

const ROLES: Record<string, string> = { assignee: 'Assignee', reviewer: 'Reviewer', follower: 'Follower' };

/** The words for each kind of event. A part of the module adds a line for its own kinds. A kind without one is shown as a change. */
export const sentences: Record<string, Sentence> = {
  created: () => text('Created'),
  status: ({ From, To }) => text('StatusTo', status(From), status(To)),
  priority: ({ From, To }) => text('PriorityTo', page.Priorities[From as Priority], page.Priorities[To as Priority]),
  due: ({ From, To }) => (To ? text('DueTo', due(To)) : text('DueGone', From ? due(From) : '')),
  assigned: ({ To }, person) => (To ? text('AssignedTo', person(To)) : text('AssignedGone')),
  people: ({ Role, Added = [], Removed = [] }, person) => list([
    ...(Added.length ? [text(`${ROLES[Role ?? ''] ?? 'Follower'}Added`, list(Added.map(person)))] : []),
    ...(Removed.length ? [text(`${ROLES[Role ?? ''] ?? 'Follower'}Removed`, list(Removed.map(person)))] : []),
  ]),
  changed: ({ Fields = [] }) => text('FieldsChanged', list([...new Set(Fields.map(change => change.Field.startsWith('Own:') ? text('OwnField') : say(`Db.Tasks.Task.${change.Field}`)))])),
  archived: () => text('WasArchived'),
  restored: () => text('WasRestored'),
  linked: () => text('Linked'),
  unlinked: () => text('Unlinked'),
};
export const sentenceOf = (event: TaskEvent, person: Parameters<Sentence>[1]): string => (sentences[event.Kind] ?? (() => text('SomethingChanged')))(event.Data, person);
