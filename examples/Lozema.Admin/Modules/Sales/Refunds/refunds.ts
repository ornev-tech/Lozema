import { allOf, toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import { fieldsOf, NOTHING, type Asked } from '../../Shared/conditions.ts';
import { daysAsCriteria, isDay, toAddress } from '../../Shared/days.ts';
import type { ViewsData } from '../../Shared/views.ts';
import type { MoneyRights } from '../Orders/money.ts';

/** A line of the list. The panel reads the refund itself from its order, which also says what the reader may do. */
export interface RefundLine { RefundId: number; OrderId: number; CustomerName: string; Amount: number; Status: string; Reason?: string; RequestedDate: string; RequestedBy?: string; DecidedDate?: string; DecidedBy?: string }
/** RefundsPageModel of the server. */
export interface PageData extends MoneyRights { Views: ViewsData }

const KINDS: Record<string, FieldKind> = {
  RefundId: 'number', OrderId: 'number', CustomerName: 'text', Amount: 'number', Status: 'choice', Reason: 'text', RequestedDate: 'moment', RequestedBy: 'text', DecidedDate: 'moment', DecidedBy: 'text', Method: 'choice', Reference: 'text',
};
export const refundFields = (title: (field: string) => string, { RefundStatuses, Payments }: Pick<PageData, 'RefundStatuses' | 'Payments'>) => fieldsOf(KINDS, title, { Status: RefundStatuses, Method: Payments });

/** `q` is what stands in the search field, and `asked` is what it means. */
export interface Filters { q: string; asked: Asked; status: string | null; from: string | null; to: string | null }
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, status: null, from: null, to: null };
/** Without `asked`, which needs the reader of conditions. */
export function readFilters(address: string, statuses: readonly string[]): Filters {
  const given = new URLSearchParams(address);
  const [status, from, to] = [given.get('status'), given.get('from'), given.get('to')];
  return { q: given.get('q') ?? '', asked: NOTHING, status: status && statuses.includes(status) ? status : null, from: isDay(from) ? from : null, to: isDay(to) ? to : null };
}
export const writeFilters = ({ q, status, from, to }: Filters): string => toAddress({ q, status, from, to });

export function toRequest({ asked, status, from, to }: Filters, zone: string): { ContainsText: string; EqualityFilter: Record<string, string>; Criteria?: ListCriteria } {
  const criteria = allOf([daysAsCriteria('RequestedDate', from, to, zone), toCriteria(asked.filters, KINDS, zone)]);
  return { ContainsText: asked.text, EqualityFilter: status ? { Status: status } : {}, ...(criteria ? { Criteria: criteria } : {}) };
}
