import { allOf, toCriteria, type FieldKind, type ListCriteria } from '@lozema/bridge/lists';
import type { Tone } from '@lozema/react';
import { fieldsOf, NOTHING, type Asked } from '../Shared/conditions.ts';
import { daysAsCriteria, isDay, toAddress } from '../Shared/days.ts';
import type { ViewsData } from '../Shared/views.ts';

export interface Movement {
  MovementId: number;
  Time: string;
  Kind: string;
  ProductId: number;
  ProductCode: string;
  ProductName: string;
  WarehouseId: number;
  OnHandChange: number;
  ReservedChange: number;
  /** Of the damaged goods, which lie apart. */
  QuarantineChange: number;
  OnHandAfter: number;
  ReservedAfter: number;
  QuarantineAfter: number;
  OrderId?: number;
  Reason?: string;
  Username?: string;
}
/** InventoryPageModel of the server. */
export interface PageData { Kinds: Record<string, string>; Warehouses: Record<string, string>; Views: ViewsData }

export const TONES: Record<string, Tone> = { opening: 'neutral', receipt: 'success', count: 'warning', transfer: 'neutral', reserve: 'info', release: 'info', shipment: 'info', return: 'success', quarantine: 'warning', restore: 'success', scrap: 'danger', removed: 'danger' };

const KINDS: Record<string, FieldKind> = {
  ProductCode: 'text', ProductName: 'text', Time: 'moment', Kind: 'choice', WarehouseId: 'key', OnHandChange: 'number', ReservedChange: 'number', QuarantineChange: 'number', OnHandAfter: 'number', ReservedAfter: 'number', QuarantineAfter: 'number', OrderId: 'number', Reason: 'text', Username: 'text',
};
export const movementFields = (title: (field: string) => string, { Kinds, Warehouses }: Pick<PageData, 'Kinds' | 'Warehouses'>) => fieldsOf(KINDS, title, { Kind: Kinds, WarehouseId: Warehouses });

/** `q` is what stands in the search field, and `asked` is what it means. */
export interface Filters { q: string; asked: Asked; kind: string | null; warehouse: string | null; from: string | null; to: string | null }
export const NO_FILTERS: Filters = { q: '', asked: NOTHING, kind: null, warehouse: null, from: null, to: null };
/** Without `asked`, which needs the reader of conditions. */
export function readFilters(address: string, { Kinds, Warehouses }: Pick<PageData, 'Kinds' | 'Warehouses'>): Filters {
  const given = new URLSearchParams(address);
  const known = (name: string, values: Record<string, string>) => { const value = given.get(name); return value !== null && Object.hasOwn(values, value) ? value : null; };
  const day = (name: string) => { const value = given.get(name); return isDay(value) ? value : null; };
  return { q: given.get('q') ?? '', asked: NOTHING, kind: known('kind', Kinds), warehouse: known('warehouse', Warehouses), from: day('from'), to: day('to') };
}
export const writeFilters = ({ q, kind, warehouse, from, to }: Filters): string => toAddress({ q, kind, warehouse, from, to });

export function toRequest({ asked, kind, warehouse, from, to }: Filters, zone: string): { ContainsText: string; EqualityFilter: Record<string, string | number>; Criteria?: ListCriteria } {
  const criteria = allOf([daysAsCriteria('Time', from, to, zone), toCriteria(asked.filters, KINDS, zone)]);
  return { ContainsText: asked.text, EqualityFilter: { ...(kind ? { Kind: kind } : {}), ...(warehouse ? { WarehouseId: Number(warehouse) } : {}) }, ...(criteria ? { Criteria: criteria } : {}) };
}
