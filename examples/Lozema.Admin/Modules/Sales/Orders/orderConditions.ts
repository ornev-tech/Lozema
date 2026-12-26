import { fromMoment } from '@lozema/core';
import { allOf, type ListCriteria } from '@lozema/bridge/lists';
import { readConditions, toCriteria, type FilterCondition, type FilterField } from '@lozema/react/conditions';
import { readDateRule, resolveRange, type DateRule } from '@lozema/react/dynamic-dates';
import { daysAsCriteria, isDay } from '../../Shared/days.ts';
import type { Filters } from './orders.ts';

type More = Pick<Filters, 'period' | 'where' | 'criteria'>;

/** A period and conditions with what they mean for the server. */
export const withMeaning = (period: DateRule | null, where: readonly FilterCondition[], fields: readonly FilterField[], zone: string, today = () => fromMoment(new Date().toISOString(), zone).date): More => ({
  period, where,
  criteria: () => {
    const { from, to } = period ? resolveRange(period, today()) : { from: null, to: null };
    return allOf([daysAsCriteria('OrderDate', from, to, zone), (toCriteria({ match: 'all', rules: where }, fields) as ListCriteria | null) ?? undefined]);
  },
});

const parsed = (text: string | null): unknown => { try { return JSON.parse(text ?? 'null') as unknown; } catch { return null; } };
export function readMore(address: string, fields: readonly FilterField[], zone: string): More {
  const given = new URLSearchParams(address);
  const [from, to] = [given.get('from'), given.get('to')].map(day => (isDay(day ?? null) ? day : null));
  const period = readDateRule(from && to ? { kind: 'between', from, to } : from ? { kind: 'since', date: from } : to ? { kind: 'until', date: to } : parsed(given.get('period')));
  return withMeaning(period, readConditions(given.get('where') ?? '', fields), fields, zone);
}
