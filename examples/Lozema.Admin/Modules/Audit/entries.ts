import { allOf, toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import { fromMoment } from '@lozema/core';
import { fieldsOf, NOTHING, type Asked } from '../Shared/conditions.ts';
import { daysAsCriteria, isDay, toAddress } from '../Shared/days.ts';

/** One field of an entry, as FieldChange.cs writes it. A value that is left out was empty. */
export interface FieldChange {
  Field: string;
  Type: 'text' | 'number' | 'date' | 'yesNo' | 'secret';
  Old?: string | number | boolean;
  New?: string | number | boolean;
  OldText?: string;
  NewText?: string;
}
export interface Entry {
  AuditEntryId: number;
  Time: string;
  /** Left out when no person did it. */
  UserId?: number;
  Username?: string;
  Action: string;
  RecordType: string;
  RecordId: string;
  RecordName?: string;
  IPAddress?: string;
  RequestId?: string;
  Changes: FieldChange[];
}

/** AuditNames.cs, written into the page in its language. */
export interface Names {
  Actions: Record<string, string>;
  Fields: Record<string, string>;
  Rights: Record<string, string>;
  Types: Record<string, { Name: string; Fields: Record<string, string>; Values: Record<string, Record<string, string>> }>;
}

const RIGHTS = new Set(['Rights', 'GrantedRights', 'RefusedRights']);

/** An entry never hides what it holds: a name that is no longer known is shown as it was stored. "Own:12" is one of many fields with the name of "Own". */
export const fieldName = (names: Names, type: string, field: string): string => names.Types[type]?.Fields[field] ?? names.Fields[field.split(':')[0]!] ?? field;

/** The name of a value that is a key, or null when the value says enough by itself. */
export function valueName(names: Names, type: string, change: FieldChange, value: string | number | boolean): string | null {
  const stored = value === change.Old ? change.OldText : value === change.New ? change.NewText : undefined;
  if (stored) return stored;
  return (RIGHTS.has(change.Field) ? names.Rights : names.Types[type]?.Values[change.Field])?.[String(value)] ?? null;
}

const KINDS: Record<string, FieldKind> = { Time: 'moment', Username: 'text', Action: 'choice', RecordType: 'choice', RecordName: 'text', RecordId: 'text', IPAddress: 'text' };
export const entryFields = (title: (field: string) => string, { Actions, Types }: Pick<Names, 'Actions' | 'Types'>) =>
  fieldsOf(KINDS, title, { Action: Actions, RecordType: Object.fromEntries(Object.entries(Types).map(([type, { Name }]) => [type, Name])) });

export interface Filters {
  /** What stands in the search field, and `asked` is what it means. */
  q: string;
  asked: Asked;
  person: string | null;
  action: string | null;
  type: string | null;
  from: string | null;
  to: string | null;
  /** Not null: the entries older than 12 months too. */
  archive: string | null;
}
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, person: null, action: null, type: null, from: null, to: null, archive: null };

/** The filters stand in the address, so a filtered log can be kept, shared and opened again. Without `asked`, which needs the reader of conditions. */
export function readFilters(address: string): Filters {
  const given = new URLSearchParams(address);
  const day = (name: string) => (isDay(given.get(name)) ? given.get(name) : null);
  return { q: given.get('q') ?? '', asked: NOTHING, person: /^\d+$/.test(given.get('person') ?? '') ? given.get('person') : null, action: given.get('action') || null, type: given.get('type') || null, from: day('from'), to: day('to'), archive: given.get('archive') === 'yes' ? 'yes' : null };
}
export const writeFilters = ({ q, person, action, type, from, to, archive }: Filters): string => toAddress({ q, person, action, type, from, to, archive });

/** Whether the chosen days reach back into the archive, which holds what is older than 12 months. */
export function daysNeedArchive({ from, to }: Pick<Filters, 'from' | 'to'>, zone: string, now = new Date()): boolean {
  const today = fromMoment(now.toISOString(), zone).date;
  const first = from ?? to;
  return first !== null && first <= `${Number(today.slice(0, 4)) - 1}${today.slice(4)}`;
}

/** What the list service takes. Both days are included. */
export function toRequest({ asked, person, action, type, from, to, archive }: Filters, zone: string): { WithArchive: boolean; ContainsText: string; EqualityFilter: Record<string, string>; Criteria?: ListCriteria } {
  const equal: Record<string, string> = {};
  if (person) equal['UserId'] = person;
  if (action) equal['Action'] = action;
  if (type) equal['RecordType'] = type;
  const criteria = allOf([daysAsCriteria('Time', from, to, zone), toCriteria(asked.filters, KINDS, zone)]);
  return { WithArchive: archive !== null || daysNeedArchive({ from, to }, zone), ContainsText: asked.text, EqualityFilter: equal, ...(criteria ? { Criteria: criteria } : {}) };
}
