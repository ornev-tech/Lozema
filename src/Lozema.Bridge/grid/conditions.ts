import { toMoment } from '@lozema/core';

/** A condition as `QueryBar` and `ColumnFilter` of `@lozema/react/grid-tools` give it. */
export interface Condition {
  field: string;
  is: 'has' | 'is' | 'above' | 'from' | 'below' | 'to' | 'between' | 'oneOf';
  values: readonly string[];
}
/** What the server keeps in a field. A `date` is a day without a time; a `moment` is a time in UTC, which the reader sees in their own zone.
 * A `choice` has texts as its values, and a `key` numbers or yes and no, such as the number of a category. */
export type FieldKind = 'text' | 'number' | 'date' | 'moment' | 'choice' | 'key';
/** A filter in the form that the list services of the framework read. */
export type ListCriteria = unknown[];

const signs = { above: '>', from: '>=', below: '<', to: '<=' } as const;

const dayAfter = (day: string) => new Date(Date.parse(`${day}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);
/** The first moment of a day in the zone of the reader, in UTC. Where the clocks change at midnight the day starts an hour later. */
const startOf = (day: string, zone: string) => new Date((toMoment(day, '00:00', zone) ?? toMoment(day, '01:00', zone))!).toISOString();

/** All of these filters at once. Nothing when there are none. */
export const allOf = (filters: readonly (ListCriteria | undefined)[]): ListCriteria | undefined => filters.filter(one => one !== undefined).reduce<ListCriteria | undefined>((all, one) => (all ? [all, 'and', one] : one), undefined);

function criteriaOf({ field, is, values }: Condition, kind: FieldKind, zone: string): ListCriteria | undefined {
  const [first, last = first] = values;
  if (first === undefined || last === undefined) return undefined;
  const name = [field];
  if (is === 'oneOf') return [name, 'in', [kind === 'key' ? values.map(value => JSON.parse(value) as unknown) : [...values]]];
  if (is === 'has') {
    const text = first.replace(/[!%_[]/g, '!$&');
    return [name, 'like', `%${text}%`, ...(text === first ? [] : ['!'])];
  }
  if (kind === 'moment') {
    /* A day is all of its moments, so its end is the start of the next day. */
    const since: ListCriteria = [name, '>=', startOf(is === 'above' ? dayAfter(first) : first, zone)];
    const until: ListCriteria = [name, '<', startOf(is === 'below' ? last : dayAfter(last), zone)];
    return is === 'above' || is === 'from' ? since : is === 'below' || is === 'to' ? until : allOf([since, until]);
  }
  const value = (text: string) => (kind === 'number' ? Number(text) : text);
  if (is === 'between') return allOf([[name, '>=', value(first)], [name, '<=', value(last)]]);
  return [name, is === 'is' ? '=' : signs[is], value(first)];
}

/** The conditions of a list as the `Criteria` of its request. A condition on a field that is not named in `fields` is an error, because the list would show too much without it. */
export function toCriteria(conditions: readonly Condition[], fields: Readonly<Record<string, FieldKind>>, zone: string): ListCriteria | undefined {
  return allOf(conditions.map(condition => {
    const kind = Object.hasOwn(fields, condition.field) ? fields[condition.field] : undefined;
    if (!kind) throw new Error(`Lozema.Bridge: the list has no field "${condition.field}".`);
    return criteriaOf(condition, kind, zone);
  }));
}
